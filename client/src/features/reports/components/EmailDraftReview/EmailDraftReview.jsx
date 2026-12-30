import React, { useState, useEffect } from 'react';
import {
  Check,
  Copy,
  Mail,
  Download,
  Edit3,
  ArrowLeft,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Send,
  AlertTriangle,
  Building2,
  Image as ImageIcon,
  Share2
} from 'lucide-react';
import Button from '../../../../components/common/Button/Button';
import {
  DEPARTMENT_PRESETS,
  buildMailtoUrl,
  buildGmailComposeUrl
} from '../../utils/emailTemplate';
import { fetchDepartments } from '../../services/department.service';
import {
  convertFileToPngBlob,
  copyImageBlobToClipboard,
  canNativeShareWithFile
} from '../../utils/imageClipboard';
import { useLanguage } from '../../../../context/LanguageContext';
import './EmailDraftReview.css';

export default function EmailDraftReview({
  draftData,
  photoPreview,
  photoFile,
  onEditReport,
  onReset,
  onSubmitReport
}) {
  const { t } = useLanguage();

  const [departmentOptions, setDepartmentOptions] = useState(DEPARTMENT_PRESETS);
  const [selectedPresetId, setSelectedPresetId] = useState(draftData?.presetId || 'civic_control');
  const [toEmail, setToEmail] = useState(draftData?.toEmail || 'controlroom@kmcgov.in');
  const [ccEmails, setCcEmails] = useState(
    Array.isArray(draftData?.ccEmails) ? draftData.ccEmails.join(', ') : ''
  );
  const [subject, setSubject] = useState(draftData?.subject || '');
  const [body, setBody] = useState(draftData?.body || '');

  // Load live MongoDB Department directory for recipient dropdown
  useEffect(() => {
    let active = true;
    fetchDepartments()
      .then((res) => {
        if (!active || !res?.success || !Array.isArray(res.data) || res.data.length === 0) return;
        const mapped = res.data.map((d) => {
          const sorted = Array.isArray(d.contacts)
            ? [...d.contacts].sort((a, b) => (a.priority || 1) - (b.priority || 1))
            : [];
          const primary = sorted[0]?.email || d.email;
          const rest = sorted.slice(1).map((c) => c.email).filter((e) => e && e !== primary);
          return {
            id: d.code,
            name: d.name,
            email: primary,
            ccEmails: rest
          };
        });
        mapped.push({ id: 'custom', name: 'Custom Officer / Ward Email', email: '', ccEmails: [] });
        setDepartmentOptions(mapped);
      })
      .catch(() => {
        // Keep static fallback options if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const [copiedFull, setCopiedFull] = useState(false);
  const [copiedTo, setCopiedTo] = useState(false);
  const [copiedSubject, setCopiedSubject] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);
  const [copiedPhoto, setCopiedPhoto] = useState(false);
  const [gmailHintVisible, setGmailHintVisible] = useState(false);

  const [preparedPngBlob, setPreparedPngBlob] = useState(null);
  const [canShareFile, setCanShareFile] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Prepare PNG blob for instant 1-click clipboard image paste (Ctrl+V into Gmail)
  useEffect(() => {
    let active = true;
    setCanShareFile(canNativeShareWithFile(photoFile));
    if (photoFile) {
      convertFileToPngBlob(photoFile).then((blob) => {
        if (active) setPreparedPngBlob(blob);
      });
    } else {
      setPreparedPngBlob(null);
    }
    return () => {
      active = false;
    };
  }, [photoFile]);

  const ccLine = ccEmails.trim() ? `CC: ${ccEmails.trim()}\n` : '';
  const fullEmail = `To: ${toEmail}\n${ccLine}Subject: ${subject}\n\n${body}`;

  const handlePresetChange = (e) => {
    const nextId = e.target.value;
    setSelectedPresetId(nextId);
    if (nextId !== 'custom') {
      const preset = departmentOptions.find((p) => p.id === nextId);
      if (preset?.email) {
        setToEmail(preset.email);
        setCcEmails(Array.isArray(preset.ccEmails) ? preset.ccEmails.join(', ') : '');
      }
    }
  };

  const handleToInputChange = (e) => {
    const val = e.target.value;
    setToEmail(val);
    const matchingPreset = departmentOptions.find(
      (p) => p.email && p.email.toLowerCase() === val.trim().toLowerCase()
    );
    setSelectedPresetId(matchingPreset ? matchingPreset.id : 'custom');
  };

  const handleCopyFull = async () => {
    try {
      await navigator.clipboard.writeText(fullEmail);
      setCopiedFull(true);
      setTimeout(() => setCopiedFull(false), 2500);
    } catch {}
  };

  const handleCopyTo = async () => {
    try {
      await navigator.clipboard.writeText(toEmail);
      setCopiedTo(true);
      setTimeout(() => setCopiedTo(false), 2000);
    } catch {}
  };

  const handleCopySubject = async () => {
    try {
      await navigator.clipboard.writeText(subject);
      setCopiedSubject(true);
      setTimeout(() => setCopiedSubject(false), 2000);
    } catch {}
  };

  const handleCopyBody = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopiedBody(true);
      setTimeout(() => setCopiedBody(false), 2000);
    } catch {}
  };

  const handleCopyPhoto = async () => {
    const blob = preparedPngBlob || (await convertFileToPngBlob(photoFile));
    const ok = await copyImageBlobToClipboard(blob);
    if (ok) {
      setCopiedPhoto(true);
      setTimeout(() => setCopiedPhoto(false), 3000);
    }
  };

  const handleOpenEmail = () => {
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

    if (isMobile) {
      window.location.href = buildMailtoUrl({
        to: toEmail,
        cc: ccEmails,
        subject,
        body
      });
    } else {
      const gmailUrl = buildGmailComposeUrl({
        to: toEmail,
        cc: ccEmails,
        subject,
        body
      });
      // Open Gmail synchronously inside user gesture so popup blockers don't block it
      window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    }

    // Also copy photo to clipboard so user can press Ctrl+V directly inside the email
    if (preparedPngBlob) {
      copyImageBlobToClipboard(preparedPngBlob).then((ok) => {
        if (ok) {
          setCopiedPhoto(true);
          setGmailHintVisible(true);
          setTimeout(() => setCopiedPhoto(false), 4000);
        }
      });
    }
  };

  const handleNativeShare = async () => {
    if (!photoFile || !navigator.share) return;
    try {
      await navigator.share({
        title: subject,
        text: `To: ${toEmail}\nSubject: ${subject}\n\n${body}`,
        files: [photoFile]
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleDownloadPhoto = () => {
    if (!photoFile) return;
    const url = URL.createObjectURL(photoFile);
    const a = document.createElement('a');
    a.href = url;
    a.download = photoFile.name || 'civic_issue_photo.jpg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFinalSubmit = async () => {
    if (!onSubmitReport) return;
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await onSubmitReport({ toEmail, subject, body });
    } catch (err) {
      setSubmitError(
        err?.message || 'Unable to submit report to server. You can still send the complaint using Gmail or Copy Email above.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="email-draft-card">
      {/* Header Banner */}
      <div className="email-draft-header">
        <div className="email-draft-header__badge">
          <Sparkles size={14} />
          <span>Ready to Send • Pre-filled Recipient, Subject & Body</span>
        </div>
        <h2 className="email-draft-title">{t('emailDraftTitle')}</h2>
        <p className="email-draft-subtitle">
          {t('emailDraftSubtitle')}
        </p>
      </div>

      {/* Primary Action Buttons */}
      <div className="email-draft-actions-bar">
        <button
          type="button"
          className="draft-action-btn draft-action-btn--primary"
          onClick={handleOpenEmail}
          title="Opens your email with To, Subject & Body pre-filled and copies the photo to clipboard"
        >
          <Mail size={18} />
          <span>{t('openInEmailApp')}</span>
          <ExternalLink size={14} className="external-icon" />
        </button>

        {canShareFile && (
          <button
            type="button"
            className="draft-action-btn draft-action-btn--secondary"
            onClick={handleNativeShare}
            title="Share complaint with the photo file attached directly"
          >
            <Share2 size={18} />
            <span>{t('shareWithPhotoBtn')}</span>
          </button>
        )}

        <button
          type="button"
          className={`draft-action-btn draft-action-btn--secondary ${copiedFull ? 'draft-action-btn--copied' : ''}`}
          onClick={handleCopyFull}
        >
          {copiedFull ? <Check size={18} /> : <Copy size={18} />}
          <span>{copiedFull ? t('copiedEmail') : t('copyFullEmail')}</span>
        </button>

        {photoFile && (
          <>
            <button
              type="button"
              className={`draft-action-btn draft-action-btn--outline ${copiedPhoto ? 'draft-action-btn--copied' : ''}`}
              onClick={handleCopyPhoto}
              disabled={!preparedPngBlob}
              title="Copy image so you can press Ctrl+V directly inside Gmail or Mail"
            >
              {copiedPhoto ? <Check size={17} /> : <ImageIcon size={17} />}
              <span>{copiedPhoto ? t('copiedPhotoBtn') : t('copyPhotoBtn')}</span>
            </button>

            <button
              type="button"
              className="draft-action-btn draft-action-btn--outline"
              onClick={handleDownloadPhoto}
              title="Download image to attach in your email"
            >
              <Download size={17} />
              <span>{t('downloadPhotoProof')}</span>
            </button>
          </>
        )}
      </div>

      {gmailHintVisible && photoFile && (
        <div className="email-paste-banner">
          <ImageIcon size={18} className="paste-icon" />
          <div>
            <strong>Photo copied to clipboard!</strong> Click inside the Gmail message body and press{' '}
            <kbd>Ctrl</kbd> + <kbd>V</kbd> (or <kbd>Cmd</kbd> + <kbd>V</kbd> on Mac) to attach{' '}
            <strong>{photoFile.name}</strong> directly.
          </div>
        </div>
      )}

      {/* Editable Email Preview Box */}
      <div className="email-preview-box">
        {/* Recipient TO Row */}
        <div className="email-preview-field">
          <div className="email-preview-field__label-row">
            <label htmlFor="email-dept-select">
              <strong>TO (MUNICIPAL AUTHORITY EMAIL)</strong>
            </label>
            <button
              type="button"
              className="copy-field-btn"
              onClick={handleCopyTo}
              title="Copy recipient email"
            >
              {copiedTo ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedTo ? t('copied') : 'Copy Email'}</span>
            </button>
          </div>

          <div className="email-to-grid">
            <div className="email-dept-select-wrap">
              <Building2 size={15} className="email-dept-icon" />
              <select
                id="email-dept-select"
                className="email-dept-select"
                value={selectedPresetId}
                onChange={handlePresetChange}
              >
                {departmentOptions.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name} {dept.email ? `(${dept.email})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <input
              id="email-to-input"
              type="email"
              className="email-to-input"
              placeholder="officer@municipality.gov.in"
              value={toEmail}
              onChange={handleToInputChange}
            />
          </div>
          {draftData?.departmentReason && (
            <span className="email-dept-match-note">
              {draftData.departmentReason}
            </span>
          )}
        </div>

        {/* Optional Priority Escalation CC Row */}
        <div className="email-preview-field">
          <div className="email-preview-field__label-row">
            <label htmlFor="email-cc-input">
              <strong>CC (ESCALATION / HIGHER OFFICERS — OPTIONAL)</strong>
            </label>
          </div>
          <input
            id="email-cc-input"
            type="text"
            className="email-subject-input"
            placeholder="escalation1@municipality.gov.in, commissioner@..."
            value={ccEmails}
            onChange={(e) => setCcEmails(e.target.value)}
          />
        </div>

        {/* Subject Row */}
        <div className="email-preview-field">
          <div className="email-preview-field__label-row">
            <label htmlFor="email-subject-input">
              <strong>SUBJECT</strong>
            </label>
            <button
              type="button"
              className="copy-field-btn"
              onClick={handleCopySubject}
              title="Copy subject only"
            >
              {copiedSubject ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedSubject ? t('copied') : 'Copy Subject'}</span>
            </button>
          </div>
          <input
            id="email-subject-input"
            type="text"
            className="email-subject-input"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </div>

        {/* Body Area */}
        <div className="email-preview-field">
          <div className="email-preview-field__label-row">
            <label htmlFor="email-body-input">
              <strong>EMAIL BODY</strong>
            </label>
            <button
              type="button"
              className="copy-field-btn"
              onClick={handleCopyBody}
              title="Copy body only"
            >
              {copiedBody ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedBody ? t('copied') : 'Copy Body'}</span>
            </button>
          </div>
          <textarea
            id="email-body-input"
            className="email-body-textarea"
            rows={14}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </div>

        {/* Photo Thumbnail Reference */}
        {photoPreview && (
          <div className="email-photo-reference">
            <img src={photoPreview} alt="Evidence thumbnail" className="email-photo-thumb" />
            <div className="email-photo-info">
              <strong>Attached Photo Evidence:</strong>
              <span>{photoFile?.name || 'Captured Photo'} ({Math.round((photoFile?.size || 0) / 1024)} KB)</span>
              {draftData?.photoUrl ? (
                <div className="email-cloud-url-row">
                  <span className="email-cloud-badge">Cloudinary URL included in email</span>
                  <a
                    href={draftData.photoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="email-cloud-link"
                  >
                    {draftData.photoUrl}
                    <ExternalLink size={12} />
                  </a>
                </div>
              ) : (
                <p>
                  Browsers do not allow email links to attach local files automatically. Click{' '}
                  <strong>{t('openInEmailApp')}</strong> (it copies the photo automatically) and press <kbd>Ctrl+V</kbd> inside your email, or click{' '}
                  <strong>{t('downloadPhotoProof')}</strong> to attach manually.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {submitError && (
        <div className="email-draft-error-banner">
          <AlertTriangle size={18} />
          <span>{submitError}</span>
        </div>
      )}

      {/* Info Callout */}
      <div className="email-draft-info-callout">
        <ShieldCheck size={20} className="info-icon" />
        <div>
          <strong>Send Directly or Submit for Live Tracking:</strong>
          <p>
            Click <strong>{t('openInEmailApp')}</strong> to compose with To, Subject, Body pre-filled and photo copied to clipboard for 1-step <kbd>Ctrl+V</kbd> paste — or click <strong>{t('submitReportBtn')}</strong> below to upload the photo and get a live Tracking ID.
          </p>
        </div>
      </div>

      {/* Footer Navigation & Submit */}
      <div className="email-draft-footer">
        <div className="email-draft-footer__secondary">
          {onEditReport && (
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={onEditReport}
              disabled={isSubmitting}
            >
              <ArrowLeft size={16} />
              <span>{t('editReportDetails')}</span>
            </Button>
          )}
          {onReset && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onReset}
              disabled={isSubmitting}
            >
              <Edit3 size={16} />
              <span>{t('draftAnotherComplaint')}</span>
            </Button>
          )}
        </div>

        {onSubmitReport && (
          <Button
            type="button"
            variant="primary"
            size="lg"
            loading={isSubmitting}
            onClick={handleFinalSubmit}
            className="email-draft-submit-btn"
          >
            <Send size={17} />
            <span>{isSubmitting ? t('submitting') : t('submitReportBtn')}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
