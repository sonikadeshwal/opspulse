import { capitalize } from '../utils/format.js';

const VARIANT_MAP = {
  operational: 'badge-ok',
  resolved: 'badge-ok',
  low: 'badge-neutral',
  degraded: 'badge-warn',
  investigating: 'badge-warn',
  medium: 'badge-warn',
  outage: 'badge-err',
  open: 'badge-err',
  high: 'badge-err',
  critical: 'badge-crit',
};

export function StatusBadge({ value, label, showDot = true }) {
  const variant = VARIANT_MAP[value] || 'badge-neutral';
  return (
    <span className={`badge ${variant}`}>
      {showDot && <span className="badge-dot" aria-hidden="true" />}
      {label || capitalize(value)}
    </span>
  );
}
