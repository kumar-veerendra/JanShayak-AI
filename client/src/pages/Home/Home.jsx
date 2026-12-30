import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReportForm from '../../features/reports/components/ReportForm/ReportForm';
import ReportSuccess from '../../features/reports/components/ReportSuccess/ReportSuccess';
import EmailDraftReview from '../../features/reports/components/EmailDraftReview/EmailDraftReview';
import { submitReport } from '../../features/reports/services/report.service';
import './Home.css';

export default function Home({ onNavigateToTrack }) {
  const navigate = useNavigate();
  const [submittedReport, setSubmittedReport] = useState(null);
  const [savedFormValues, setSavedFormValues] = useState(null);

  const handleReportSuccess = (reportData) => {
    if (reportData?.rawDetails) {
      setSavedFormValues(reportData.rawDetails);
    }
    setSubmittedReport(reportData);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReportAnother = () => {
    setSubmittedReport(null);
    setSavedFormValues(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditReport = () => {
    // Return to form keeping user's previously entered fields
    setSubmittedReport(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitToServer = async () => {
    const raw = submittedReport?.rawDetails;
    if (!raw || !raw.photoFile || !raw.coordinates || !raw.category) {
      throw new Error('Missing report details. Please edit and verify your report.');
    }

    const formData = new FormData();
    formData.append('category', raw.category);
    formData.append('latitude', raw.coordinates.latitude);
    formData.append('longitude', raw.coordinates.longitude);
    formData.append('image', raw.photoFile);

    if (raw.description && raw.description.trim()) {
      formData.append('description', raw.description.trim());
    }
    if (raw.voiceTranscript && raw.voiceTranscript.trim()) {
      formData.append('voiceTranscript', raw.voiceTranscript.trim());
    }

    formData.append('isAnonymous', raw.isAnonymous);

    if (!raw.isAnonymous) {
      if (raw.reporterName) formData.append('reporterName', raw.reporterName);
      if (raw.reporterEmail) formData.append('reporterEmail', raw.reporterEmail);
    }

    if (raw.reporterPhone && raw.reporterPhone.trim()) {
      formData.append('reporterPhone', raw.reporterPhone.trim());
    }
    if (raw.selectedRoad?.name) {
      formData.append('roadName', raw.selectedRoad.name);
      if (raw.selectedRoad.roadTier) formData.append('roadTier', raw.selectedRoad.roadTier);
      if (raw.selectedRoad.tierLabel) formData.append('roadTierLabel', raw.selectedRoad.tierLabel);
      if (raw.selectedRoad.highwayType) formData.append('highwayType', raw.selectedRoad.highwayType);
    }
    if (raw.photoUrl && raw.photoUrl.startsWith('https://')) {
      formData.append('preUploadedImageUrl', raw.photoUrl);
      if (raw.photoPublicId) {
        formData.append('preUploadedPublicId', raw.photoPublicId);
      }
    }

    const response = await submitReport(formData);
    if (response.success && response.data) {
      setSavedFormValues(null);
      setSubmittedReport(response.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleTrackReport = (trackingId) => {
    if (onNavigateToTrack) {
      onNavigateToTrack(trackingId);
    } else {
      navigate(`/track/${encodeURIComponent(trackingId)}`);
    }
  };

  return (
    <div className="home-container">
      {submittedReport?.emailDraft ? (
        <EmailDraftReview
          draftData={submittedReport.emailDraft}
          photoFile={submittedReport.photoFile}
          photoPreview={submittedReport.photoPreview}
          onEditReport={handleEditReport}
          onReset={handleReportAnother}
          onSubmitReport={handleSubmitToServer}
        />
      ) : submittedReport ? (
        <ReportSuccess
          reportData={submittedReport}
          onReportAnother={handleReportAnother}
          onTrackReport={handleTrackReport}
        />
      ) : (
        <ReportForm
          onSuccess={handleReportSuccess}
          initialValues={savedFormValues}
        />
      )}
    </div>
  );
}
