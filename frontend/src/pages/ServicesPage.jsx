import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ExternalLink, Loader2, Pencil, Plus, Server, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { Modal } from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useToast } from '../components/Toast.jsx';

const EMPTY_FORM = {
  name: '',
  environment: 'production',
  status: 'operational',
  owner: '',
  repoUrl: '',
  description: '',
};

export function ServicesPage() {
  const { notify } = useToast();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/services');
      setServices(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load services');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (svc) => {
    setEditing(svc);
    setForm({
      name: svc.name,
      environment: svc.environment,
      status: svc.status,
      owner: svc.owner,
      repoUrl: svc.repoUrl || '',
      description: svc.description || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editing) {
        await apiRequest(`/services/${editing.id}`, {
          method: 'PATCH',
          body: form,
        });
        notify(`Updated ${form.name}`);
      } else {
        await apiRequest('/services', {
          method: 'POST',
          body: form,
        });
        notify(`Registered ${form.name}`);
      }
      setModalOpen(false);
      await loadServices();
    } catch (err) {
      const detail = err.details?.map((d) => d.message).join(' · ');
      setFormError(detail || err.message || 'Failed to save service');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatus = async (svc, status) => {
    try {
      await apiRequest(`/services/${svc.id}`, {
        method: 'PATCH',
        body: { status },
      });
      setServices((prev) =>
        prev.map((item) => (item.id === svc.id ? { ...item, status } : item))
      );
      notify(`${svc.name} marked ${status}`);
    } catch (err) {
      notify(err.message || 'Could not update status', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/services/${deleteTarget.id}`, { method: 'DELETE' });
      notify(`Deleted ${deleteTarget.name}`);
      setDeleteTarget(null);
      await loadServices();
    } catch (err) {
      notify(err.message || 'Cannot delete service', 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Service Registry</h1>
          <p className="page-subtitle">
            Manage monitored cloud services, ownership teams, and live operational health.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} />
            Add Service
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="loading-state">
          <Loader2 size={20} className="spin" />
          Loading services...
        </div>
      ) : services.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <Server size={28} style={{ opacity: 0.45 }} />
            <h3>No services registered</h3>
            <p>Add your first cloud service to begin linking incidents and tracking health.</p>
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              Add Service
            </button>
          </div>
        </div>
      ) : (
        <div className="services-grid">
          {services.map((svc) => (
            <article key={svc.id} className="service-card">
              <div className="service-card-head">
                <div>
                  <h2 className="service-name">{svc.name}</h2>
                  <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {svc.slug} · {svc.environment}
                  </span>
                </div>
                <StatusBadge value={svc.status} />
              </div>

              <p className="service-desc">
                {svc.description || 'No description provided for this service.'}
              </p>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <select
                  aria-label={`Change status for ${svc.name}`}
                  className="select"
                  style={{ height: 32, fontSize: 12.5, width: 'auto' }}
                  value={svc.status}
                  onChange={(e) => handleQuickStatus(svc, e.target.value)}
                >
                  <option value="operational">Operational</option>
                  <option value="degraded">Degraded</option>
                  <option value="outage">Outage</option>
                </select>

                <span className="mono" style={{ fontSize: 12, color: svc.openIncidents > 0 ? 'var(--err-text)' : 'var(--text-muted)' }}>
                  {svc.openIncidents} active
                </span>
              </div>

              <div className="service-meta-row">
                <span>Owner: <strong>{svc.owner}</strong></span>
                <div className="service-actions">
                  {svc.repoUrl && (
                    <a
                      href={svc.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-icon"
                      aria-label={`Open repository for ${svc.name}`}
                      title="Open repository"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => openEdit(svc)}
                    aria-label={`Edit ${svc.name}`}
                    title="Edit service"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => setDeleteTarget(svc)}
                    aria-label={`Delete ${svc.name}`}
                    title="Delete service"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? `Edit ${editing.name}` : 'Register new service'}
        onClose={submitting ? undefined : () => setModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" form="service-form" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : editing ? 'Save changes' : 'Add service'}
            </button>
          </>
        }
      >
        <form id="service-form" onSubmit={handleSubmit} className="form-stack">
          {formError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{formError}</span>
            </div>
          )}

          <div className="field">
            <label htmlFor="svc-name">Service name</label>
            <input
              id="svc-name"
              className="input"
              placeholder="e.g. Payment Gateway"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              minLength={2}
              maxLength={80}
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="svc-env">Environment</label>
              <select
                id="svc-env"
                className="select"
                value={form.environment}
                onChange={(e) => setForm({ ...form, environment: e.target.value })}
              >
                <option value="production">Production</option>
                <option value="staging">Staging</option>
                <option value="development">Development</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="svc-status">Health status</label>
              <select
                id="svc-status"
                className="select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="operational">Operational</option>
                <option value="degraded">Degraded</option>
                <option value="outage">Outage</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="svc-owner">Owner team</label>
            <input
              id="svc-owner"
              className="input"
              placeholder="e.g. Platform Core"
              value={form.owner}
              onChange={(e) => setForm({ ...form, owner: e.target.value })}
              required
              maxLength={80}
            />
          </div>

          <div className="field">
            <label htmlFor="svc-repo">Repository URL (optional)</label>
            <input
              id="svc-repo"
              className="input"
              type="url"
              placeholder="https://github.com/org/repo"
              value={form.repoUrl}
              onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="svc-desc">Description</label>
            <textarea
              id="svc-desc"
              className="textarea"
              placeholder="Short summary of what this service handles..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              maxLength={400}
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name}?`}
        message="Services with linked incidents cannot be deleted until those incidents are removed. Proceed?"
        confirmLabel="Delete service"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
