import React, { useState } from 'react';
import { CheckCircle, Copy, Check, ArrowRight, PlusCircle, ShieldCheck, Building2, AlertTriangle } from 'lucide-react';
import Button from '../../../../components/common/Button/Button';
import { useLanguage } from '../../../../context/LanguageContext';
import './ReportSuccess.css';

export default function ReportSuccess({ reportData, onReportAnother, onTrackReport }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const trackingId = reportData?.trackingId || 'JS-2026-XXXXXX';
  const assignedDept = reportData?.department;
  const severity = reportData?.severity;

  const severityLevel = severity?.level || 'Medium';
  const severityLabel =
    severityLevel === 'High'
      ? t('severityHigh')
      : severityLevel === 'Low'
      ? t('severityLow')
      : t('severityMedium');

  const handleCopy = () => {
    navigator.clipboard.writeText(trackingId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="report-success-card">
      <div className="report-success__icon-wrap">
        <CheckCircle size={48} />
      </div>

      <h2 className="report-success__title">{t('successTitle')}</h2>
      <p className="report-success__desc">
        {t('successDesc')}
      </p>

      <div className="tracking-id-badge">
        <span className="tracking-id-badge__label">{t('yourTrackingId')}</span>
        <div className="tracking-id-badge__code-row">
          <span className="tracking-id-badge__code">{trackingId}</span>
          <button
            type="button"
            className="tracking-id-badge__copy-btn"
            onClick={handleCopy}
            title="Copy Tracking ID"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span>{copied ? t('copied') : t('copy')}</span>
          </button>
        </div>
      </div>

      {(assignedDept || severity) && (
        <div className="report-success__routing-grid">
          {assignedDept && (
            <div className="routing-pill-card">
              <span className="routing-pill-label">{t('assignedDepartmentLabel')}</span>
              <div className="routing-pill-val">
                <Building2 size={15} />
                <strong>{assignedDept.name}</strong>
              </div>
            </div>
          )}
          {severity && (
            <div className="routing-pill-card">
              <span className="routing-pill-label">{t('severityPriorityLabel')}</span>
              <div className={`routing-severity-badge routing-severity-badge--${severityLevel.toLowerCase()}`}>
                <AlertTriangle size={14} />
                <strong>{severityLabel} ({severity.score}/100)</strong>
              </div>
            </div>
          )}
        </div>
      )}

      {reportData?.duplicateOf && (
        <div className="report-success__info-box">
          <div className="report-success__info-item">
            <AlertTriangle size={16} />
            <span>
              Linked to existing nearby report <strong>{reportData.duplicateOf}</strong> to boost resolution priority.
            </span>
          </div>
        </div>
      )}

      <div className="report-success__info-box">
        <div className="report-success__info-item">
          <ShieldCheck size={16} />
          <span>{t('saveTrackingHint')}</span>
        </div>
      </div>

      <div className="report-success__actions">
        {onTrackReport && (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => onTrackReport(trackingId)}
          >
            <span>{t('trackStatusBtn')}</span>
            <ArrowRight size={18} />
          </Button>
        )}
        <Button
          variant="secondary"
          size="md"
          fullWidth
          onClick={onReportAnother}
        >
          <PlusCircle size={16} />
          <span>{t('reportAnotherBtn')}</span>
        </Button>
      </div>
    </div>
  );
}
