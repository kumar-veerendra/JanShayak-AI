import React, { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  EyeOff,
  UserCheck,
  Mail,
  Sparkles,
  Loader2,
  CheckCircle2,
  Cpu
} from 'lucide-react';
import CategorySelect from '../CategorySelect/CategorySelect';
import ImageUpload from '../ImageUpload/ImageUpload';
import LocationCapture from '../LocationCapture/LocationCapture';
import VoiceInput from '../VoiceInput/VoiceInput';
import Input from '../../../../components/common/Input/Input';
import Button from '../../../../components/common/Button/Button';
import { useLocation } from '../../hooks/useLocation';
import { generateComplaintEmail } from '../../utils/emailTemplate';
import { checkNearbyReports, analyzeReportWithAI, uploadReportEvidence } from '../../services/report.service';
import { lookupDepartmentEmail } from '../../services/department.service';
import { useLanguage } from '../../../../context/LanguageContext';
import { useAuth } from '../../../../context/AuthContext';
import './ReportForm.css';

export default function ReportForm({ onSuccess, initialValues = null }) {
  const { t } = useLanguage();
  const { user, isAuthenticated } = useAuth();

  const [selectedCategory, setSelectedCategory] = useState(initialValues?.category || '');
  const [imageFile, setImageFile] = useState(initialValues?.photoFile || null);
  const [imagePreview, setImagePreview] = useState(initialValues?.photoPreview || null);
  const [description, setDescription] = useState(
    [initialValues?.description, initialValues?.voiceTranscript].filter(Boolean).join(' ')
  );

  // Identity / Privacy Mode for logged in users: 'anonymous' (default private) or 'public'
  const [identityMode, setIdentityMode] = useState(
    initialValues?.isAnonymous === false ? 'public' : 'anonymous'
  );

  // Manual inputs for guest or override
  const [reporterName, setReporterName] = useState(initialValues?.reporterName || '');
  const [reporterEmail, setReporterEmail] = useState(initialValues?.reporterEmail || '');
  const [reporterPhone, setReporterPhone] = useState(initialValues?.reporterPhone || '');

  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [nearbyDuplicate, setNearbyDuplicate] = useState(null);

  // Multimodal AI Assistant state (automatic on photo upload or voice/text input)
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiPreview, setAiPreview] = useState(null);
  const [aiError, setAiError] = useState(null);
  const userManualCategoryRef = useRef(Boolean(initialValues?.category));
  const prevImageFileRef = useRef(initialValues?.photoFile || null);
  const aiRequestIdRef = useRef(0);

  const {
    coordinates,
    address,
    addressDetails,
    nearbyRoads,
    selectedRoad,
    loadingRoads,
    loadingAddress,
    loading: locationLoading,
    error: locationError,
    detectLocation,
    setManualLocation,
    selectIntersectionRoad
  } = useLocation(
    initialValues?.selectedRoad && initialValues?.coordinates
      ? { ...initialValues.coordinates, selectedRoad: initialValues.selectedRoad }
      : initialValues?.coordinates || null,
    initialValues?.address || ''
  );

  // Auto-populate when authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      setReporterName(user.name || '');
      setReporterEmail(user.email || '');
    }
  }, [isAuthenticated, user]);

  // Gap 6: Check for existing open nearby reports whenever category & coordinates are selected
  useEffect(() => {
    let active = true;
    if (selectedCategory && coordinates?.latitude && coordinates?.longitude) {
      checkNearbyReports({
        lat: coordinates.latitude,
        lng: coordinates.longitude,
        category: selectedCategory
      })
        .then((res) => {
          if (active) {
            setNearbyDuplicate(res?.data?.hasDuplicate ? res.data.match : null);
          }
        })
        .catch(() => {
          if (active) setNearbyDuplicate(null);
        });
    } else {
      setNearbyDuplicate(null);
    }
    return () => {
      active = false;
    };
  }, [selectedCategory, coordinates?.latitude, coordinates?.longitude]);

  const handleImageSelect = (file, previewUrl) => {
    userManualCategoryRef.current = false;
    setImageFile(file);
    setImagePreview(previewUrl);
    setFormErrors((prev) => ({ ...prev, image: null }));
    setAiPreview(null);
    setAiError(null);
  };

  const handleImageRemove = () => {
    aiRequestIdRef.current += 1;
    userManualCategoryRef.current = false;
    setImageFile(null);
    setImagePreview(null);
    setAiPreview(null);
    setAiError(null);
    setAiAnalyzing(false);
  };

  const handleCategorySelect = (categoryId) => {
    userManualCategoryRef.current = true;
    setSelectedCategory(categoryId);
    setFormErrors((prev) => ({ ...prev, category: null }));
  };

  const handleApplyAiCategory = (categoryId) => {
    userManualCategoryRef.current = false;
    setSelectedCategory(categoryId);
    setFormErrors((prev) => ({ ...prev, category: null }));
  };

  const handleDetectLocation = () => {
    detectLocation();
    setFormErrors((prev) => ({ ...prev, location: null }));
  };

  const handleLocationSelect = (coords) => {
    setManualLocation(coords);
    setFormErrors((prev) => ({ ...prev, location: null }));
  };

  // Automatically analyze photo/voice/text with YOLOv8 + CLIP + Multilingual MiniLM
  useEffect(() => {
    const imageChanged = prevImageFileRef.current !== imageFile;
    prevImageFileRef.current = imageFile;

    const trimmedText = description.trim();
    const hasMeaningfulText = trimmedText.length >= 4;

    if (!imageFile && !hasMeaningfulText) {
      aiRequestIdRef.current += 1;
      setAiAnalyzing(false);
      setAiPreview(null);
      setAiError(null);
      return;
    }

    const controller = new AbortController();
    const requestId = ++aiRequestIdRef.current;

    const runAnalysis = async () => {
      setAiAnalyzing(true);
      setAiError(null);
      try {
        const formData = new FormData();
        if (imageFile) formData.append('image', imageFile);
        if (trimmedText) formData.append('text', trimmedText);
        if (coordinates?.latitude && coordinates?.longitude) {
          formData.append('latitude', coordinates.latitude);
          formData.append('longitude', coordinates.longitude);
        }

        const res = await analyzeReportWithAI(formData, controller.signal);
        if (controller.signal.aborted || aiRequestIdRef.current !== requestId) {
          return;
        }
        if (res?.success && res?.data) {
          setAiPreview(res.data);
          if (res.data.predictedCategory && !userManualCategoryRef.current) {
            setSelectedCategory(res.data.predictedCategory);
            setFormErrors((prev) => ({ ...prev, category: null }));
          }
        }
      } catch (err) {
        if (controller.signal.aborted || aiRequestIdRef.current !== requestId) {
          return;
        }
        setAiError(err.message || 'AI analysis unavailable right now.');
      } finally {
        if (!controller.signal.aborted && aiRequestIdRef.current === requestId) {
          setAiAnalyzing(false);
        }
      }
    };

    // Run immediately when an image is uploaded/captured; debounce text/location refinements
    const delayMs = imageChanged && imageFile ? 0 : 600;
    const timer = setTimeout(runAnalysis, delayMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [imageFile, description, coordinates?.latitude, coordinates?.longitude]);

  const validate = () => {
    const errors = {};
    if (!selectedCategory) {
      errors.category = t('errorSelectCategory');
    }
    if (!imageFile) {
      errors.image = t('errorUploadPhoto');
    }
    if (!coordinates) {
      errors.location = t('errorDetectLocation');
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);

    try {
      // Identity resolution logic
      const isAnon = isAuthenticated ? identityMode === 'anonymous' : true;
      const finalName = !isAnon ? (reporterName || user?.name || '').trim() : '';
      const finalEmail = !isAnon ? (reporterEmail || user?.email || '').trim() : '';

      const combinedDesc = description.trim();

      // Run DB Department lookup + Cloudinary evidence upload in parallel before building email draft
      const [deptSettled, cloudSettled] = await Promise.allSettled([
        lookupDepartmentEmail({
          category: selectedCategory,
          description: combinedDesc,
          postcode: addressDetails?.postcode || '',
          address,
          city: addressDetails?.city || '',
          severity: aiPreview?.severity?.level || 'Medium',
          roadTier: selectedRoad?.roadTier || '',
          roadName: selectedRoad?.name || ''
        }),
        uploadReportEvidence(imageFile)
      ]);

      let resolvedDepartment = null;
      if (deptSettled.status === 'fulfilled' && deptSettled.value?.success && deptSettled.value?.data?.email) {
        resolvedDepartment = deptSettled.value.data;
      } else {
        resolvedDepartment = aiPreview?.department || null;
      }

      const uploadedUrl =
        cloudSettled.status === 'fulfilled' &&
        cloudSettled.value?.success &&
        cloudSettled.value?.data?.isCloudUrl
          ? cloudSettled.value.data.url
          : '';
      const uploadedPublicId =
        cloudSettled.status === 'fulfilled' &&
        cloudSettled.value?.success &&
        cloudSettled.value?.data?.publicId
          ? cloudSettled.value.data.publicId
          : '';

      // Generate complaint email draft using DB-matched department, prioritized emails & Cloudinary photo URL
      const emailDraft = generateComplaintEmail({
        category: selectedCategory,
        description: combinedDesc,
        address: address,
        coordinates: coordinates,
        photoFile: imageFile,
        photoUrl: uploadedUrl,
        reporterName: finalName,
        resolvedDepartment,
        selectedRoad
      });

      if (onSuccess) {
        onSuccess({
          emailDraft,
          photoFile: imageFile,
          photoPreview: imagePreview,
          rawDetails: {
            category: selectedCategory,
            description,
            voiceTranscript: '',
            coordinates,
            address,
            selectedRoad,
            photoUrl: uploadedUrl,
            photoPublicId: uploadedPublicId,
            reporterPhone,
            reporterName: finalName,
            reporterEmail: finalEmail,
            isAnonymous: isAnon,
            photoFile: imageFile,
            photoPreview: imagePreview
          }
        });
      }
    } catch (err) {
      setSubmitError('Failed to generate complaint draft. Please check your inputs and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="report-form-card" onSubmit={handleSubmit} noValidate>
      <div className="report-form__header">
        <h2 className="report-form__title">{t('formTitle')}</h2>
        <p className="report-form__subtitle">
          {t('formSubtitle')}
        </p>
      </div>

      {submitError && (
        <div className="report-form__error-banner">
          <AlertTriangle size={18} />
          <span>{submitError}</span>
        </div>
      )}

      {/* Compact Identity & Privacy Mode Selector (Only when signed in) */}
      {isAuthenticated && (
        <div className="compact-identity-bar">
          <div className="compact-identity-user">
            <span className="compact-identity-dot" />
            <span className="compact-identity-user-label">
              {t('loggedInAsPrompt')} <strong>{user?.name || user?.email}</strong>
            </span>
          </div>
          <div className="compact-toggle-group" role="group" aria-label={t('identityModeLabel')}>
            <button
              type="button"
              className={`compact-toggle-pill ${identityMode === 'anonymous' ? 'compact-toggle-pill--active compact-toggle-pill--anon' : ''}`}
              onClick={() => setIdentityMode('anonymous')}
              title={t('identityAnonymousDesc')}
            >
              <EyeOff size={14} />
              <span>{t('identityAnonymousShort')}</span>
            </button>
            <button
              type="button"
              className={`compact-toggle-pill ${identityMode === 'public' ? 'compact-toggle-pill--active compact-toggle-pill--public' : ''}`}
              onClick={() => setIdentityMode('public')}
              title={t('identityPublicDesc')}
            >
              <UserCheck size={14} />
              <span>{t('identityPublicShort')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Step 1: Photo Evidence */}
      <ImageUpload
        imageFile={imageFile}
        imagePreview={imagePreview}
        onImageSelect={handleImageSelect}
        onImageRemove={handleImageRemove}
        error={formErrors.image}
      />

      {/* Step 2: Unified Voice & Text Issue Description (syncs mic language with top navbar) */}
      <VoiceInput id="issue-description" value={description} onChange={setDescription} />

      {/* Gap 2, 3, 5, 8: Automatic Pretrained Multimodal AI Detection Panel */}
      <div className="ai-assist-panel">
        <div className="ai-assist-header">
          <div className="ai-assist-title">
            <Cpu size={16} className="ai-icon" />
            <span>AI Complaint Assistant (YOLOv8 + CLIP + Multilingual)</span>
          </div>
          {aiAnalyzing ? (
            <span className="ai-status-badge ai-status-badge--loading" role="status" aria-live="polite">
              <Loader2 size={14} className="icon-spin" />
              <span>Loading from YOLOv8 model...</span>
            </span>
          ) : aiPreview ? (
            <span className="ai-status-badge ai-status-badge--done">
              <CheckCircle2 size={14} />
              <span>Auto-Detected by AI</span>
            </span>
          ) : (
            <span className="ai-status-badge ai-status-badge--idle">
              <Sparkles size={14} />
              <span>Auto-runs on photo or text</span>
            </span>
          )}
        </div>

        {aiError && <p className="ai-assist-error">{aiError}</p>}

        {aiPreview && (
          <div className="ai-assist-result">
            <div className="ai-result-badges">
              <span className="ai-pill ai-pill--cat">
                Category: <strong>{t(`cat_${aiPreview.predictedCategory}`, aiPreview.predictedCategory)}</strong> ({Math.round((aiPreview.confidence || 0) * 100)}%)
              </span>
              {aiPreview.severity?.level && (
                <span className={`ai-pill ai-pill--sev-${aiPreview.severity.level.toLowerCase()}`}>
                  Severity: <strong>{aiPreview.severity.level}</strong> ({aiPreview.severity.score}/100)
                </span>
              )}
              {aiPreview.department?.name && (
                <span className="ai-pill ai-pill--dept">
                  Dept: <strong>{aiPreview.department.name}</strong>
                </span>
              )}
              {aiPreview.detectedLanguage && aiPreview.detectedLanguage !== 'none' && (
                <span className="ai-pill ai-pill--lang">
                  Lang: {aiPreview.detectedLanguage.replace(/_/g, ' ')}
                </span>
              )}
            </div>

            {aiPreview.detectedObjects?.length > 0 && (
              <div className="ai-yolo-objects">
                <strong>YOLOv8 Scene Detections:</strong>{' '}
                {aiPreview.detectedObjects.map((o) => `${o.label} ×${o.count}`).join(', ')}
              </div>
            )}

            {aiPreview.reasons?.length > 0 && (
              <ul className="ai-reasons-list">
                {aiPreview.reasons.slice(0, 3).map((r, idx) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            )}

            {selectedCategory !== aiPreview.predictedCategory && (
              <button
                type="button"
                className="ai-apply-cat-btn"
                onClick={() => handleApplyAiCategory(aiPreview.predictedCategory)}
              >
                <CheckCircle2 size={14} />
                <span>Apply AI Category ({t(`cat_${aiPreview.predictedCategory}`, aiPreview.predictedCategory)})</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Step 3: Category Selection */}
      <CategorySelect
        selectedCategory={selectedCategory}
        onSelectCategory={handleCategorySelect}
        error={formErrors.category}
      />

      {/* Step 4: Location Capture, Reverse Geocoding & Chauraha Road Snap */}
      <LocationCapture
        coordinates={coordinates}
        address={address}
        nearbyRoads={nearbyRoads}
        selectedRoad={selectedRoad}
        loadingRoads={loadingRoads}
        loadingAddress={loadingAddress}
        loading={locationLoading}
        error={locationError}
        onDetectLocation={handleDetectLocation}
        onSelectLocation={handleLocationSelect}
        onSelectRoad={selectIntersectionRoad}
        validationError={formErrors.location}
      />

      {nearbyDuplicate && (
        <div className="report-form__duplicate-alert">
          <AlertTriangle size={16} />
          <div>
            <strong>Similar Open Issue Nearby ({nearbyDuplicate.distanceMeters}m away):</strong>{' '}
            Report <code>{nearbyDuplicate.trackingId}</code> is currently <em>{nearbyDuplicate.status.replace('_', ' ')}</em>.
            Submitting will link your report to boost its priority!
          </div>
        </div>
      )}

      {/* Step 5: Optional Phone */}
      <div className="input-group">
        <Input
          id="reporter-phone"
          label={t('phone')}
          optional
          placeholder={t('phonePlaceholder')}
          type="tel"
          value={reporterPhone}
          onChange={(e) => setReporterPhone(e.target.value)}
        />
      </div>

      {/* Submit Action: Generate Complaint Email Draft */}
      <div className="report-form__submit-row">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={isSubmitting}
        >
          <Mail size={18} />
          <span>{isSubmitting ? t('generatingEmailDraft') : t('generateEmailDraftBtn')}</span>
        </Button>
      </div>
    </form>
  );
}
