const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

export async function apiFetch(path, options = {}) {
  const res = await fetch(apiUrl(path), {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || data.message || detail;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(detail);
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
