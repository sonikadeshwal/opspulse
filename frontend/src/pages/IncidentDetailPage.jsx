import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDateTime, formatDuration } from '../utils/format.js';

export function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [status, setStatus] = useState('open');
  const [severity, setSeverity] = useState('medium');
  const [assignee, setAssignee] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const [noteText, setNoteText] = useState('');
  const [noteStatus, setNoteStatus] = useState('');
  const [postingNote, setPostingNote] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const syncFields = (data) => {
    setIncident(data);
    setStatus(data.status);
    setSeverity(data.severity);
    setAssignee(data.assignee || '');
    setRootCause(data.rootCause || '');
  };

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/incidents/${id}`);
      syncFields(res.data);
    } catch (err) {
      setError(err.message || 'Could not load incident details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const res = await apiRequest(`/incidents/${id}`, {
        method: 'PATCH',
        body: {
          status,
          severity,
          assignee: assignee.trim() || 'Unassigned',
          rootCause: rootCause.trim(),
        },
      });
      syncFields(res.data);
      notify('Incident updated');
    } catch (err) {
      notify(err.message || 'Failed to update incident', 'error');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setPostingNote(true);
    try {
      const body = { note: noteText.trim() };
      if (noteStatus) body.status = noteStatus;
      const res = await apiRequest(`/incidents/${id}/timeline`, {
        method: 'POST',
        body,
      });
      syncFields(res.data);
      setNoteText('');
      setNoteStatus('');
      notify('Timeline update added');
    } catch (err) {
      notify(err.message || 'Failed to post update', 'error');
    } finally {
      setPostingNote(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiRequest(`/incidents/${id}`, { method: 'DELETE' });
      notify(`Deleted ${incident.key}`);
      navigate('/incidents');
    } catch (err) {
      notify(err.message || 'Failed to delete incident', 'error');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-state">
        <Loader2 size={20} className="spin" />
        Loading incident...
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div>
        <Link to="/incidents" className="btn btn-secondary btn-sm" style={{ marginBottom: 16 }}>
          <ArrowLeft size={15} /> Back to incidents
        </Link>
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error || 'Incident not found'}</span>
        </div>
      </div>
    );
  }

  const resolutionMinutes = incident.resolvedAt
    ? Math.max(
        1,
        Math.round((new Date(incident.resolvedAt) - new Date(incident.createdAt)) / 60000)
      )
    : null;

  return (
    <div>
      <Link
        to="/incidents"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 13,
          color: 'var(--text-secondary)',
          marginBottom: 14,
          fontWeight: 500,
        }}
      >
        <ArrowLeft size={15} /> Back to incidents
      </Link>

      <header className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {incident.key}
            </span>
            <StatusBadge value={incident.status} />
            <StatusBadge value={incident.severity} showDot={false} />
          </div>
          <h1 className="page-title">{incident.title}</h1>
          <p className="page-subtitle" style={{ maxWidth: 720 }}>
            {incident.summary}
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-danger" onClick={() => setConfirmOpen(true)}>
            <Trash2 size={15} />
            Delete
          </button>
        </div>
      </header>

      <div className="detail-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Activity Timeline</h2>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {incident.timeline.length} update(s)
              </span>
            </div>
            <div className="card-body">
              <form onSubmit={handleAddNote} className="form-stack" style={{ marginBottom: 24 }}>
                <div className="field">
                  <label htmlFor="timeline-note">Post investigation update</label>
                  <textarea
                    id="timeline-note"
                    className="textarea"
                    style={{ minHeight: 74 }}
                    placeholder="Share findings, mitigation actions, or customer impact..."
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    required
                    minLength={2}
                  />
                </div>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <select
                    aria-label="Optionally change incident status"
                    className="select"
                    style={{ width: 'auto', minWidth: 185 }}
                    value={noteStatus}
                    onChange={(e) => setNoteStatus(e.target.value)}
                  >
                    <option value="">Keep status ({incident.status})</option>
                    <option value="open">Move to Open</option>
                    <option value="investigating">Move to Investigating</option>
                    <option value="resolved">Mark Resolved</option>
                  </select>
                  <button type="submit" className="btn btn-primary" disabled={postingNote}>
                    {postingNote ? 'Posting...' : 'Post update'}
                  </button>
                </div>
              </form>

              <div className="timeline">
                {[...incident.timeline].reverse().map((entry) => (
                  <div className="timeline-item" key={entry.id || entry.createdAt}>
                    <span className={`timeline-node ${entry.status}`} aria-hidden="true" />
                    <div className="timeline-meta">
                      <span className="timeline-author">{entry.authorName}</span>
                      <StatusBadge value={entry.status} showDot={false} />
                      <span className="mono" style={{ fontSize: 11.5 }}>
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                    <p className="timeline-note">{entry.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Triage &amp; Postmortem</h2>
            </div>
            <div className="card-body">
              <form onSubmit={handleSaveDetails} className="form-stack">
                <div className="field">
                  <label htmlFor="detail-status">Status</label>
                  <select
                    id="detail-status"
                    className="select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="open">Open</option>
                    <option value="investigating">Investigating</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="detail-severity">Severity</label>
                  <select
                    id="detail-severity"
                    className="select"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="detail-assignee">Assignee</label>
                  <input
                    id="detail-assignee"
                    className="input"
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                    placeholder="Unassigned"
                  />
                </div>
                <div className="field">
                  <label htmlFor="detail-rootcause">Root cause notes</label>
                  <textarea
                    id="detail-rootcause"
                    className="textarea"
                    value={rootCause}
                    onChange={(e) => setRootCause(e.target.value)}
                    placeholder="Document root cause once identified..."
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={savingMeta}>
                  {savingMeta ? 'Saving...' : 'Save changes'}
                </button>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Metadata</h2>
            </div>
            <div className="card-body">
              <div className="meta-list">
                <div className="meta-item">
                  <span className="meta-label">Service</span>
                  <span style={{ fontWeight: 600 }}>{incident.service?.name || 'Unknown'}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Environment</span>
                  <span className="mono" style={{ fontSize: 12 }}>
                    {incident.service?.environment || '—'}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Created</span>
                  <span className="mono" style={{ fontSize: 12 }}>
                    {formatDateTime(incident.createdAt)}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Resolved</span>
                  <span className="mono" style={{ fontSize: 12 }}>
                    {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : 'Active'}
                  </span>
                </div>
                {resolutionMinutes !== null && (
                  <div className="meta-item">
                    <span className="meta-label">Duration</span>
                    <span className="mono" style={{ fontSize: 12, fontWeight: 600 }}>
                      {formatDuration(resolutionMinutes)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={`Delete ${incident.key}?`}
        message="This permanently removes the incident and its activity timeline from MongoDB. This action cannot be undone."
        confirmLabel="Delete incident"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
