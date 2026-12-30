import React, { useState } from 'react';
import { MapPin, Navigation, AlertCircle, RefreshCw, CheckCircle2, Map, Route } from 'lucide-react';
import Button from '../../../../components/common/Button/Button';
import MapPickerModal from './MapPickerModal';
import { useLanguage } from '../../../../context/LanguageContext';
import './LocationCapture.css';

export default function LocationCapture({
  coordinates,
  address,
  nearbyRoads = [],
  selectedRoad = null,
  loadingRoads = false,
  loadingAddress,
  loading,
  error,
  onDetectLocation,
  onSelectLocation,
  onSelectRoad,
  validationError
}) {
  const { t } = useLanguage();
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);

  return (
    <div className={`location-capture-wrapper ${validationError || error ? 'location-capture-wrapper--error' : ''}`}>
      <label className="location-capture__label">
        {t('gpsLocation')} <span className="location-capture__required">*</span>
      </label>

      {coordinates ? (
        <div className="location-badge-card">
          <div className="location-badge-card__left">
            <CheckCircle2 size={20} className="location-badge-card__icon" />
            <div className="location-badge-card__text-block">
              <div className="location-badge-card__coords">
                <strong>{coordinates.latitude.toFixed(6)}° N</strong>, <strong>{coordinates.longitude.toFixed(6)}° E</strong>
              </div>
              <div className="location-badge-card__accuracy">
                {coordinates.source === 'map' ? (
                  <span className="location-source-tag">{t('selectedViaMap')}</span>
                ) : (
                  <span>{t('accuracy')}: ~{Math.round(coordinates.accuracy || 10)} {t('meters')}</span>
                )}
              </div>
              {address && (
                <div className="location-badge-card__address">
                  <MapPin size={12} className="address-pin-icon" />
                  <span>{address}</span>
                </div>
              )}
              {loadingAddress && !address && (
                <div className="location-badge-card__address location-badge-card__address--loading">
                  <span>Resolving street address...</span>
                </div>
              )}
              {selectedRoad && (
                <div className="location-road-selected-line">
                  <Route size={13} className="road-line-icon" />
                  <span>
                    Snapped Road: <strong>{selectedRoad.name}</strong>
                  </span>
                  <span className={`loc-tier-badge loc-tier-badge--${selectedRoad.roadTier}`}>
                    {selectedRoad.tierLabel}
                  </span>
                </div>
              )}
              {nearbyRoads.length > 1 && onSelectRoad && (
                <div className="location-chauraha-picker">
                  <span className="location-chauraha-label">At crossing? Pick exact road:</span>
                  <div className="location-chauraha-chips">
                    {nearbyRoads.map((road) => {
                      const active = selectedRoad?.id === road.id;
                      return (
                        <button
                          key={road.id}
                          type="button"
                          className={`location-chauraha-chip ${active ? 'location-chauraha-chip--active' : ''}`}
                          onClick={() => onSelectRoad(road)}
                        >
                          <span>{road.name}</span>
                          <small>({road.distanceMeters}m)</small>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {loadingRoads && !selectedRoad && (
                <div className="location-chauraha-loading">Checking nearby roads & junctions...</div>
              )}
            </div>
          </div>
          <div className="location-badge-card__actions">
            <button
              type="button"
              className="location-badge-card__action-btn location-badge-card__action-btn--map"
              onClick={() => setIsMapModalOpen(true)}
              title={t('adjustOnMapBtn')}
            >
              <Map size={14} />
              <span>{t('adjustOnMapBtn')}</span>
            </button>
            <button
              type="button"
              className="location-badge-card__action-btn"
              onClick={onDetectLocation}
              disabled={loading}
              title={t('redetectBtn')}
            >
              <RefreshCw size={14} className={loading ? 'icon-spin' : ''} />
              <span>{t('redetectBtn')}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="location-prompt-box">
          <div className="location-prompt-box__desc">
            <MapPin size={18} />
            <span>{t('detectLocationPrompt')}</span>
          </div>
          <div className="location-action-buttons">
            <Button
              type="button"
              variant="secondary"
              size="md"
              loading={loading}
              onClick={onDetectLocation}
              className="location-action-btn"
            >
              <Navigation size={16} />
              <span>{t('detectLocationBtn')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setIsMapModalOpen(true)}
              className="location-action-btn location-action-btn--map"
            >
              <Map size={16} />
              <span>{t('selectOnMapBtn')}</span>
            </Button>
          </div>
        </div>
      )}

      {error && (
        <div className="location-error-alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {validationError && !error && (
        <span className="location-capture__error-msg">{validationError}</span>
      )}

      <MapPickerModal
        isOpen={isMapModalOpen}
        initialCoordinates={coordinates}
        onClose={() => setIsMapModalOpen(false)}
        onConfirm={(coords) => {
          if (onSelectLocation) {
            onSelectLocation(coords);
          }
        }}
      />
    </div>
  );
}
