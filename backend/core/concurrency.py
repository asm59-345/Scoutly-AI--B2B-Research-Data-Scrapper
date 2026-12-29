"""
Concurrency primitives for Scoutly AI:
- Bounded async semaphore
- Per-domain async locks
- Circuit breakers (closed / open / half_open)
- In-flight request deduplication (single-flight coalescing)
- Isolated ThreadPoolExecutor for synchronous SDKs with graceful shutdown
"""

import asyncio
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Awaitable, Callable, Dict, Optional
from core.config import get_settings
from core.metrics import metrics


class CircuitBreakerOpenError(RuntimeError):
    pass


class CircuitBreaker:
    def __init__(self, name: str, failure_threshold: int = 3, reset_seconds: float = 60.0):
        self.name = name
        self.failure_threshold = failure_threshold
        self.reset_seconds = reset_seconds
        self.state = "closed"  # closed | open | half_open
        self.failures = 0
        self.opened_at = 0.0
        self._publish()

    def _publish(self) -> None:
        val = {"closed": 0.0, "half_open": 1.0, "open": 2.0}.get(self.state, 0.0)
        metrics.set_gauge("scoutly_circuit_breaker_state", val, labels={"circuit": self.name})

    def allow(self) -> bool:
        if self.state == "closed":
            return True
        if self.state == "open":
            if (time.monotonic() - self.opened_at) >= self.reset_seconds:
                self.state = "half_open"
                self._publish()
                return True
            return False
        return True  # half_open allows probe

    def record_success(self) -> None:
        self.failures = 0
        self.state = "closed"
        self._publish()

    def record_failure(self) -> None:
        self.failures += 1
        if self.failures >= self.failure_threshold or self.state == "half_open":
            self.state = "open"
            self.opened_at = time.monotonic()
        self._publish()


class AsyncCoordinator:
    def __init__(self):
        cfg = get_settings()
        self.max_concurrent = cfg.max_concurrent_requests
        self.default_timeout = cfg.request_timeout_seconds
        self.failure_threshold = cfg.circuit_failure_threshold
        self.reset_seconds = cfg.circuit_reset_seconds
        self._semaphore: Optional[asyncio.Semaphore] = None
        self._domain_locks: Dict[str, asyncio.Lock] = {}
        self._circuits: Dict[str, CircuitBreaker] = {}
        self._inflight: Dict[str, asyncio.Future] = {}
        self.executor = ThreadPoolExecutor(max_workers=cfg.executor_max_workers, thread_name_prefix="scoutly-sdk")

    def _get_semaphore(self) -> asyncio.Semaphore:
        if self._semaphore is None:
            self._semaphore = asyncio.Semaphore(self.max_concurrent)
        return self._semaphore

    def get_domain_lock(self, domain: str) -> asyncio.Lock:
        if domain not in self._domain_locks:
            self._domain_locks[domain] = asyncio.Lock()
        return self._domain_locks[domain]

    def get_circuit(self, name: str) -> CircuitBreaker:
        if name not in self._circuits:
            self._circuits[name] = CircuitBreaker(name, self.failure_threshold, self.reset_seconds)
        return self._circuits[name]

    async def run_guarded(
        self,
        key: str,
        circuit_name: str,
        coro_factory: Callable[[], Awaitable[Any]],
        timeout: Optional[float] = None,
        domain: Optional[str] = None,
    ) -> Any:
        """Executes an async operation with deduplication, semaphore, circuit breaker, and timeout."""
        circuit = self.get_circuit(circuit_name)
        if not circuit.allow():
            raise CircuitBreakerOpenError(f"Circuit '{circuit_name}' is open.")

        if key in self._inflight:
            return await self._inflight[key]

        loop = asyncio.get_running_loop()
        fut: asyncio.Future = loop.create_future()
        self._inflight[key] = fut

        async def _execute():
            start = time.monotonic()
            sem = self._get_semaphore()
            lock = self.get_domain_lock(domain) if domain else None
            try:
                async with sem:
                    if lock is not None:
                        async with lock:
                            result = await asyncio.wait_for(coro_factory(), timeout=timeout or self.default_timeout)
                    else:
                        result = await asyncio.wait_for(coro_factory(), timeout=timeout or self.default_timeout)
                circuit.record_success()
                metrics.observe_latency(circuit_name, time.monotonic() - start)
                return result
            except Exception:
                circuit.record_failure()
                metrics.observe_latency(circuit_name, time.monotonic() - start)
                raise

        try:
            res = await _execute()
            if not fut.done():
                fut.set_result(res)
            return res
        except Exception as e:
            if not fut.done():
                fut.set_exception(e)
            raise
        finally:
            self._inflight.pop(key, None)

    async def run_in_executor(self, fn: Callable[..., Any], *args: Any, timeout: Optional[float] = None) -> Any:
        loop = asyncio.get_running_loop()
        return await asyncio.wait_for(
            loop.run_in_executor(self.executor, fn, *args),
            timeout=timeout or self.default_timeout,
        )

    def circuits_status(self) -> Dict[str, Dict[str, Any]]:
        return {
            name: {"state": c.state, "failures": c.failures, "threshold": c.failure_threshold}
            for name, c in self._circuits.items()
        }

    def shutdown(self) -> None:
        self.executor.shutdown(wait=False, cancel_futures=True)


coordinator = AsyncCoordinator()
