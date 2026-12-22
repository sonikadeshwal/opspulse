import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Server,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { MetricCard } from '../components/MetricCard.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { formatDuration, formatRelativeTime } from '../utils/format.js';

const SEVERITY_COLORS = {
  critical: '#991b1b',
  high: '#dc2626',
  medium: '#d97706',
  low: '#64748b',
};

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSummary = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/dashboard/summary');
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard summary');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, []);

  if (loading && !data) {
    return (
      <div className="loading-state">
        <Loader2 size={20} className="spin" />
        Loading operational overview...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="alert alert-error">
        <AlertCircle size={18} />
        <div>
          <strong>Could not load dashboard.</strong> {error}
        </div>
      </div>
    );
  }

  const maxTrend = Math.max(1, ...(data?.trend7Days || []).map((d) => d.count));
  const activeCount = Math.max(1, data?.incidents.active || 0);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Operational Overview</h1>
          <p className="page-subtitle">
            Live service health, active incidents, and resolution metrics across your cloud stack.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={loadSummary} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            Refresh
          </button>
          <Link to="/incidents?new=1" className="btn btn-primary">
            Log Incident
          </Link>
        </div>
      </header>

      <section className="kpi-grid" aria-label="Key reliability metrics">
        <MetricCard
          label="Active Incidents"
          value={data.incidents.active}
          meta={`${data.incidents.open} open · ${data.incidents.investigating} investigating`}
          icon={AlertTriangle}
        />
        <MetricCard
          label="Services Operational"
          value={`${data.services.operational}/${data.services.total}`}
          meta={
            data.services.outage > 0
              ? `${data.services.outage} outage · ${data.services.degraded} degraded`
              : data.services.degraded > 0
                ? `${data.services.degraded} degraded`
                : 'All services healthy'
          }
          icon={Server}
        />
        <MetricCard
          label="Resolved Incidents"
          value={data.incidents.resolved}
          meta={`${data.incidents.total} total logged`}
          icon={CheckCircle2}
        />
        <MetricCard
          label="Avg. Resolution (MTTR)"
          value={formatDuration(data.incidents.avgResolutionMinutes)}
          meta="Across resolved incidents"
          icon={Clock}
        />
      </section>

      <section className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Incidents Logged (Last 7 Days)</h2>
            <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {data.trend7Days.reduce((acc, d) => acc + d.count, 0)} events
            </span>
          </div>
          <div className="card-body">
            <div className="trend-chart" role="img" aria-label="Bar chart of incidents over the last 7 days">
              {data.trend7Days.map((day) => {
                const heightPct = day.count > 0 ? Math.max(12, Math.round((day.count / maxTrend) * 100)) : 3;
                return (
                  <div className="trend-col" key={day.date} title={`${day.date}: ${day.count} incident(s)`}>
                    <span className="trend-count">{day.count}</span>
                    <div className="trend-bar-wrap">
                      <div
                        className="trend-bar"
                        style={{
                          height: `${heightPct}%`,
                          opacity: day.count > 0 ? 0.9 : 0.18,
                        }}
                      />
                    </div>
                    <span className="trend-label">{day.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Active by Severity</h2>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {data.incidents.active} active
            </span>
          </div>
          <div className="card-body">
            <div className="severity-list">
              {['critical', 'high', 'medium', 'low'].map((level) => {
                const count = data.incidents.openBySeverity[level] || 0;
                const width = data.incidents.active > 0 ? Math.round((count / activeCount) * 100) : 0;
                return (
                  <div key={level}>
                    <div className="severity-item-head">
                      <span style={{ textTransform: 'capitalize' }}>{level}</span>
                      <span className="mono" style={{ color: 'var(--text-secondary)' }}>
                        {count}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${width}%`,
                          background: SEVERITY_COLORS[level],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Incidents</h2>
            <Link
              to="/incidents"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, color: 'var(--brand)', fontWeight: 500 }}
            >
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {data.recentIncidents.length === 0 ? (
            <div className="empty-state">
              <p>No incidents logged yet.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Incident</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Reported</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentIncidents.map((inc) => (
                    <tr key={inc.id}>
                      <td>
                        <div className="incident-key">{inc.key}</div>
                        <Link to={`/incidents/${inc.id}`} className="row-link">
                          {inc.title}
                        </Link>
                      </td>
                      <td>
                        <StatusBadge value={inc.severity} showDot={false} />
                      </td>
                      <td>
                        <StatusBadge value={inc.status} />
                      </td>
                      <td className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatRelativeTime(inc.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Service Health Snapshot</h2>
            <Link
              to="/services"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, color: 'var(--brand)', fontWeight: 500 }}
            >
              Manage <ArrowRight size={14} />
            </Link>
          </div>
          {data.serviceSnapshot.length === 0 ? (
            <div className="empty-state">
              <p>No services registered yet.</p>
            </div>
          ) : (
            <div>
              {data.serviceSnapshot.map((svc) => (
                <div key={svc.id} className="status-row">
                  <div>
                    <div style={{ fontWeight: 600 }}>{svc.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {svc.owner} · {svc.environment}
                    </div>
                  </div>
                  <StatusBadge value={svc.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
