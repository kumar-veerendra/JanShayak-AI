import React, { useState, useEffect } from 'react';
import {
  Search,
  MapPin,
  Calendar,
  Clock,
  AlertCircle,
  ExternalLink,
  Building2,
  CheckCircle2,
  FileCheck2,
  ShieldCheck,
  Send,
  AlertTriangle
} from 'lucide-react';
import { useParams, useSearchParams } from 'react-router-dom';
import { trackReport, verifyReportResolution } from '../../features/reports/services/report.service';
import { useLanguage } from '../../context/LanguageContext';
import Loader from '../../components/common/Loader/Loader';
import Button from '../../components/common/Button/Button';
import './Track.css';

export default function Track({ initialTrackingId }) {
  const { t } = useLanguage();
  const { trackingId: routeTrackingId } = useParams();
  const [searchParams] = useSearchParams();
  const queryTrackingId = searchParams.get('id');

  const activeId = routeTrackingId || queryTrackingId || initialTrackingId || '';
  const [trackingId, setTrackingId] = useState(activeId);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [verifyComment, setVerifyComment] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState(null);

  const fetchTrackData = async (idToSearch) => {
    const id = (idToSearch || trackingId).trim();
    if (!id) return;

    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const res = await trackReport(id);
      if (res.success && res.data) {
        setReport(res.data);
      }
    } catch (err) {
      setError(err.message || 'No civic report found with this Tracking ID.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    if (e) e.preventDefault();
    setVerifyMessage(null);
    fetchTrackData(trackingId);
  };

  const handleCitizenVerify = async (action) => {
    if (!report?.trackingId) return;
    setVerifying(true);
    setVerifyMessage(null);
    try {
      const res = await verifyReportResolution(report.trackingId, {
        action,
        comment: verifyComment
      });
      if (res.success && res.data) {
        setReport(res.data);
        setVerifyComment('');
        setVerifyMessage(res.message);
      }
    } catch (err) {
      setVerifyMessage(err.message || 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (activeId) {
      setTrackingId(activeId);
      fetchTrackData(activeId);
    }
  }, [activeId]);

  const getCategoryLabel = (id) => t(`cat_${id}`, id);

  const getStatusLabel = (status) => {
    if (status === 'submitted') return t('statusSubmitted');
    if (status === 'forwarded') return t('statusForwarded');
    if (status === 'under_review') return t('statusUnderReview');
    if (status === 'resolved') return t('statusResolved');
    if (status === 'rejected') return t('statusRejected');
    return status;
  };

  const isStepDone = (stepName) => {
    if (!report) return false;
    const current = report.status;
    if (stepName === 'submitted') return true;
    if (stepName === 'forwarded') return ['forwarded', 'under_review', 'resolved'].includes(current);
    if (stepName === 'under_review') return ['under_review', 'resolved'].includes(current);
    if (stepName === 'resolved') return current === 'resolved';
    return false;
  };

  return (
    <div className="track-page-container">
      <div className="track-header">
        <h1 className="track-title">{t('trackTitle')}</h1>
        <p className="track-subtitle">{t('trackSubtitle')}</p>
      </div>

      <form className="track-search-card" onSubmit={handleSearch}>
        <div className="track-search-input-wrap">
          <Search size={20} className="track-search-icon" />
          <input
            type="text"
            className="track-search-input"
            placeholder={t('trackInputPlaceholder')}
            value={trackingId}
            onChange={(e) => setTrackingId(e.target.value.toUpperCase())}
            required
          />
        </div>
        <Button type="submit" variant="primary" size="md" loading={loading}>
          <span>{t('trackActionBtn')}</span>
        </Button>
      </form>

      {loading && <Loader text={t('checkingRegistry')} size="md" />}

      {error && (
        <div className="track-error-alert">
          <AlertCircle size={20} />
          <div>
            <strong>{t('trackFailedTitle')}</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {report && (
        <div className="track-result-card">
          {/* Reassurance Banner for Citizen */}
          <div className="citizen-reassurance-banner">
            <ShieldCheck size={20} className="reassurance-icon" />
            <p>{t('citizenReassurance')}</p>
          </div>

          {/* 4-Stage Resolution Lifecycle Timeline */}
          <div className="timeline-section">
            <h3 className="timeline-title">{t('resolutionLifecycle')}</h3>
            <div className="timeline-track">
              {/* Step 1: Registered */}
              <div className={`timeline-step ${isStepDone('submitted') ? 'timeline-step--completed' : ''}`}>
                <div className="timeline-circle">1</div>
                <span>{t('timelineSubmitted')}</span>
              </div>
              <div className={`timeline-line ${isStepDone('forwarded') ? 'timeline-line--active' : ''}`} />

              {/* Step 2: Forwarded */}
              <div className={`timeline-step ${isStepDone('forwarded') ? 'timeline-step--completed' : ''}`}>
                <div className="timeline-circle">2</div>
                <span>{t('timelineForwarded')}</span>
              </div>
              <div className={`timeline-line ${isStepDone('under_review') ? 'timeline-line--active' : ''}`} />

              {/* Step 3: Under Action */}
              <div className={`timeline-step ${isStepDone('under_review') ? 'timeline-step--completed' : ''}`}>
                <div className="timeline-circle">3</div>
                <span>{t('timelineUnderReview')}</span>
              </div>
              <div className={`timeline-line ${isStepDone('resolved') ? 'timeline-line--active' : ''}`} />

              {/* Step 4: Resolved */}
              <div className={`timeline-step ${isStepDone('resolved') ? 'timeline-step--completed' : ''}`}>
                <div className="timeline-circle">4</div>
                <span>{t('timelineResolved')}</span>
              </div>
            </div>
          </div>

          {/* Forwarding Status Details Banner */}
          {report.escalation?.forwardedTo && (
            <div className="track-escalation-alert">
              <Building2 size={18} className="escalation-icon" />
              <div>
                <span className="escalation-header">
                  {t('escalatedToInfo')} <strong>{report.escalation.forwardedTo}</strong>
                </span>
                {report.escalation?.officialRefNumber && (
                  <span className="escalation-ref-badge">
                    {t('officialRefBadge')} {report.escalation.officialRefNumber}
                  </span>
                )}
                {report.escalation?.forwardedAt && (
                  <span className="escalation-date">
                    (on {new Date(report.escalation.forwardedAt).toLocaleDateString()})
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="track-result-grid">
            {/* Image Preview */}
            <div className="track-img-wrap">
              <img src={report.image?.url} alt={report.category} className="track-img" />
              <span className={`status-pill status-pill--${report.status}`}>
                {getStatusLabel(report.status)}
              </span>
            </div>

            {/* Details */}
            <div className="track-details">
              <div className="track-details__header">
                <span className="track-badge-id">{report.trackingId}</span>
                <span className="track-badge-category">{getCategoryLabel(report.category)}</span>
                {report.severity?.level && (
                  <span className={`track-severity-pill track-severity-pill--${report.severity.level.toLowerCase()}`}>
                    <AlertTriangle size={12} />
                    <span>
                      {report.severity.level === 'High'
                        ? t('severityHigh')
                        : report.severity.level === 'Low'
                        ? t('severityLow')
                        : t('severityMedium')}
                    </span>
                  </span>
                )}
                {report.duplicateOf && (
                  <span className="track-duplicate-pill">
                    Linked to {report.duplicateOf}
                  </span>
                )}
                {report.duplicateCount > 0 && (
                  <span className="track-duplicate-pill">
                    +{report.duplicateCount} nearby confirmations
                  </span>
                )}
              </div>

              {(report.department?.name || report.severity?.reasons?.length > 0) && (
                <div className="track-routing-card">
                  {report.department?.name && (
                    <div className="track-routing-row">
                      <Building2 size={15} className="track-routing-icon" />
                      <div>
                        <span className="track-info-label">{t('assignedDepartmentLabel')}: </span>
                        <strong>{report.department.name}</strong>
                      </div>
                    </div>
                  )}
                  {report.severity?.reasons?.length > 0 && (
                    <div className="track-routing-reason">
                      <span>{report.severity.reasons[0]}</span>
                    </div>
                  )}
                </div>
              )}

              {report.description && (
                <div className="track-info-block">
                  <span className="track-info-label">{t('descriptionLabel')}:</span>
                  <p className="track-info-text">{report.description}</p>
                </div>
              )}

              {/* Official Remarks Note */}
              {report.escalation?.officialRemarks && (
                <div className="track-remarks-box">
                  <span className="track-remarks-title">
                    <CheckCircle2 size={14} />
                    <span>{t('officialRemarksTitle')}</span>
                  </span>
                  <p className="track-remarks-text">{report.escalation.officialRemarks}</p>
                </div>
              )}

              <div className="track-info-block">
                <span className="track-info-label">{t('taggedLocationLabel')}:</span>
                <div className="track-location-row">
                  <MapPin size={16} />
                  <span>
                    {report.location?.address?.formattedAddress ||
                      `${report.location?.latitude}, ${report.location?.longitude}`}
                  </span>
                </div>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${report.location?.latitude}&mlon=${report.location?.longitude}#map=17/${report.location?.latitude}/${report.location?.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="track-map-link"
                >
                  <span>{t('openInMap')}</span>
                  <ExternalLink size={12} />
                </a>
              </div>

              <div className="track-info-block">
                <span className="track-info-label">{t('reportedOnLabel')}:</span>
                <div className="track-date-row">
                  <Calendar size={15} />
                  <span>
                    {new Date(report.createdAt).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short'
                    })}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Gap 7: Resolution Verification (Before/After Proof & Citizen Confirm/Reopen) */}
          {(report.status === 'resolved' || report.resolutionVerification?.citizenStatus !== 'pending' && report.resolutionVerification?.citizenStatus) && (
            <div className="track-verification-card">
              <div className="track-verification-header">
                <CheckCircle2 size={18} className="verify-icon" />
                <div>
                  <h3>Resolution Verification</h3>
                  <p>
                    {report.resolutionVerification?.citizenStatus === 'confirmed'
                      ? 'Citizen confirmed that this civic issue has been resolved.'
                      : report.resolutionVerification?.citizenStatus === 'reopened'
                      ? 'Citizen reopened this complaint for further municipal inspection.'
                      : 'Authorities marked this issue as resolved. Please verify whether the work is completed.'}
                  </p>
                </div>
              </div>

              {report.resolutionVerification?.afterImageUrl && (
                <div className="track-before-after-grid">
                  <div className="before-after-box">
                    <span className="before-after-label">Before (Reported Photo)</span>
                    <img src={report.image?.url} alt="Before repair" className="before-after-img" />
                  </div>
                  <div className="before-after-box">
                    <span className="before-after-label before-after-label--after">After (Repair Proof)</span>
                    <img src={report.resolutionVerification.afterImageUrl} alt="After repair" className="before-after-img" />
                  </div>
                </div>
              )}

              {verifyMessage && (
                <div className="track-verify-feedback">{verifyMessage}</div>
              )}

              {report.status === 'resolved' && report.resolutionVerification?.citizenStatus !== 'confirmed' && (
                <div className="track-verify-actions">
                  <input
                    type="text"
                    className="track-verify-input"
                    placeholder="Optional feedback (e.g., Road patched properly / Still overflowing)"
                    value={verifyComment}
                    onChange={(e) => setVerifyComment(e.target.value)}
                    maxLength={500}
                  />
                  <div className="track-verify-buttons">
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      loading={verifying}
                      onClick={() => handleCitizenVerify('confirmed')}
                    >
                      <CheckCircle2 size={16} />
                      <span>Confirm Issue Fixed</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      loading={verifying}
                      onClick={() => handleCitizenVerify('reopened')}
                    >
                      <AlertCircle size={16} />
                      <span>Reopen (Not Fixed)</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
