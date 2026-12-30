import React, { useRef, useState, useEffect } from 'react';
import {
  Camera,
  UploadCloud,
  X,
  RefreshCw,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Image as ImageIcon
} from 'lucide-react';
import { useLanguage } from '../../../../context/LanguageContext';
import Button from '../../../../components/common/Button/Button';
import './ImageUpload.css';

export default function ImageUpload({
  imageFile,
  imagePreview,
  onImageSelect,
  onImageRemove,
  error
}) {
  const { t } = useLanguage();
  const fileInputRef = useRef(null);
  const mobileCameraInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);
  const [facingMode, setFacingMode] = useState('environment'); // 'environment' (rear) or 'user' (front)
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState(null);

  // Clean up camera stream when component unmounts or camera closes
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const stopCameraStream = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const startCamera = async (mode = facingMode) => {
    setCameraLoading(true);
    setCameraError(null);
    setIsCameraOpen(true);
    stopCameraStream();

    // Check if mediaDevices is supported
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      // Fallback: Trigger native mobile camera file input directly
      setCameraLoading(false);
      setIsCameraOpen(false);
      mobileCameraInputRef.current?.click();
      return;
    }

    try {
      const constraints = {
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraLoading(false);
    } catch (err) {
      console.warn('Camera stream error:', err);
      setCameraLoading(false);
      setCameraError(
        t('cameraError') || 'Unable to access device camera. Please upload from files or grant permissions.'
      );
    }
  };

  const handleSwitchCamera = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    startCamera(nextMode);
  };

  const handleCapturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          alert('Failed to capture photo frame.');
          return;
        }

        const filename = `civic-evidence-${Date.now()}.jpg`;
        const file = new File([blob], filename, { type: 'image/jpeg' });
        const previewUrl = canvas.toDataURL('image/jpeg', 0.9);

        onImageSelect(file, previewUrl);
        handleCloseCamera();
      },
      'image/jpeg',
      0.9
    );
  };

  const handleCloseCamera = () => {
    stopCameraStream();
    setIsCameraOpen(false);
    setCameraError(null);
  };

  const compressMobilePhotoIfNeeded = (file) =>
    new Promise((resolve) => {
      // Skip compression for already compact images (< 1.2 MB)
      if (file.size <= 1.2 * 1024 * 1024) {
        resolve(file);
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const offscreen = document.createElement('canvas');
          offscreen.width = width;
          offscreen.height = height;
          const ctx = offscreen.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          offscreen.toBlob(
            (blob) => {
              URL.revokeObjectURL(objectUrl);
              if (!blob || blob.size >= file.size) {
                resolve(file);
                return;
              }
              const baseName = file.name.replace(/\.[^.]+$/, '') || 'civic-photo';
              resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
            },
            'image/jpeg',
            0.85
          );
        } catch {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
      img.src = objectUrl;
    });

  const ALLOWED_CLIENT_MIMES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif'
  ]);

  const processFile = async (file) => {
    const cleanType = (file.type || '').toLowerCase();
    if (!ALLOWED_CLIENT_MIMES.has(cleanType)) {
      alert('Only photo files (JPG, PNG, WebP) are supported. PDF, SVG, document, and video files cannot be uploaded.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      alert('Image file size exceeds the 20MB limit.');
      return;
    }

    const preparedFile = await compressMobilePhotoIfNeeded(file);
    if (preparedFile.size > 15 * 1024 * 1024) {
      alert('Image file size is too large even after compression (max 15MB).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      onImageSelect(preparedFile, reader.result);
    };
    reader.readAsDataURL(preparedFile);
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    // reset input value so re-selecting same file triggers change
    e.target.value = '';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  return (
    <div className={`image-upload-wrapper ${error ? 'image-upload-wrapper--error' : ''}`}>
      <label className="image-upload__label">
        {t('uploadPhoto')} <span className="image-upload__required">*</span>
      </label>

      {/* Hidden Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        className="image-hidden-input"
        onChange={handleFileInputChange}
      />
      <input
        ref={mobileCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="image-hidden-input"
        onChange={handleFileInputChange}
      />
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* PREVIEW STATE */}
      {imagePreview ? (
        <div className="image-preview-card">
          <img src={imagePreview} alt="Civic issue evidence" className="image-preview__img" />
          <div className="image-preview__overlay-actions">
            <button
              type="button"
              className="preview-action-btn preview-action-btn--camera"
              onClick={() => startCamera()}
              title="Retake photo with camera"
            >
              <Camera size={15} />
              <span>{t('retakePhoto')}</span>
            </button>
            <button
              type="button"
              className="preview-action-btn"
              onClick={() => fileInputRef.current?.click()}
              title="Select different image from files"
            >
              <ImageIcon size={15} />
              <span>{t('changePhoto')}</span>
            </button>
            <button
              type="button"
              className="preview-action-btn preview-action-btn--remove"
              onClick={onImageRemove}
              title="Remove photo"
            >
              <X size={15} />
              <span>{t('removePhoto')}</span>
            </button>
          </div>
        </div>
      ) : (
        /* DUAL ACTION CARD: CAMERA + FILE UPLOAD */
        <div
          className={`image-dropzone-card ${isDragging ? 'image-dropzone-card--dragging' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="image-dual-actions">
            {/* Primary Action 1: Live Camera */}
            <button
              type="button"
              className="image-action-btn image-action-btn--camera"
              onClick={() => startCamera()}
            >
              <div className="action-btn-icon action-btn-icon--camera">
                <Camera size={24} />
              </div>
              <div className="action-btn-text">
                <strong>{t('takePhotoWithCamera')}</strong>
                <span>Direct camera capture</span>
              </div>
            </button>

            <div className="image-action-divider">
              <span>{t('orDivider') || 'OR'}</span>
            </div>

            {/* Primary Action 2: Gallery / Files */}
            <button
              type="button"
              className="image-action-btn image-action-btn--gallery"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="action-btn-icon action-btn-icon--gallery">
                <UploadCloud size={24} />
              </div>
              <div className="action-btn-text">
                <strong>{t('uploadFromFiles')}</strong>
                <span>Browse from device</span>
              </div>
            </button>
          </div>

          <p className="image-dropzone__hint">
            {t('orDragDrop')} • {t('photoHint')}
          </p>
        </div>
      )}

      {error && <span className="image-upload__error-msg">{error}</span>}

      {/* LIVE CAMERA VIEWFINDER MODAL */}
      {isCameraOpen && (
        <div className="camera-modal-backdrop">
          <div className="camera-modal-window">
            {/* Header */}
            <div className="camera-modal-header">
              <div className="camera-modal-title">
                <Camera size={18} />
                <span>JanSahayak Live Camera</span>
              </div>
              <button
                type="button"
                className="camera-close-btn"
                onClick={handleCloseCamera}
                title="Close camera"
              >
                <X size={20} />
              </button>
            </div>

            {/* Viewfinder Video Area */}
            <div className="camera-viewfinder-box">
              {cameraLoading && (
                <div className="camera-loader-overlay">
                  <RefreshCw size={32} className="spin-icon" />
                  <span>{t('cameraStarting')}</span>
                </div>
              )}

              {cameraError ? (
                <div className="camera-error-overlay">
                  <AlertCircle size={36} color="#EF4444" />
                  <p>{cameraError}</p>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => {
                      handleCloseCamera();
                      fileInputRef.current?.click();
                    }}
                  >
                    <UploadCloud size={16} />
                    <span>{t('uploadFromFiles')}</span>
                  </Button>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="camera-video-feed"
                  />
                  {/* Grid lines helper */}
                  <div className="camera-grid-overlay">
                    <div className="grid-corner grid-corner--tl" />
                    <div className="grid-corner grid-corner--tr" />
                    <div className="grid-corner grid-corner--bl" />
                    <div className="grid-corner grid-corner--br" />
                  </div>
                </>
              )}
            </div>

            {/* Shutter & Controls Bar */}
            {!cameraError && (
              <div className="camera-controls-bar">
                <button
                  type="button"
                  className="camera-secondary-btn"
                  onClick={handleSwitchCamera}
                  title="Switch camera (front/back)"
                >
                  <RefreshCw size={20} />
                  <span>{t('switchCamera')}</span>
                </button>

                {/* Main Shutter Button */}
                <button
                  type="button"
                  className="camera-shutter-btn"
                  onClick={handleCapturePhoto}
                  disabled={cameraLoading}
                  title="Take photo"
                >
                  <div className="shutter-inner-circle">
                    <Camera size={28} />
                  </div>
                </button>

                <button
                  type="button"
                  className="camera-secondary-btn camera-secondary-btn--cancel"
                  onClick={handleCloseCamera}
                  title="Cancel"
                >
                  <X size={20} />
                  <span>{t('cancelCamera')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
