export async function api(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export function encodeMediaPath(p) {
  return String(p || '')
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function formatLocalDateTime(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toDatetimeLocalValue(iso) {
  const d = iso ? new Date(iso) : new Date(Date.now() + 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function statusMeta(status) {
  const map = {
    scheduled: ['Scheduled', 'pill-blue'],
    processing: ['Processing', 'pill-amber'],
    published: ['Published', 'pill-green'],
    partial: ['Partial', 'pill-amber'],
    failed: ['Failed', 'pill-red'],
    draft: ['Draft', 'pill-gray'],
    pending: ['Pending', 'pill-gray'],
    skipped: ['-', 'pill-gray'],
  };
  return map[status] || [status || '-', 'pill-gray'];
}
