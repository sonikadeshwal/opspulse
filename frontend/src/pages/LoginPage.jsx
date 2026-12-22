import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Activity, AlertCircle, CheckCircle2, ExternalLink, ShieldCheck, Timer, Workflow } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password);
      }
      navigate('/');
    } catch (err) {
      const detailMsg = err.details?.[0]?.message;
      setError(detailMsg || err.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setBusy(true);
    try {
      await login('demo@opspulse.dev', 'Demo@1234');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Demo account unavailable. Run npm run seed first.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <div className="auth-aside-brand">
          <div className="brand-mark" aria-hidden="true">
            <Activity size={17} />
          </div>
          OpsPulse
        </div>

        <div>
          <h1>Keep cloud incidents calm, traceable, and fast to resolve.</h1>
          <p>
            A focused MERN workspace for registering cloud services, triaging active outages,
            tracking root-cause timelines, and publishing live system health.
          </p>
          <div className="auth-feature-list">
            <div className="auth-feature-item">
              <Workflow size={18} />
              <span>Open → Investigating → Resolved workflow with audit timelines</span>
            </div>
            <div className="auth-feature-item">
              <Timer size={18} />
              <span>Live MTTR and 7-day trend metrics powered by MongoDB aggregations</span>
            </div>
            <div className="auth-feature-item">
              <ShieldCheck size={18} />
              <span>JWT authentication, Zod validation, and centralized error handling</span>
            </div>
            <div className="auth-feature-item">
              <CheckCircle2 size={18} />
              <span>Shareable public status board with zero authentication friction</span>
            </div>
          </div>
        </div>

        <Link
          to="/status"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            color: '#99f6e4',
            fontWeight: 500,
            fontSize: '13.5px',
            width: 'fit-content',
          }}
        >
          View live public status board
          <ExternalLink size={15} />
        </Link>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>
              {mode === 'login' ? 'Sign in to OpsPulse' : 'Create engineer account'}
            </h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
              {mode === 'login'
                ? 'Monitor services and manage active incidents.'
                : 'Start tracking cloud reliability with your team.'}
            </p>
          </div>

          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: 16 }} role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-stack">
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  className="input"
                  type="text"
                  placeholder="Sonika Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Work email</label>
              <input
                id="auth-email"
                className="input"
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                className="input"
                type="password"
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === 'register' ? 8 : 1}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>

          <div className="divider-text">or try seeded workspace</div>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={handleDemoLogin}
            disabled={busy}
          >
            Continue as Demo Engineer
          </button>

          <p
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              textAlign: 'center',
              marginTop: 14,
            }}
          >
            Demo credentials: <span className="mono">demo@opspulse.dev</span> /{' '}
            <span className="mono">Demo@1234</span>
          </p>
        </div>
      </main>
    </div>
  );
}
