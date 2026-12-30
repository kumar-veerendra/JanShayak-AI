import React, { useState, useEffect } from 'react';
import {
  Mail,
  MessageCircle,
  Printer,
  Copy,
  Check,
  ExternalLink,
  Building2,
  Send,
  FileCheck,
  MapPin,
  Calendar,
  AlertTriangle
} from 'lucide-react';
import Modal from '../../../../components/common/Modal/Modal';
import Button from '../../../../components/common/Button/Button';
import { useLanguage } from '../../../../context/LanguageContext';
import { fetchDepartments } from '../../../../features/reports/services/department.service';
import './GrievanceDispatchModal.css';

const MUNICIPAL_PRESETS = [
  {
    id: 'kmc_control',
    name: 'KMC Central Control Room',
    email: 'controlroom@kmcgov.in',
    phone: '+913322861000',
    dept: 'Kolkata Municipal Corporation'
  },
  {
    id: 'kmc_roads',
    name: 'KMC Roads & Asphalt Department',
    email: 'roads.kmc@kmcgov.in',
    phone: '+913322861200',
    dept: 'KMC Roads & Civil Wing'
  },
  {
    id: 'kmc_swm',
    name: 'KMC Solid Waste Management (Garbage)',
    email: 'swm@kmcgov.in',
    phone: '+913322861300',
    dept: 'KMC Solid Waste Dept'
  },
  {
    id: 'kmc_drainage',
    name: 'KMC Drainage & Water Supply',
    email: 'drainage@kmcgov.in',
    phone: '+913322861400',
    dept: 'KMC Water & Sewerage'
  },
  {
    id: 'cesc_hazard',
    name: 'CESC Electricity Hazard Emergency',
    email: 'emergency@cesc.co.in',
    phone: '1912',
    dept: 'CESC Limited'
  },
  {
    id: 'kmc_lighting',
    name: 'Street Lighting & Electrical Wing',
    email: 'lighting@kmcgov.in',
    phone: '+913322861500',
    dept: 'Street Lighting & Electrical Wing'
  },
  {
    id: 'bidhannagar_civic',
    name: 'Bidhannagar Municipal Corporation',
    email: 'commissioner@bmcwbgov.in',
    phone: '+913323346000',
    dept: 'Bidhannagar Municipal Corporation'
  },
  {
    id: 'pwd_wb',
    name: 'PWD West Bengal Roads Division',
    email: 'se.kolkata@pwdwb.in',
    phone: '+913322145555',
    dept: 'Public Works Department (WB)'
  },
  {
    id: 'custom',
    name: 'Custom Officer / Ward Office',
    email: '',
    phone: '',
    dept: 'Local Ward Office'
  }
];

