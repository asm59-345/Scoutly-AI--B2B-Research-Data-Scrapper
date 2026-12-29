"""
Thread-safe Prometheus exposition metrics registry (zero external dependency).
Tracks request counts, block/fallback rates, circuit breaker states, latency,
prompt-injection blocks, and evaluation scores.
"""

import threading
from collections import defaultdict
from typing import Dict, Tuple


class MetricsRegistry:
    def __init__(self):
        self._lock = threading.Lock()
        self._counters: Dict[Tuple[str, Tuple[Tuple[str, str], ...]], float] = defaultdict(float)
        self._gauges: Dict[Tuple[str, Tuple[Tuple[str, str], ...]], float] = {}
        self._latency_sum: Dict[str, float] = defaultdict(float)
        self._latency_count: Dict[str, int] = defaultdict(int)

    @staticmethod
    def _norm_labels(labels: Dict[str, str] | None) -> Tuple[Tuple[str, str], ...]:
        if not labels:
            return ()
        return tuple(sorted((str(k), str(v)) for k, v in labels.items()))

    def inc(self, name: str, value: float = 1.0, labels: Dict[str, str] | None = None) -> None:
        key = (name, self._norm_labels(labels))
        with self._lock:
            self._counters[key] += value

    def set_gauge(self, name: str, value: float, labels: Dict[str, str] | None = None) -> None:
        key = (name, self._norm_labels(labels))
        with self._lock:
            self._gauges[key] = value

    def observe_latency(self, operation: str, seconds: float) -> None:
        with self._lock:
            self._latency_sum[operation] += max(0.0, seconds)
            self._latency_count[operation] += 1

    @staticmethod
    def _fmt_labels(labels: Tuple[Tuple[str, str], ...]) -> str:
        if not labels:
            return ""
        parts = []
        for k, v in labels:
            escaped = v.replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ")
            parts.append(f'{k}="{escaped}"')
        return "{" + ",".join(parts) + "}"

    def render_prometheus(self) -> str:
        lines = []
        with self._lock:
            seen_types = set()
            for (name, labels), val in sorted(self._counters.items()):
                if name not in seen_types:
                    lines.append(f"# TYPE {name} counter")
                    seen_types.add(name)
                lines.append(f"{name}{self._fmt_labels(labels)} {val}")

            for (name, labels), val in sorted(self._gauges.items()):
                if name not in seen_types:
                    lines.append(f"# TYPE {name} gauge")
                    seen_types.add(name)
                lines.append(f"{name}{self._fmt_labels(labels)} {val}")

            if self._latency_count:
                lines.append("# TYPE scoutly_operation_latency_seconds summary")
                for op in sorted(self._latency_count.keys()):
                    cnt = self._latency_count[op]
                    total = self._latency_sum[op]
                    lines.append(f'scoutly_operation_latency_seconds_sum{{operation="{op}"}} {total:.6f}')
                    lines.append(f'scoutly_operation_latency_seconds_count{{operation="{op}"}} {cnt}')
        return "\n".join(lines) + "\n"

    def snapshot_dict(self) -> Dict[str, Dict]:
        with self._lock:
            return {
                "counters": {f"{n}{self._fmt_labels(l)}": v for (n, l), v in self._counters.items()},
                "gauges": {f"{n}{self._fmt_labels(l)}": v for (n, l), v in self._gauges.items()},
                "latency_avg_ms": {
                    op: round((self._latency_sum[op] / self._latency_count[op]) * 1000, 2)
                    for op in self._latency_count
                    if self._latency_count[op] > 0
                },
            }


metrics = MetricsRegistry()
