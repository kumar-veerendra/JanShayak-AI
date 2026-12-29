import React, { useState, useEffect } from 'react';
import { CheckCircle2, Building2, Hash, FileText, Camera } from 'lucide-react';
import Modal from '../../../../components/common/Modal/Modal';
import Button from '../../../../components/common/Button/Button';
import { useLanguage } from '../../../../context/LanguageContext';
import './EscalationModal.css';

export default function EscalationModal({
  isOpen,
  onClose,
  report,
  onSave
}) {
  const { t } = useLanguage();

  const [status, setStatus] = useState('submitted');
  const [forwardedTo, setForwardedTo] = useState('');
  const [officialRefNumber, setOfficialRefNumber] = useState('');
  const [officialRemarks, setOfficialRemarks] = useState('');
  const [afterImageFile, setAfterImageFile] = useState(null);
  const [afterImagePreview, setAfterImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (report) {
      setStatus(report.status || 'submitted');
      setForwardedTo(report.escalation?.forwardedTo || report.department?.name || '');
      setOfficialRefNumber(report.escalation?.officialRefNumber || '');
      setOfficialRemarks(report.escalation?.officialRemarks || '');
      setAfterImageFile(null);
      setAfterImagePreview(report.resolutionVerification?.afterImageUrl || null);
    }
  }, [report]);

  if (!report) return null;

  const handleAfterImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAfterImageFile(file);
    setAfterImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let payload;
      if (afterImageFile) {
        payload = new FormData();
        payload.append('status', status);
        payload.append('forwardedTo', forwardedTo.trim());
        payload.append('officialRefNumber', officialRefNumber.trim());
        payload.append('officialRemarks', officialRemarks.trim());
        payload.append('afterImage', afterImageFile);
      } else {
        payload = {
          status,
          forwardedTo: forwardedTo.trim(),
          officialRefNumber: officialRefNumber.trim(),
          officialRemarks: officialRemarks.trim()
        };
      }
      await onSave(report.trackingId, payload);
      onClose();
    } catch (err) {
      alert(`Failed to update escalation details: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('editEscalationTitle')}
      maxWidth="600px"
    >
      <form onSubmit={handleSubmit} className="escalation-form">
        <div className="escalation-tracking-strip">
          <span>Tracking ID: <strong>{report.trackingId}</strong></span>
          <span>Category: <strong>{t(`cat_${report.category}`, report.category)}</strong></span>
        </div>

        {/* Status Picker */}
        <div className="escalation-field">
          <label className="escalation-label">{t('statusLabel')}</label>
          <div className="escalation-status-options">
            {[
              { id: 'submitted', label: t('statusSubmitted'), color: 'submitted' },
              { id: 'forwarded', label: t('statusForwarded'), color: 'forwarded' },
              { id: 'under_review', label: t('statusUnderReview'), color: 'under_review' },
              { id: 'resolved', label: t('statusResolved'), color: 'resolved' },
              { id: 'rejected', label: t('statusRejected'), color: 'rejected' }
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                className={`status-chip-btn status-chip-btn--${st.color} ${
                  status === st.id ? 'status-chip-btn--selected' : ''
                }`}
                onClick={() => setStatus(st.id)}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {/* Forwarded To Department */}
        <div className="escalation-field">
          <label className="escalation-label">
            <Building2 size={15} />
            <span>{t('forwardedToLabel')}</span>
          </label>
          <input
            type="text"
            className="escalation-input"
            placeholder="e.g. KMC Ward 84 Civil Wing / CESC Kolkata"
            value={forwardedTo}
            onChange={(e) => setForwardedTo(e.target.value)}
          />
        </div>

        {/* Official Reference / Grievance Docket Number */}
        <div className="escalation-field">
          <label className="escalation-label">
            <Hash size={15} />
            <span>{t('officialRefLabel')}</span>
          </label>
          <input
            type="text"
            className="escalation-input"
            placeholder="e.g. KMC-2026-9812 / CESC-EM-409"
            value={officialRefNumber}
            onChange={(e) => setOfficialRefNumber(e.target.value)}
          />
        </div>

        {/* Official Action / Resolution Remarks */}
        <div className="escalation-field">
          <label className="escalation-label">
            <FileText size={15} />
            <span>{t('officialRemarksLabel')}</span>
          </label>
          <textarea
            className="escalation-textarea"
            rows={3}
            placeholder="e.g. Official update from Ward Officer: Inspection done. Repair completed by road crew."
            value={officialRemarks}
            onChange={(e) => setOfficialRemarks(e.target.value)}
          />
        </div>

        {/* Gap 7: Optional After-Repair Proof Photo when Resolving */}
        {status === 'resolved' && (
          <div className="escalation-field">
            <label className="escalation-label">
              <Camera size={15} />
              <span>After-Repair Proof Photo (Optional — for Citizen Verification)</span>
            </label>
            <input
              type="file"
              accept="image/*"
              className="escalation-file-input"
              onChange={handleAfterImageChange}
            />
            {afterImagePreview && (
              <div className="escalation-after-preview-wrap">
                <img src={afterImagePreview} alt="After repair proof" className="escalation-after-preview" />
              </div>
            )}
          </div>
        )}

        <div className="escalation-form-actions">
          <Button type="button" variant="secondary" size="md" onClick={onClose}>
            <span>Cancel</span>
          </Button>
          <Button type="submit" variant="primary" size="md" loading={loading}>
            <CheckCircle2 size={16} />
            <span>{loading ? t('savingEscalation') : t('saveEscalationBtn')}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