export default function GrievanceDispatchModal({
  isOpen,
  onClose,
  report,
  onMarkForwarded
}) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('email'); // 'email', 'whatsapp', 'print', 'copy'
  const [presets, setPresets] = useState(MUNICIPAL_PRESETS);
  const [selectedPresetId, setSelectedPresetId] = useState('kmc_control');
  const [customEmail, setCustomEmail] = useState('');
  const [customPhone, setCustomPhone] = useState('');
  const [customDeptName, setCustomDeptName] = useState('');
  const [copied, setCopied] = useState(false);
  const [savingForward, setSavingForward] = useState(false);

  // Load live MongoDB departments when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetchDepartments()
      .then((res) => {
        if (!active || !res?.success || !Array.isArray(res.data) || res.data.length === 0) return;
        const dbList = res.data.map((d) => ({
          id: d.code,
          name: d.name,
          email: d.email,
          ccEmails: Array.isArray(d.contacts) ? d.contacts.slice(1).map((c) => c.email).filter(Boolean) : [],
          phone: d.phone || '',
          dept: d.authority || d.name
        }));
        dbList.push({
          id: 'custom',
          name: 'Custom Officer / Ward Office',
          email: '',
          ccEmails: [],
          phone: '',
          dept: 'Local Ward Office'
        });
        setPresets(dbList);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Sync preset automatically with the report's Gap 4 assigned department
  useEffect(() => {
    if (!report?.department?.id) {
      setSelectedPresetId(presets[0]?.id || 'civic_control');
      return;
    }
    const directMatch = presets.find((p) => p.id === report.department.id);
    if (directMatch) {
      setSelectedPresetId(directMatch.id);
      return;
    }
    const deptMap = {
      roads_dept: 'kmc_roads',
      swm_dept: 'kmc_swm',
      drainage_dept: 'kmc_drainage',
      electric_emergency: 'cesc_hazard',
      lighting_dept: 'kmc_lighting',
      bidhannagar_civic: 'bidhannagar_civic',
      civic_control: 'kmc_control'
    };
    const mapped = deptMap[report.department.id];
    const mappedMatch = presets.find((p) => p.id === mapped);
    setSelectedPresetId(mappedMatch ? mappedMatch.id : presets[0]?.id || 'custom');
  }, [report, presets]);

  if (!report) return null;

  const currentPreset = presets.find((p) => p.id === selectedPresetId);
  const targetEmail =
    selectedPresetId === 'custom' ? customEmail : currentPreset?.email || report.department?.email || '';
  const targetPhone =
    selectedPresetId === 'custom' ? customPhone : currentPreset?.phone || report.department?.phone || '';
  const targetDept =
    selectedPresetId === 'custom'
      ? customDeptName || 'Municipal Authority'
      : currentPreset?.dept || report.department?.name || 'Municipal Department';

  const categoryName = t(`cat_${report.category}`, report.category);
  const locationAddress =
    report.location?.address?.formattedAddress ||
    `${report.location?.latitude?.toFixed(5)}, ${report.location?.longitude?.toFixed(5)}`;
  const mapLink = `https://www.openstreetmap.org/?mlat=${report.location?.latitude}&mlon=${report.location?.longitude}#map=18/${report.location?.latitude}/${report.location?.longitude}`;
  const isAnon = Boolean(report.reporter?.isAnonymous);
  const citizenEmail = !isAnon && report.reporter?.email ? report.reporter.email : null;
  const citizenName = !isAnon && report.reporter?.name ? report.reporter.name : 'Anonymous Citizen';
  const citizenPhone = !isAnon && report.reporter?.phone ? report.reporter.phone : 'Not provided';
  const targetCcList = Array.from(
    new Set([
      ...(selectedPresetId === 'custom' ? [] : currentPreset?.ccEmails || report.department?.ccEmails || []),
      ...(citizenEmail ? [citizenEmail] : [])
    ].filter((e) => e && e !== targetEmail))
  );

  // Email subject & body formatting
  const emailSubject = `[JanSahayak Grievance #${report.trackingId}] Urgent: ${categoryName} at ${locationAddress.slice(0, 50)}`;

  const letterBodyText = `TO: ${targetDept}
ATTENTION: Grievance Redressal Officer / Ward Engineer

SUBJECT: Civic Grievance Escalation #${report.trackingId} - ${categoryName}

Respected Sir/Madam,

This is an official civic grievance escalation registered on the JanSahayak AI civic platform for your administrative jurisdiction. The Platform Operations Desk has verified the photo evidence and location GPS tag. Please review the details below for prompt field inspection and resolution:

--------------------------------------------------
GRIEVANCE DETAILS:
- Tracking ID: ${report.trackingId}
- Issue Category: ${categoryName}
- Date & Time Reported: ${new Date(report.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
- Citizen Remarks: ${report.description || 'No additional citizen remarks provided.'}

EXACT LOCATION & GPS TAG:
- Address: ${locationAddress}
- Coordinates: ${report.location?.latitude}, ${report.location?.longitude}
- Interactive Map View: ${mapLink}

VERIFIED PHOTO EVIDENCE:
- Evidence Image: ${report.image?.url}

CITIZEN CONTACT & DISCLOSURE:
- Reporting Mode: ${isAnon ? 'Anonymous Citizen (Identity Protected by JanSahayak)' : 'Verified Citizen (Public Mode)'}
- Citizen Name: ${citizenName}
- Citizen Email: ${citizenEmail ? `${citizenEmail} (CC'd on this notice)` : 'Protected / Not Disclosed'}
- Contact Phone: ${citizenPhone}

LIVE STATUS TRACKING:
- Portal Link: ${trackingUrl}
--------------------------------------------------

Kindly dispatch the relevant field inspection team to resolve this issue and acknowledge receipt.

Sincerely,
Platform Operations Desk | JanSahayak AI
Email: support@janshayak.org.in | Web: ${window.location.origin}`;

  const handleCopyText = () => {
    navigator.clipboard.writeText(letterBodyText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleOpenMailto = () => {
    let mailtoUrl = `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(
      emailSubject
    )}`;
    if (targetCcList.length > 0) {
      mailtoUrl += `&cc=${encodeURIComponent(targetCcList.join(','))}`;
    }
    mailtoUrl += `&body=${encodeURIComponent(letterBodyText)}`;
    window.location.href = mailtoUrl;
  };

  const handleOpenWhatsApp = () => {
    const waText = `🚨 *[JanSahayak Civic Escalation]*\n*Tracking ID:* ${report.trackingId}\n*Category:* ${categoryName}\n*Location:* ${locationAddress}\n*Citizen Mode:* ${isAnon ? 'Anonymous Citizen' : `Verified (${citizenName})`}\n*Map:* ${mapLink}\n*Photo:* ${report.image?.url}\n*Description:* ${report.description || 'N/A'}\n\nPlease take immediate municipal action.`;
    const cleanPhone = targetPhone.replace(/[^0-9]/g, '');
    const waUrl = cleanPhone
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(waText)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(waText)}`;
    window.open(waUrl, '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleMarkAsForwarded = async () => {
    if (!onMarkForwarded) return;
    setSavingForward(true);
    try {
      await onMarkForwarded(report.trackingId, {
        status: 'forwarded',
        forwardedTo: targetDept,
        officialRemarks: `Officially escalated by JanSahayak team to ${targetDept} (${targetEmail || targetPhone || 'Direct Dispatch'}) on ${new Date().toLocaleDateString('en-IN')}.`
      });
      onClose();
    } catch (err) {
      alert(`Failed to mark forwarded: ${err.message}`);
    } finally {
      setSavingForward(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('dispatchTitle')}
      maxWidth="780px"
    >
      <div className="dispatch-modal-content">
        <p className="dispatch-modal-subtitle">{t('dispatchSubtitle')}</p>

        {/* Tab Navigation */}
        <div className="dispatch-tabs-nav">
          <button
            type="button"
            className={`dispatch-tab-btn ${activeTab === 'email' ? 'dispatch-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('email')}
          >
            <Mail size={16} />
            <span>{t('tabEmail')}</span>
          </button>
          <button
            type="button"
            className={`dispatch-tab-btn ${activeTab === 'whatsapp' ? 'dispatch-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('whatsapp')}
          >
            <MessageCircle size={16} />
            <span>{t('tabWhatsapp')}</span>
          </button>
          <button
            type="button"
            className={`dispatch-tab-btn ${activeTab === 'print' ? 'dispatch-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('print')}
          >
            <Printer size={16} />
            <span>{t('tabPrint')}</span>
          </button>
          <button
            type="button"
            className={`dispatch-tab-btn ${activeTab === 'copy' ? 'dispatch-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('copy')}
          >
            <Copy size={16} />
            <span>{t('tabCopy')}</span>
          </button>
        </div>

        {/* Department Preset Selector */}
        <div className="dispatch-dept-section">
          <label className="dispatch-form-label">
            <Building2 size={15} />
            <span>{t('deptPreset')}</span>
          </label>
          <select
            value={selectedPresetId}
            onChange={(e) => setSelectedPresetId(e.target.value)}
            className="dispatch-select-input"
          >
            {presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name} {preset.email ? `(${preset.email})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Custom Department / Email Fields */}
        {selectedPresetId === 'custom' && (
          <div className="dispatch-custom-grid">
            <div className="dispatch-field">
              <label className="dispatch-form-label">Department / Office Name</label>
              <input
                type="text"
                placeholder="e.g. Ward 84 Office, South 24 Parganas"
                value={customDeptName}
                onChange={(e) => setCustomDeptName(e.target.value)}
                className="dispatch-text-input"
              />
            </div>
            <div className="dispatch-field">
              <label className="dispatch-form-label">Officer Email</label>
              <input
                type="email"
                placeholder="e.g. officer@kmcgov.in"
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
                className="dispatch-text-input"
              />
            </div>
            <div className="dispatch-field">
              <label className="dispatch-form-label">Officer WhatsApp / Phone</label>
              <input
                type="tel"
                placeholder="e.g. +91 9830000000"
                value={customPhone}
                onChange={(e) => setCustomPhone(e.target.value)}
                className="dispatch-text-input"
              />
            </div>
          </div>
        )}

        {/* TAB 1: EMAIL DISPATCH */}
        {activeTab === 'email' && (
          <div className="dispatch-tab-pane">
            <div className="dispatch-preview-box">
              <div className="dispatch-preview-header">
                <div><strong>To:</strong> <code>{targetEmail || '(Enter officer email above)'}</code></div>
                <div style={{ marginTop: '0.35rem' }}>
                  <strong>CC:</strong>{' '}
                  {citizenEmail ? (
                    <code style={{ color: '#2563EB', background: '#EFF6FF', padding: '2px 6px', borderRadius: '4px' }}>
                      {citizenEmail} (Verified Citizen)
                    </code>
                  ) : (
                    <span style={{ color: '#64748B', fontSize: '0.85rem' }}>
                      (None — Citizen Identity Protected)
                    </span>
                  )}
                </div>
              </div>
              <div className="dispatch-preview-subject">
                <strong>Subject:</strong> {emailSubject}
              </div>
              <pre className="dispatch-preview-text">{letterBodyText}</pre>
            </div>

            <div className="dispatch-action-row">
              <Button
                variant="primary"
                size="md"
                onClick={handleOpenMailto}
                disabled={!targetEmail}
              >
                <Send size={16} />
                <span>{t('openEmailClient')}</span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={handleCopyText}
              >
                {copied ? <Check size={16} color="#16A34A" /> : <Copy size={16} />}
                <span>{copied ? t('copied') : t('copyEmailBody')}</span>
              </Button>
            </div>
          </div>
        )}

        {/* TAB 2: WHATSAPP DISPATCH */}
        {activeTab === 'whatsapp' && (
          <div className="dispatch-tab-pane">
            <div className="whatsapp-info-card">
              <MessageCircle size={32} className="whatsapp-icon" />
              <div>
                <h4>{t('tabWhatsapp')}</h4>
                <p>{t('whatsappPrompt')}</p>
                {targetPhone && <div className="whatsapp-target-num">Target: {targetPhone}</div>}
              </div>
            </div>

            <div className="dispatch-action-row">
              <Button
                variant="primary"
                size="md"
                onClick={handleOpenWhatsApp}
                style={{ backgroundColor: '#25D366', borderColor: '#25D366' }}
              >
                <ExternalLink size={16} />
                <span>{t('openWhatsapp')}</span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={handleCopyText}
              >
                {copied ? <Check size={16} color="#16A34A" /> : <Copy size={16} />}
                <span>{copied ? t('copied') : t('copy')}</span>
              </Button>
            </div>
          </div>
        )}

        {/* TAB 3: PRINTABLE GRIEVANCE DOCKET */}
        {activeTab === 'print' && (
          <div className="dispatch-tab-pane">
            <div className="printable-docket-wrapper" id="printable-grievance-docket">
              <div className="docket-header">
                <div className="docket-logo-badge">जनसहायক | JanSahayak AI</div>
                <div className="docket-type">OFFICIAL CIVIC GRIEVANCE DOCKET</div>
              </div>
              <div className="docket-tracking-banner">
                <span>TRACKING ID: <strong>{report.trackingId}</strong></span>
                <span>DATE: {new Date(report.createdAt).toLocaleDateString('en-IN')}</span>
              </div>
              <div className="docket-body">
                <div className="docket-row"><strong>To Authority:</strong> {targetDept}</div>
                <div className="docket-row"><strong>Category:</strong> {categoryName}</div>
                <div className="docket-row"><strong>Location:</strong> {locationAddress}</div>
                <div className="docket-row"><strong>Coordinates:</strong> {report.location?.latitude}, {report.location?.longitude}</div>
                <div className="docket-row"><strong>Citizen Description:</strong> {report.description || 'None'}</div>
                {report.image?.url && (
                  <div className="docket-img-container">
                    <img src={report.image.url} alt="Evidence" className="docket-img" />
                    <span className="docket-img-caption">Photo Evidence (JanSahayak Timestamped)</span>
                  </div>
                )}
                <div className="docket-signatures">
                  <div className="docket-sig-box">
                    <span>Forwarded by:</span>
                    <strong>JanSahayak Operations</strong>
                  </div>
                  <div className="docket-sig-box">
                    <span>Acknowledged by Dept Officer:</span>
                    <div className="sig-line" />
                  </div>
                </div>
              </div>
            </div>

            <div className="dispatch-action-row">
              <Button variant="primary" size="md" onClick={handlePrint}>
                <Printer size={16} />
                <span>{t('printDocket')}</span>
              </Button>
            </div>
          </div>
        )}

        {/* TAB 4: COPY TEXT */}
        {activeTab === 'copy' && (
          <div className="dispatch-tab-pane">
            <textarea
              className="dispatch-copy-textarea"
              value={letterBodyText}
              readOnly
              rows={12}
            />
            <div className="dispatch-action-row">
              <Button variant="primary" size="md" onClick={handleCopyText}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? t('copied') : t('copy')}</span>
              </Button>
            </div>
          </div>
        )}

        {/* Forwarding Status Auto-Save Footer */}
        <div className="dispatch-footer-escalate">
          <div className="dispatch-footer-info">
            <FileCheck size={18} className="text-primary" />
            <div>
              <strong>Mark as Forwarded</strong>
              <p>Will update status to "Forwarded to Dept" with {targetDept} in citizen timeline.</p>
            </div>
          </div>
          <Button
            variant="primary"
            size="md"
            loading={savingForward}
            onClick={handleMarkAsForwarded}
          >
            <Check size={16} />
            <span>{t('markAsForwardedBtn')}</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
