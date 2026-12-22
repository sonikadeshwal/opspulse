import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertCircle, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime, formatRelativeTime } from '../utils/format.js';

const BANNER_COPY = {
  operational: {
    title: 'All systems operational',
    desc: 'All monitored services are running normally with no active disruptions.',
    Icon: CheckCircle2,
  },
  degraded: {
    title: 'Partial service degradation',
    desc: 'One or more services are experiencing elevated latency or degraded performance.',
    Icon: AlertTriangle,
  },
  outage: {
    title: 'Major service outage detected',
    desc: 'Our engineering team is actively investigating the affected component(s).',
    Icon: AlertCircle,
  },
};

export function StatusBoardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/public/status')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message || 'Unable to load status page'))
      .finally(() => setLoading(false));
  }, []);

  const banner = BANNER_COPY[data?.overallStatus || 'operational'];
  const BannerIcon = banner.Icon;

  return (
    <div className="status-page">
      <header className="status-topbar">
        <div className="status-topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-mark" aria-hidden="true">
              <Activity size={16} />
            </div>
            <div>
              <div className="brand-name">OpsPulse Status</div>
              <span className="brand-sub">Public service availability</span>
            </div>
          </div>
          <Link to={user ? '/' : '/login'} className="btn btn-secondary btn-sm">
            {user ? 'Back to Workspace' : 'Engineer Sign in'}
          </Link>
        </div>
      </header>

      <main className="status-container">
        {loading ? (
          <div className="loading-state">
            <Loader2 size={20} className="spin" />
            Checking live service health...
          </div>
        ) : error ? (
          <div className="alert alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        ) : (
          <>
            <div className={`status-banner ${data.overallStatus}`}>
              <BannerIcon size={24} style={{ flexShrink: 0 }} />
              <div>
                <h1 style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' }}>
                  {banner.title}
                </h1>
                <p style={{ fontSize: 13.5, marginTop: 2, opacity: 0.9 }}>{banner.desc}</p>
              </div>
            </div>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Component Status</h2>
                <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  Updated {formatRelativeTime(data.updatedAt)}
                </span>
              </div>
              {data.services.map((svc) => (
                <div className="status-row" key={svc.id}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{svc.name}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {svc.description || `${svc.environment} service owned by ${svc.owner}`}
                    </div>
                  </div>
                  <StatusBadge value={svc.status} />
                </div>
              ))}
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Active Incidents</h2>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {data.activeIncidents.length} ongoing
                </span>
              </div>
              {data.activeIncidents.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 20px' }}>
                  <p style={{ margin: 0 }}>No ongoing incidents right now.</p>
                </div>
              ) : (
                data.activeIncidents.map((inc) => (
                  <div
                    key={inc.id}
                    style={{ padding: '18px 20px', borderBottom: '1px solid var(--border-default)' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                      <span className="incident-key">{inc.key}</span>
                      <StatusBadge value={inc.status} />
                      <StatusBadge value={inc.severity} showDot={false} />
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {inc.service?.name}
                      </span>
                    </div>
                    <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>{inc.title}</h3>
                    <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 8 }}>
                      {inc.summary}
                    </p>
                    {inc.timeline?.length > 0 && (
                      <div
                        style={{
                          fontSize: 12.5,
                          color: 'var(--text-muted)',
                          background: 'var(--bg-subtle)',
                          padding: '8px 12px',
                          borderRadius: 'var(--radius-sm)',
                        }}
                      >
                        <strong>Latest update:</strong> {inc.timeline[inc.timeline.length - 1].note}{' '}
                        <span className="mono">
                          ({formatRelativeTime(inc.timeline[inc.timeline.length - 1].createdAt)})
                        </span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Recently Resolved</h2>
              </div>
              {data.recentResolved.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 20px' }}>
                  <p style={{ margin: 0 }}>No resolved incidents recorded yet.</p>
                </div>
              ) : (
                data.recentResolved.map((inc) => (
                  <div className="status-row" key={inc.id} style={{ alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                        <span className="incident-key">{inc.key}</span>
                        <span style={{ fontWeight: 600 }}>{inc.title}</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {inc.rootCause || `Affected service: ${inc.service?.name}`}
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatDateTime(inc.resolvedAt)}
                    </span>
                  </div>
                ))
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
