export function MetricCard({ label, value, meta, icon: Icon }) {
  return (
    <div className="kpi-card">
      <div className="kpi-top">
        <span>{label}</span>
        {Icon && <Icon size={16} aria-hidden="true" />}
      </div>
      <div className="kpi-value">{value}</div>
      {meta && <div className="kpi-meta">{meta}</div>}
    </div>
  );
}
