import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Plus,
  Edit3,
  Trash2,
  Mail,
  MapPin,
  Check,
  X,
  AlertCircle,
  ShieldAlert
} from 'lucide-react';
import {
  fetchDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment
} from '../../../../features/reports/services/department.service';
import { ISSUE_CATEGORIES } from '../../../../constants/issueCategories';
import Button from '../../../../components/common/Button/Button';
import Modal from '../../../../components/common/Modal/Modal';
import Loader from '../../../../components/common/Loader/Loader';
import './DepartmentManager.css';

const EMPTY_FORM = {
  code: '',
  name: '',
  authority: '',
  email: '',
  phone: '',
  pincodesText: '',
  localitiesText: '',
  categories: ['pothole'],
  keywordsText: '',
  contacts: [
    { priority: 1, role: 'Primary Officer / Ward Engineer', email: '', phone: '', minSeverity: 'Low' },
    { priority: 2, role: 'Department Head (Medium+ Escalation)', email: '', phone: '', minSeverity: 'Medium' },
    { priority: 3, role: 'Commissioner / Control Room (High)', email: '', phone: '', minSeverity: 'High' }
  ]
};

export default function DepartmentManager({ onDepartmentsUpdated }) {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDepartments(true);
      if (res?.success) {
        setDepartments(res.data || []);
      }
    } catch (err) {
      setError(err.message || 'Failed to load department directory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const openCreateModal = () => {
    setEditingCode(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (dept) => {
    const sorted = Array.isArray(dept.contacts)
      ? [...dept.contacts].sort((a, b) => (a.priority || 1) - (b.priority || 1))
      : [];

    const contacts = [1, 2, 3].map((prio) => {
      const existing = sorted.find((c) => c.priority === prio) || sorted[prio - 1];
      return {
        priority: prio,
        role: existing?.role || EMPTY_FORM.contacts[prio - 1].role,
        email: existing?.email || (prio === 1 ? dept.email : ''),
        phone: existing?.phone || '',
        minSeverity: existing?.minSeverity || EMPTY_FORM.contacts[prio - 1].minSeverity
      };
    });

    setEditingCode(dept.code);
    setForm({
      code: dept.code,
      name: dept.name || '',
      authority: dept.authority || '',
      email: dept.email || '',
      phone: dept.phone || '',
      pincodesText: (dept.pincodes || []).join(', '),
      localitiesText: (dept.localities || []).join(', '),
      categories: Array.isArray(dept.categories) ? dept.categories : [],
      keywordsText: (dept.keywords || []).join(', '),
      contacts
    });
    setFormError(null);
    setModalOpen(true);
  };

  const toggleCategory = (catId) => {
    setForm((prev) => {
      const exists = prev.categories.includes(catId);
      return {
        ...prev,
        categories: exists
          ? prev.categories.filter((c) => c !== catId)
          : [...prev.categories, catId]
      };
    });
  };

  const updateContactRow = (idx, field, val) => {
    setForm((prev) => {
      const nextContacts = prev.contacts.map((row, i) => (i === idx ? { ...row, [field]: val } : row));
      const updatedEmail = idx === 0 && field === 'email' ? val : prev.email;
      return { ...prev, email: updatedEmail, contacts: nextContacts };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);

    const primaryEmail = (form.contacts[0]?.email || form.email || '').trim();
    if (!form.name.trim() || !primaryEmail) {
      setFormError('Department name and Priority 1 email are required.');
      return;
    }

    const payload = {
      code: editingCode || form.code,
      name: form.name.trim(),
      authority: form.authority.trim(),
      email: primaryEmail,
      phone: form.phone.trim(),
      pincodes: form.pincodesText.split(',').map((s) => s.trim()).filter(Boolean),
      localities: form.localitiesText.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
      categories: form.categories,
      keywords: form.keywordsText.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
      contacts: form.contacts
        .filter((c) => c.email && c.email.trim())
        .map((c) => ({ ...c, email: c.email.trim().toLowerCase() }))
    };

    setSaving(true);
    try {
      if (editingCode) {
        await updateDepartment(editingCode, payload);
      } else {
        await createDepartment(payload);
      }
      setModalOpen(false);
      await loadList();
      if (onDepartmentsUpdated) onDepartmentsUpdated();
    } catch (err) {
      setFormError(err.message || 'Failed to save department');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (code) => {
    if (!window.confirm(`Delete department "${code}" from MongoDB?`)) return;
    try {
      await deleteDepartment(code);
      await loadList();
      if (onDepartmentsUpdated) onDepartmentsUpdated();
    } catch (err) {
      alert(err.message || 'Failed to delete department');
    }
  };

  if (loading) {
    return <Loader text="Loading Department Email Directory..." size="md" />;
  }

  return (
    <div className="dept-manager-wrap">
      <div className="dept-manager-header">
        <div>
          <h2 className="dept-manager-title">Department & Prioritized Email Database</h2>
          <p className="dept-manager-subtitle">
            Used automatically by citizen complaint drafts & reports based on pincode, locality, category, and severity.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={openCreateModal}>
          <Plus size={16} />
          <span>Add Department Email</span>
        </Button>
      </div>

      {error && (
        <div className="admin-error-box">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="dept-cards-grid">
        {departments.map((dept) => {
          const sortedContacts = Array.isArray(dept.contacts)
            ? [...dept.contacts].sort((a, b) => (a.priority || 1) - (b.priority || 1))
            : [{ priority: 1, role: 'Primary Officer', email: dept.email, minSeverity: 'Low' }];

          return (
            <div key={dept.code} className="dept-db-card">
              <div className="dept-db-card__top">
                <div>
                  <span className="dept-code-pill">{dept.code}</span>
                  <h3 className="dept-db-card__name">{dept.name}</h3>
                  {dept.authority && <p className="dept-db-card__auth">{dept.authority}</p>}
                </div>
                <div className="dept-db-card__actions">
                  <button
                    type="button"
                    className="dept-icon-btn"
                    onClick={() => openEditModal(dept)}
                    title="Edit department emails & pincodes"
                  >
                    <Edit3 size={15} />
                  </button>
                  {dept.code !== 'civic_control' && (
                    <button
                      type="button"
                      className="dept-icon-btn dept-icon-btn--danger"
                      onClick={() => handleDelete(dept.code)}
                      title="Delete department"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>

              <div className="dept-priority-list">
                {sortedContacts.map((c) => (
                  <div key={`${dept.code}-${c.priority}-${c.email}`} className="dept-priority-row">
                    <span className={`prio-badge prio-badge--${c.priority}`}>P{c.priority}</span>
                    <div className="prio-info">
                      <strong>{c.email}</strong>
                      <span>
                        {c.role} · {c.minSeverity}+ severity
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="dept-meta-tags">
                {dept.categories?.length > 0 && (
                  <div className="dept-meta-line">
                    <strong>Categories:</strong> {dept.categories.join(', ')}
                  </div>
                )}
                {dept.pincodes?.length > 0 && (
                  <div className="dept-meta-line">
                    <MapPin size={12} /> <strong>Pincodes:</strong> {dept.pincodes.join(', ')}
                  </div>
                )}
                {dept.localities?.length > 0 && (
                  <div className="dept-meta-line">
                    <strong>Localities:</strong> {dept.localities.join(', ')}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCode ? `Edit Department: ${editingCode}` : 'Add Municipal Department Email'}
        maxWidth="700px"
      >
        <form className="dept-form" onSubmit={handleSave}>
          {formError && (
            <div className="dept-form-error">
              <ShieldAlert size={16} />
              <span>{formError}</span>
            </div>
          )}

          <div className="dept-form-grid">
            <div className="dept-field">
              <label>Unique Code *</label>
              <input
                type="text"
                placeholder="e.g. bmc_ward28_roads"
                value={form.code}
                disabled={Boolean(editingCode)}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                required
              />
            </div>

            <div className="dept-field">
              <label>Authority / Body</label>
              <input
                type="text"
                placeholder="e.g. Bidhannagar Municipal Corp"
                value={form.authority}
                onChange={(e) => setForm({ ...form, authority: e.target.value })}
              />
            </div>

            <div className="dept-field dept-field--full">
              <label>Department Display Name *</label>
              <input
                type="text"
                placeholder="e.g. Salt Lake Sector V Roads Wing"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div className="dept-field">
              <label>Pincodes (comma-separated)</label>
              <input
                type="text"
                placeholder="700091, 700102, 700106"
                value={form.pincodesText}
                onChange={(e) => setForm({ ...form, pincodesText: e.target.value })}
              />
            </div>

            <div className="dept-field">
              <label>Helpline Phone</label>
              <input
                type="text"
                placeholder="+913323346000"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div className="dept-field dept-field--full">
              <label>Localities / Areas (comma-separated)</label>
              <input
                type="text"
                placeholder="salt lake, keshtopur, sector v, bidhannagar"
                value={form.localitiesText}
                onChange={(e) => setForm({ ...form, localitiesText: e.target.value })}
              />
            </div>
          </div>

          <div className="dept-field">
            <label>Handled Issue Categories</label>
            <div className="dept-cat-chips">
              {ISSUE_CATEGORIES.map((c) => {
                const active = form.categories.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`dept-cat-chip ${active ? 'dept-cat-chip--active' : ''}`}
                    onClick={() => toggleCategory(c.id)}
                  >
                    {active && <Check size={12} />}
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="dept-contacts-editor">
            <label className="dept-contacts-heading">
              <Mail size={15} />
              <span>Prioritized Email Escalation Ladder (P1 = To, P2/P3 = Auto CC)</span>
            </label>
            {form.contacts.map((row, idx) => (
              <div key={row.priority} className="dept-contact-edit-row">
                <span className={`prio-badge prio-badge--${row.priority}`}>P{row.priority}</span>
                <input
                  type="email"
                  placeholder={idx === 0 ? 'Primary Email (Required) *' : 'Optional Escalation Email'}
                  value={row.email}
                  onChange={(e) => updateContactRow(idx, 'email', e.target.value)}
                  required={idx === 0}
                />
                <input
                  type="text"
                  placeholder="Officer Role"
                  value={row.role}
                  onChange={(e) => updateContactRow(idx, 'role', e.target.value)}
                />
                <select
                  value={row.minSeverity}
                  onChange={(e) => updateContactRow(idx, 'minSeverity', e.target.value)}
                >
                  <option value="Low">Low+</option>
                  <option value="Medium">Medium+</option>
                  <option value="High">High only</option>
                </select>
              </div>
            ))}
          </div>

          <div className="dept-form-actions">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              <X size={15} />
              <span>Cancel</span>
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              <Check size={15} />
              <span>{editingCode ? 'Save Changes' : 'Create Department'}</span>
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
