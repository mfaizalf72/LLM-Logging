import { formatDistanceToNow, format } from 'date-fns';

export function timeAgo(dateStr) {
  if (!dateStr) return '';
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
  } catch {
    return dateStr;
  }
}

export function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    return format(new Date(dateStr), 'MMM d, HH:mm');
  } catch {
    return dateStr;
  }
}

export function formatLatency(ms) {
  if (ms === null || ms === undefined) return '-';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function formatTokens(n) {
  if (!n) return '0';
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function truncate(str, max = 80) {
  if (!str) return '';
  return str.length > max ? `${str.slice(0, max)}...` : str;
}

export function statusColor(status) {
  switch (status) {
    case 'success': return 'text-success';
    case 'error': return 'text-danger';
    case 'timeout': return 'text-warning';
    case 'cancelled': return 'text-warning';
    default: return 'text-muted';
  }
}

export function statusBadgeClass(status) {
  switch (status) {
    case 'success': return 'badge-success';
    case 'error': return 'badge-danger';
    case 'timeout': return 'badge-warning';
    case 'cancelled': return 'badge-warning';
    default: return 'badge-info';
  }
}
