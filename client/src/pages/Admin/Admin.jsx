import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText,
  Clock,
  Send,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Search,
  Filter,
  RefreshCw,
  ExternalLink,
  MapPin,
  User,
  Phone,
  ZoomIn,
  Boxes,
  Lock,
  ShieldAlert,
  Building2,
  Edit3,
  Check,
  Hash,
  CheckCircle,
  Info,
  Cpu
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  fetchReports,
  fetchReportStats,
  updateReportStatus,
  reviewAiPrediction
} from '../../features/reports/services/report.service';
import { ISSUE_CATEGORIES } from '../../constants/issueCategories';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/common/Loader/Loader';
import Modal from '../../components/common/Modal/Modal';
import Button from '../../components/common/Button/Button';
import AdminLoginModal from '../../components/common/AdminLoginModal/AdminLoginModal';
import AdminSidebar from './components/AdminSidebar/AdminSidebar';
import AdminCharts from './components/AdminCharts/AdminCharts';
import GrievanceDispatchModal from './components/GrievanceDispatchModal/GrievanceDispatchModal';
import EscalationModal from './components/EscalationModal/EscalationModal';
import DepartmentManager from './components/DepartmentManager/DepartmentManager';
import { fetchDepartments } from '../../features/reports/services/department.service';
import './Admin.css';

