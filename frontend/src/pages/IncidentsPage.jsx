import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, AlertTriangle, Loader2, Plus, Search } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { Modal } from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatRelativeTime } from '../utils/format.js';

const EMPTY_FORM = {
  title: '',
  summary: '',
  serviceId: '',
  severity: 'medium',
  assignee: '',
};

export function IncidentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { notify } = useToast();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest('/services')
      .then((res) => {
        setServices(res.data);
        if (res.data.length > 0) {
          setForm((prev) => ({ ...prev, serviceId: prev.serviceId || res.data[0].id }));
        }
      })
      .catch(() => {});
  }, []);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (status) qs.set('status', status);
      if (severity) qs.set('severity', severity);
      if (serviceFilter) qs.set('serviceId', serviceFilter);
      qs.set('page', String(page));
      qs.set('limit', '10');

      const res = await apiRequest(`/incidents?${qs.toString()}`);
      setItems(res.data.items);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err.message || 'Failed to load incidents');
    } finally {
      setLoading(false);
    }
  }, [search, status, severity, serviceFilter, page]);

  useEffect(() => {
    const handle = setTimeout(loadIncidents, 180);
    return () => clearTimeout(handle);
  }, [loadIncidents]);

  const openCreateModal = () => {
    setForm({
      ...EMPTY_FORM,
      serviceId: services[0]?.id || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    if (searchParams.has('new')) {
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.serviceId) {
      setFormError('Please register a service before logging an incident.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/incidents', {
        method: 'POST',
        body: {
          title: form.title.trim(),
          summary: form.summary.trim(),
          serviceId: form.serviceId,
          severity: form.severity,
          assignee: form.assignee.trim() || 'Unassigned',
        },
      });
      notify(`Created incident ${res.data.key}`);
      closeModal();
      setPage(1);
      await loadIncidents();
    } catch (err) {
      const detail = err.details?.map((d) => d.message).join(' · ');
      setFormError(detail || err.message || 'Failed to create incident');
    } finally {
      setSubmitting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStatus('');
    setSeverity('');
    setServiceFilter('');
    setPage(1);
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Incidents</h1>
          <p className="page-subtitle">
            Search, filter, triage, and track resolution status across all services.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} />
            Log Incident
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="card">
        <div className="filter-bar">
          <div className="search-wrap">
            <Search size={15} className="search-icon" aria-hidden="true" />
            <input
              id="incident-search"
              type="search"
              className="input"
              placeholder="Search key, title, summary, or assignee..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            aria-label="Filter by status"
            className="select"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
          </select>
          <select
            aria-label="Filter by severity"
            className="select"
            value={severity}
            onChange={(e) => {
              setSeverity(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            aria-label="Filter by service"
            className="select"
            value={serviceFilter}
            onChange={(e) => {
              setServiceFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All services</option>
            {services.map((svc) => (
              <option key={svc.id} value={svc.id}>
                {svc.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="loading-state">
            <Loader2 size={18} className="spin" />
            Loading incidents...
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <AlertTriangle size={28} style={{ opacity: 0.45 }} />
            <h3>No matching incidents</h3>
            <p>
              {search || status || severity || serviceFilter
                ? 'Try adjusting or clearing your active filters.'
                : 'Log your first incident to start tracking resolution workflows.'}
            </p>
            {search || status || severity || serviceFilter ? (
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                Clear filters
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                Log Incident
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Service</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Assignee</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((inc) => (
                    <tr key={inc.id}>
                      <td className="incident-key" style={{ whiteSpace: 'nowrap' }}>
                        {inc.key}
                      </td>
                      <td>
                        <Link to={`/incidents/${inc.id}`} className="row-link">
                          {inc.title}
                        </Link>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {inc.service?.name || 'Unknown'}
                      </td>
                      <td>
                        <StatusBadge value={inc.severity} showDot={false} />
                      </td>
                      <td>
                        <StatusBadge value={inc.status} />
                      </td>
                      <td style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {inc.assignee}
                      </td>
                      <td className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatRelativeTime(inc.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <span>
                Showing {items.length} of {pagination.total} incident(s)
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span className="mono" style={{ fontSize: 12 }}>
                  Page {pagination.page} / {pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        title="Log new incident"
        onClose={submitting ? undefined : closeModal}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={closeModal} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" form="create-incident-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create incident'}
            </button>
          </>
        }
      >
        <form id="create-incident-form" onSubmit={handleCreate} className="form-stack">
          {formError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{formError}</span>
            </div>
          )}

          <div className="field">
            <label htmlFor="inc-title">Title</label>
            <input
              id="inc-title"
              className="input"
              placeholder="e.g. Elevated 500 errors on checkout endpoint"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              minLength={4}
              maxLength={140}
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="inc-service">Affected service</label>
              <select
                id="inc-service"
                className="select"
                value={form.serviceId}
                onChange={(e) => setForm({ ...form, serviceId: e.target.value })}
                required
              >
                {services.map((svc) => (
                  <option key={svc.id} value={svc.id}>
                    {svc.name} ({svc.environment})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="inc-severity">Severity</label>
              <select
                id="inc-severity"
                className="select"
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="inc-assignee">Assignee (optional)</label>
            <input
              id="inc-assignee"
              className="input"
              placeholder="Engineer name or team"
              value={form.assignee}
              onChange={(e) => setForm({ ...form, assignee: e.target.value })}
              maxLength={80}
            />
          </div>

          <div className="field">
            <label htmlFor="inc-summary">Summary &amp; impact</label>
            <textarea
              id="inc-summary"
              className="textarea"
              placeholder="Describe observed symptoms, affected users, and initial context..."
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              required
              minLength={8}
              maxLength={1200}
            />
          </div>

          <div className="alert alert-info">
            <span style={{ fontSize: 12.5 }}>
              Logging a <strong>high</strong> or <strong>critical</strong> incident automatically
              updates the affected service&apos;s health status.
            </span>
          </div>
        </form>
      </Modal>
    </div>
  );
}
