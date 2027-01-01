const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const DEFAULT_TIMEOUT_MS = 35000; // Covers cold starts on free container tiers

export function isLocalHost() {
  if (typeof window === 'undefined') return true;
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

export function isApiConfigured() {
  return Boolean(API_BASE) || isLocalHost();
}

export function getApiBaseLabel() {
  if (API_BASE) return API_BASE;
  if (isLocalHost()) return 'Vite local proxy (/api -> port 8000)';
  return 'Not configured (set VITE_API_BASE_URL)';
}

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

export async function apiFetch(path, options = {}) {
  if (!isApiConfigured()) {
    const err = new Error('VITE_API_BASE_URL is not configured for this production deployment.');
    err.code = 'API_NOT_CONFIGURED';
    throw err;
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const authHeader = {};
  if (options.auth) {
    const token = localStorage.getItem('scoutly_auth_token');
    if (token) authHeader.Authorization = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(apiUrl(path), {
      ...options,
      signal: options.signal || controller.signal,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...authHeader,
        ...(options.headers || {}),
      },
    });
  } catch (e) {
    if (e.name === 'AbortError') {
      throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s. The backend may be waking up or unreachable.`);
    }
    throw new Error('Could not reach the backend API. Verify the server is running and CORS allows this origin.');
  } finally {
    clearTimeout(timer);
  }

  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      try {
        const data = await res.json();
        detail = data.detail || data.message || detail;
      } catch {
        // leave default
      }
    }
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }

  if (!contentType.includes('application/json')) {
    throw new Error('Backend returned non-JSON response (HTML). Verify VITE_API_BASE_URL points to your FastAPI URL.');
  }

  return res.json();
}

export function getLeadKey(record, fallbackIndex = 0) {
  if (!record) return `row_${fallbackIndex}`;
  if (record.id) return String(record.id);
  if (record.dedup_key) return String(record.dedup_key);
  return `${record['Firm Name'] || 'firm'}::${record['Address'] || ''}::${record['Sl.'] ?? fallbackIndex}`;
}

export function sanitizeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportLeadsToCsv(records, filenamePrefix = 'Scoutly_Leads') {
  if (!records || records.length === 0) return 0;
  const headers = [
    'Sl.',
    'Firm Name',
    'Category',
    'City',
    'Contact Number',
    'Contact Email',
    'Contact Person Name',
    'Address',
    'Website URL',
    'Confidence Score',
    'Verification Status',
    'Tags',
    'Notes',
  ];
  const rows = [headers.join(',')];
  records.forEach((r, idx) => {
    const vals = [
      r['Sl.'] ?? idx + 1,
      r['Firm Name'] || '',
      r.category || '',
      r.city || '',
      r['Contact Number'] || '',
      r['Contact Email'] || '',
      r['Contact Person Name'] || '',
      r['Address'] || '',
      r['Website URL'] || '',
      r.confidence_score ?? 0,
      r.verification_status || 'unverified',
      r.tags || '',
      r.notes || '',
    ].map(sanitizeCsvCell);
    rows.push(vals.join(','));
  });

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return records.length;
}

export function formatLeadSummary(record) {
  return [
    `Firm: ${record['Firm Name'] || 'N/A'}`,
    `Phone: ${record['Contact Number'] || 'N/A'}`,
    `Email: ${record['Contact Email'] || 'N/A'}`,
    `Decision Maker: ${record['Contact Person Name'] || 'N/A'}`,
    `Website: ${record['Website URL'] || 'N/A'}`,
    `Address: ${record['Address'] || 'N/A'}`,
  ].join(' | ');
}

export function getInitials(name) {
  const words = (name || 'B').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('') || 'B';
}