export default function Admin({ onGoHome }) {
  const { t } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const isAdminUser = Boolean(isAuthenticated && user?.role === 'admin');
  const navigate = useNavigate();
  const handleGoHome = onGoHome || (() => navigate('/'));

  const [activeTab, setActiveTab] = useState('dashboard');
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState(null);
  const [dbDepartments, setDbDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Login modal trigger if access is denied
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('priority');

  // Status updating state per trackingId
  const [updatingId, setUpdatingId] = useState(null);

  // Modals
  const [zoomedImage, setZoomedImage] = useState(null);
  const [dispatchReport, setDispatchReport] = useState(null);
  const [escalationReport, setEscalationReport] = useState(null);

  const loadData = useCallback(async (isSilent = false) => {
    if (!isAdminUser) {
      setLoading(false);
      return;
    }

    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const [statsRes, reportsRes] = await Promise.all([
        fetchReportStats(),
        fetchReports({
          search: searchTerm || undefined,
          category: categoryFilter !== 'all' ? categoryFilter : undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          department: departmentFilter !== 'all' ? departmentFilter : undefined,
          severity: severityFilter !== 'all' ? severityFilter : undefined,
          sort: sortBy,
          limit: 100
        })
      ]);

      if (statsRes.success) {
        setStats(statsRes.data);
      }
      if (reportsRes.success) {
        setReports(reportsRes.data.reports || []);
      }
    } catch (err) {
      setError(err.message || 'Failed to load reports');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAdminUser, searchTerm, categoryFilter, statusFilter, departmentFilter, severityFilter, sortBy]);

  const loadDepartmentOptions = useCallback(() => {
    fetchDepartments(true)
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setDbDepartments(res.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadData();
    if (isAdminUser) {
      loadDepartmentOptions();
    }
  }, [loadData, isAdminUser, loadDepartmentOptions]);

  const handleStatusChange = async (trackingId, newStatus) => {
    setUpdatingId(trackingId);
    try {
      const res = await updateReportStatus(trackingId, newStatus);
      if (res.success && res.data) {
        setReports((prev) =>
          prev.map((r) => (r.trackingId === trackingId ? res.data : r))
        );
        const statsRes = await fetchReportStats();
        if (statsRes.success) setStats(statsRes.data);
      }
    } catch (err) {
      alert(`Failed to update status: ${err.message}`);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveEscalation = async (trackingId, payload) => {
    const res = await updateReportStatus(trackingId, payload);
    if (res.success && res.data) {
      setReports((prev) =>
        prev.map((r) => (r.trackingId === trackingId ? res.data : r))
      );
      const statsRes = await fetchReportStats();
      if (statsRes.success) setStats(statsRes.data);
    }
  };

  const handleAiReview = async (trackingId, decision, finalCategory = null) => {
    try {
      const res = await reviewAiPrediction(trackingId, {
        decision,
        finalCategory: finalCategory || undefined,
        overrideReason: decision === 'overridden' ? `Admin corrected category to ${finalCategory}` : ''
      });
      if (res.success && res.data) {
        setReports((prev) =>
          prev.map((r) => (r.trackingId === trackingId ? res.data : r))
        );
      }
    } catch (err) {
      alert(`Failed to save AI review: ${err.message}`);
    }
  };

  const formatCategoryLabel = (id) => t(`cat_${id}`, id);

  // Tab-filtered report list
  const displayedReports = useMemo(() => {
    if (activeTab === 'pending') {
      return reports.filter((r) => r.status === 'submitted');
    }
    if (activeTab === 'forwarded') {
      return reports.filter((r) => r.status === 'forwarded');
    }
    return reports;
  }, [reports, activeTab]);

  // Unauthenticated or Non-Admin RBAC screen (Gap 9)
  if (!isAdminUser) {
    return (
      <div className="admin-access-denied-container">
        <div className="admin-access-denied-card">
          <div className="admin-access-icon-wrap">
            <ShieldAlert size={42} />
          </div>
          <h2 className="admin-access-title">{t('accessDeniedTitle')}</h2>
          <p className="admin-access-desc">
            {isAuthenticated
              ? 'Signed in as a Citizen account. Administrator privileges are required to open the Operations Hub.'
              : t('accessDeniedDesc')}
          </p>
          <Button
            variant="primary"
            size="lg"
            onClick={() => setIsLoginModalOpen(true)}
          >
            <Lock size={18} />
            <span>{t('openLoginModalBtn')}</span>
          </Button>
        </div>

        <AdminLoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          onLoginSuccess={() => setIsLoginModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="admin-layout-wrapper">
      {/* Left Navigation Sidebar */}
      <AdminSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onGoHome={handleGoHome}
        stats={stats}
      />

      {/* Main Content Area */}
      <div className="admin-main-viewport">
        {/* Top Header */}
        <div className="admin-viewport-header">
          <div>
            <h1 className="admin-title">{t('adminTitle')}</h1>
            <p className="admin-subtitle">{t('adminSubtitle')}</p>
          </div>
          <Button
            variant="secondary"
            size="md"
            loading={refreshing}
            onClick={() => loadData(true)}
          >
            <RefreshCw size={16} className={refreshing ? 'icon-spin' : ''} />
            <span>{t('refreshData')}</span>
          </Button>
        </div>

        {/* Top 5 Metrics Cards */}
        <div className="admin-stats-grid">
          <div
            className="stat-card stat-card--total"
            onClick={() => setActiveTab('reports')}
            style={{ cursor: 'pointer' }}
          >
            <div>
              <span className="stat-card__label">{t('totalReports')}</span>
              <span className="stat-card__val">{stats?.total ?? 0}</span>
            </div>
            <div className="stat-card__icon-wrap"><FileText size={22} /></div>
          </div>

          <div
            className="stat-card stat-card--submitted"
            onClick={() => setActiveTab('pending')}
            style={{ cursor: 'pointer' }}
          >
            <div>
              <span className="stat-card__label">{t('submittedPending')}</span>
              <span className="stat-card__val">{stats?.submitted ?? 0}</span>
            </div>
            <div className="stat-card__icon-wrap"><Clock size={22} /></div>
          </div>

          <div
            className="stat-card stat-card--forwarded"
            onClick={() => setActiveTab('forwarded')}
            style={{ cursor: 'pointer' }}
          >
            <div>
              <span className="stat-card__label">{t('forwardedToDept')}</span>
              <span className="stat-card__val">{stats?.forwarded ?? 0}</span>
            </div>
            <div className="stat-card__icon-wrap"><Send size={22} /></div>
          </div>

          <div className="stat-card stat-card--review">
            <div>
              <span className="stat-card__label">{t('underReview')}</span>
              <span className="stat-card__val">{stats?.underReview ?? 0}</span>
            </div>
            <div className="stat-card__icon-wrap"><AlertCircle size={22} /></div>
          </div>

          <div className="stat-card stat-card--resolved">
            <div>
              <span className="stat-card__label">{t('resolved')}</span>
              <span className="stat-card__val">{stats?.resolved ?? 0}</span>
            </div>
            <div className="stat-card__icon-wrap"><CheckCircle2 size={22} /></div>
          </div>
        </div>

        {/* TAB 1: DASHBOARD (Chart.js visual analytics) */}
        {activeTab === 'dashboard' && (
          <div className="admin-tab-content">
            <AdminCharts stats={stats} />
          </div>
        )}

        {/* TAB 2: REVIEW QUEUES / REPORTS LIST */}
        {(activeTab === 'reports' || activeTab === 'pending' || activeTab === 'forwarded' || activeTab === 'dashboard') && (
          <div className="admin-tab-content">
            <div className="reports-section-header">
              <h2 className="section-heading">
                {activeTab === 'pending'
                  ? '⚡ CITIZEN COMPLAINTS AWAITING OWNER REVIEW & DISPATCH'
                  : activeTab === 'forwarded'
                  ? '📬 GRIEVANCES FORWARDED TO MUNICIPAL OFFICERS'
                  : 'CIVIC GRIEVANCE QUEUE'}
              </h2>
              <span className="section-count">{displayedReports.length} Reports</span>
            </div>

            {/* Explanatory banner when reviewing pending queue */}
            {activeTab === 'pending' && (
              <div className="owner-workflow-alert">
                <Info size={18} className="text-primary" />
                <div>
                  <strong>Owner Review Workflow:</strong>
                  <p>
                    Review each complaint's photo proof and GPS location below. Click <strong>"Review & Send to Officer"</strong> to email or dispatch the grievance to KMC, Ward Officer, or PWD.
                  </p>
                </div>
              </div>
            )}

            {/* Filter & Search Bar */}
            <div className="admin-controls-card">
              <div className="admin-search-input-wrap">
                <Search size={18} className="search-icon" />
                <input
                  type="text"
                  placeholder={t('searchPlaceholder')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="admin-search-input"
                />
              </div>

              <div className="admin-filter-group">
                <div className="filter-select-wrap">
                  <Filter size={16} />
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="admin-select"
                  >
                    <option value="all">{t('allCategories')}</option>
                    {ISSUE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {formatCategoryLabel(cat.id)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-select-wrap">
                  <select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="admin-select admin-select--plain"
                    aria-label={t('allDepartments')}
                  >
                    <option value="all">{t('allDepartments')}</option>
                    {dbDepartments.length > 0 ? (
                      dbDepartments.map((dept) => (
                        <option key={dept.code} value={dept.code}>
                          {dept.name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="roads_dept">Roads & Asphalt Dept</option>
                        <option value="swm_dept">Solid Waste Management</option>
                        <option value="lighting_dept">Street Lighting Wing</option>
                        <option value="drainage_dept">Drainage & Water Supply</option>
                        <option value="electric_emergency">Electricity Emergency Desk</option>
                        <option value="bidhannagar_civic">Bidhannagar Municipal Corp</option>
                        <option value="civic_control">Municipal Central Control</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="filter-select-wrap">
                  <select
                    value={severityFilter}
                    onChange={(e) => setSeverityFilter(e.target.value)}
                    className="admin-select admin-select--plain"
                    aria-label={t('allSeverities')}
                  >
                    <option value="all">{t('allSeverities')}</option>
                    <option value="High">{t('severityHigh')}</option>
                    <option value="Medium">{t('severityMedium')}</option>
                    <option value="Low">{t('severityLow')}</option>
                  </select>
                </div>

                <div className="filter-select-wrap">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="admin-select admin-select--plain"
                    aria-label="Sort reports"
                  >
                    <option value="priority">{t('sortPriority')}</option>
                    <option value="newest">{t('sortNewest')}</option>
                  </select>
                </div>

                {activeTab === 'reports' && (
                  <div className="filter-select-wrap">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="admin-select admin-select--plain"
                    >
                      <option value="all">{t('allStatuses')}</option>
                      <option value="submitted">{t('statusSubmitted')}</option>
                      <option value="forwarded">{t('statusForwarded')}</option>
                      <option value="under_review">{t('statusUnderReview')}</option>
                      <option value="resolved">{t('statusResolved')}</option>
                      <option value="rejected">{t('statusRejected')}</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Reports List */}
            {loading ? (
              <Loader text="Loading civic reports..." size="lg" />
            ) : error ? (
              <div className="admin-error-box">
                <AlertCircle size={20} />
                <span>{error}</span>
              </div>
            ) : displayedReports.length === 0 ? (
              <div className="admin-empty-box">
                <Boxes size={48} />
                <h3>{t('noReportsFound')}</h3>
                <p>
                  {activeTab === 'pending'
                    ? 'Great job! All citizen grievances have been reviewed and dispatched to officials.'
                    : t('noReportsHint')}
                </p>
              </div>
            ) : (
              <div className="admin-reports-grid">
                {displayedReports.map((report) => (
                  <div key={report._id || report.trackingId} className="report-item-card">
                    {/* Image Preview with click to zoom */}
                    <div
                      className="report-item__img-wrap"
                      onClick={() => setZoomedImage(report.image?.url)}
                      title="Click to view full image"
                    >
                      <img
                        src={report.image?.url}
                        alt={report.category}
                        className="report-item__img"
                      />
                      <div className="report-item__img-overlay">
                        <ZoomIn size={20} />
                      </div>
                      <span className={`status-badge status-badge--${report.status}`}>
                        {report.status.replace('_', ' ')}
                      </span>
                      {report.severity?.level && (
                        <span className={`severity-badge severity-badge--${report.severity.level.toLowerCase()}`}>
                          <AlertTriangle size={11} />
                          <span>{report.severity.level} ({report.severity.score ?? 50})</span>
                        </span>
                      )}
                    </div>

                    {/* Content */}
                    <div className="report-item__content">
                      <div className="report-item__top-row">
                        <span className="report-item__tracking-id">{report.trackingId}</span>
                        <span className="report-item__category-tag">
                          {formatCategoryLabel(report.category)}
                        </span>
                      </div>

                      {/* Gap 4: Auto-Assigned Department & Gap 6: Duplicate Badges */}
                      <div className="report-routing-tags">
                        {report.department?.name && (
                          <span className="report-dept-pill" title={report.department.reason || ''}>
                            <Building2 size={12} />
                            <span>{report.department.name}</span>
                          </span>
                        )}
                        {report.duplicateCount > 0 && (
                          <span className="report-dup-pill">
                            +{report.duplicateCount} nearby
                          </span>
                        )}
                        {report.duplicateOf && (
                          <span className="report-dup-pill">
                            Dup of {report.duplicateOf}
                          </span>
                        )}
                      </div>

                      {/* Forwarded Escalation Tag */}
                      {report.escalation?.forwardedTo && (
                        <div className="report-escalated-badge">
                          <Building2 size={13} />
                          <span>
                            {t('forwardedTag')} <strong>{report.escalation.forwardedTo}</strong>
                            {report.escalation?.officialRefNumber && (
                              <span className="escalated-ref"> (#{report.escalation.officialRefNumber})</span>
                            )}
                          </span>
                        </div>
                      )}

                      {report.description && (
                        <p className="report-item__desc">{report.description}</p>
                      )}

                      {/* Gap 8: Explainable AI (XAI) Reasoning & Human Review Box */}
                      {report.aiAnalysis?.predictedCategory && (
                        <div className="admin-xai-box">
                          <div className="admin-xai-header">
                            <span className="admin-xai-title">
                              <Cpu size={13} />
                              <span>
                                AI: <strong>{formatCategoryLabel(report.aiAnalysis.predictedCategory)}</strong> ({Math.round((report.aiAnalysis.confidence || 0) * 100)}%)
                              </span>
                            </span>
                            <span className={`xai-status-tag xai-status-tag--${report.aiAnalysis.adminDecision || 'pending'}`}>
                              {report.aiAnalysis.adminDecision === 'accepted'
                                ? 'Accepted'
                                : report.aiAnalysis.adminDecision === 'overridden'
                                ? 'Overridden'
                                : 'Needs Review'}
                            </span>
                          </div>

                          {report.aiAnalysis.detectedObjects?.length > 0 && (
                            <div className="admin-xai-objects">
                              YOLOv8: {report.aiAnalysis.detectedObjects.slice(0, 4).map((o) => `${o.label} (${o.count})`).join(', ')}
                            </div>
                          )}

                          {report.aiAnalysis.reasons?.length > 0 && (
                            <p className="admin-xai-reason">
                              {report.aiAnalysis.reasons[0]}
                            </p>
                          )}

                          {report.aiAnalysis.adminDecision !== 'accepted' && (
                            <div className="admin-xai-actions">
                              <button
                                type="button"
                                className="xai-btn xai-btn--accept"
                                onClick={() => handleAiReview(report.trackingId, 'accepted')}
                              >
                                <Check size={12} /> Accept AI
                              </button>
                              <select
                                className="xai-override-select"
                                value=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleAiReview(report.trackingId, 'overridden', e.target.value);
                                  }
                                }}
                                aria-label="Override AI category"
                              >
                                <option value="">Override Category...</option>
                                {ISSUE_CATEGORIES.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {formatCategoryLabel(c.id)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Official Remarks Snippet */}
                      {report.escalation?.officialRemarks && (
                        <div className="report-remarks-box">
                          <span className="remarks-label">Official Note:</span>
                          <p>{report.escalation.officialRemarks}</p>
                        </div>
                      )}

                      {/* Location Info */}
                      <div className="report-item__info-row">
                        <MapPin size={16} className="report-info-icon" />
                        <div className="report-item__address">
                          <span>
                            {report.location?.address?.formattedAddress ||
                              `${report.location?.latitude?.toFixed(4)}, ${report.location?.longitude?.toFixed(4)}`}
                          </span>
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${report.location?.latitude}&mlon=${report.location?.longitude}#map=17/${report.location?.latitude}/${report.location?.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="report-map-link"
                          >
                            <span>{t('viewMap')}</span>
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      </div>

                      {/* Reporter Info */}
                      <div className="report-item__info-row">
                        <User size={16} className="report-info-icon" />
                        <span>
                          {report.reporter?.name ? (
                            <strong>{report.reporter.name}</strong>
                          ) : (
                            <em className="text-muted">{t('anonymousReporter')}</em>
                          )}
                          {report.reporter?.phone && (
                            <span className="reporter-phone">
                              <Phone size={12} /> {report.reporter.phone}
                            </span>
                          )}
                        </span>
                      </div>

                      {/* Action Toolbar: Manual Dispatch + Remarks */}
                      <div className="report-item__action-bar">
                        <button
                          type="button"
                          className="report-action-btn report-action-btn--dispatch"
                          onClick={() => setDispatchReport(report)}
                          title="Forward/Send to Municipal Official via Email/WhatsApp/PDF"
                        >
                          <Send size={14} />
                          <span>{report.status === 'submitted' ? 'Review & Send to Officer' : t('dispatchBtn')}</span>
                        </button>
                        <button
                          type="button"
                          className="report-action-btn report-action-btn--edit"
                          onClick={() => setEscalationReport(report)}
                          title="Update Status & Official Notes"
                        >
                          <Edit3 size={14} />
                          <span>{t('editRemarksBtn')}</span>
                        </button>
                      </div>

                      {/* Footer with Status Changer and Date */}
                      <div className="report-item__footer">
                        <span className="report-item__date">
                          {new Date(report.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>

                        <div className="status-updater-wrap">
                          <label className="status-updater-label">{t('statusLabel')}</label>
                          <select
                            className={`status-select status-select--${report.status}`}
                            value={report.status}
                            disabled={updatingId === report.trackingId}
                            onChange={(e) => handleStatusChange(report.trackingId, e.target.value)}
                          >
                            <option value="submitted">{t('statusSubmitted')}</option>
                            <option value="forwarded">{t('statusForwarded')}</option>
                            <option value="under_review">{t('statusUnderReview')}</option>
                            <option value="resolved">{t('statusResolved')}</option>
                            <option value="rejected">{t('statusRejected')}</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CATEGORY ANALYTICS */}
        {activeTab === 'categories' && (
          <div className="admin-tab-content">
            <div className="category-analytics-grid">
              {ISSUE_CATEGORIES.map((cat) => {
                const count = stats?.byCategory?.[cat.id] || 0;
                const percent = stats?.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={cat.id} className="category-metric-card">
                    <div className="category-metric__top">
                      <span className="category-metric__name">{formatCategoryLabel(cat.id)}</span>
                      <span className="category-metric__count">{count}</span>
                    </div>
                    <p className="category-metric__desc">{cat.description}</p>
                    <div className="category-metric__bar-bg">
                      <div
                        className="category-metric__bar-fill"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="category-metric__pct">{percent}% of all reports</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {/* TAB 4: DEPARTMENT EMAIL DIRECTORY */}
        {activeTab === 'departments' && (
          <div className="admin-tab-content">
            <DepartmentManager onDepartmentsUpdated={loadDepartmentOptions} />
          </div>
        )}
      </div>

      {/* Manual Grievance Dispatch Modal */}
      <GrievanceDispatchModal
        isOpen={Boolean(dispatchReport)}
        onClose={() => setDispatchReport(null)}
        report={dispatchReport}
        onMarkForwarded={handleSaveEscalation}
      />

      {/* Escalation & Status Remarks Modal */}
      <EscalationModal
        isOpen={Boolean(escalationReport)}
        onClose={() => setEscalationReport(null)}
        report={escalationReport}
        onSave={handleSaveEscalation}
      />

      {/* Full Photo Modal */}
      <Modal
        isOpen={Boolean(zoomedImage)}
        onClose={() => setZoomedImage(null)}
        title={t('photoEvidence')}
      >
        {zoomedImage && (
          <img
            src={zoomedImage}
            alt="Full evidence"
            style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: '8px' }}
          />
        )}
      </Modal>
    </div>
  );
}
