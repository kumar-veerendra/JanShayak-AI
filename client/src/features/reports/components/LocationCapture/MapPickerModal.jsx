import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  MapPin,
  Search,
  Check,
  ZoomIn,
  ZoomOut,
  Loader2,
  Crosshair
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useLanguage } from '../../../../context/LanguageContext';
import { fetchNearbyRoads } from '../../services/roadSnap.service';
import './MapPickerModal.css';

const DEFAULT_CENTER = [22.5726, 88.3639]; // Kolkata default street view
const DEFAULT_ZOOM = 13;
const PINNED_ZOOM = 16;
const OSM_TILE_URL = import.meta.env.VITE_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const POPULAR_CITIES = [
  { name: 'Delhi', lat: 28.6139, lng: 77.2090 },
  { name: 'Mumbai', lat: 19.0760, lng: 72.8777 },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Kolkata', lat: 22.5726, lng: 88.3639 },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { name: 'Hyderabad', lat: 17.3850, lng: 78.4867 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567 },
  { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
  { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  { name: 'Lucknow', lat: 26.8467, lng: 80.9462 },
];

export default function MapPickerModal({
  isOpen,
  initialCoordinates,
  onClose,
  onConfirm
}) {
  const { t } = useLanguage();
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const skipNextRoadFetchRef = useRef(false);

  const [selectedCoords, setSelectedCoords] = useState(initialCoordinates || null);
  const [nearbyRoads, setNearbyRoads] = useState([]);
  const [selectedRoad, setSelectedRoad] = useState(null);
  const [loadingRoads, setLoadingRoads] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [locatingUser, setLocatingUser] = useState(false);

  // Custom marker pin icon
  const createMarkerIcon = () => {
    return L.divIcon({
      className: 'map-picker-pin',
      html: `
        <div class="pin-container">
          <div class="pin-pulse"></div>
          <div class="pin-badge">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.8">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
              <circle cx="12" cy="10" r="3" fill="#FFFFFF"></circle>
            </svg>
          </div>
        </div>
      `,
      iconSize: [36, 44],
      iconAnchor: [18, 44],
      popupAnchor: [0, -40]
    });
  };

  // Place or move draggable complaint marker on map without duplicating setup logic
  const placeOrMoveMarker = useCallback((map, lat, lng, options = {}) => {
    const coords = {
      latitude: lat,
      longitude: lng,
      ...(options.accuracy !== undefined ? { accuracy: options.accuracy } : {})
    };
    setSelectedCoords(coords);

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      const marker = L.marker([lat, lng], {
        draggable: true,
        icon: createMarkerIcon()
      })
        .addTo(map)
        .bindPopup('Selected Complaint Location');

      marker.on('dragend', (ev) => {
        const pos = ev.target.getLatLng();
        setSelectedCoords({ latitude: pos.lat, longitude: pos.lng });
      });

      markerRef.current = marker;
    }

    if (options.openPopup) {
      markerRef.current.openPopup();
    }
  }, []);

  // Sync selected coordinates with props
  useEffect(() => {
    if (initialCoordinates) {
      setSelectedCoords(initialCoordinates);
    }
  }, [initialCoordinates, isOpen]);

  // Initialize Map
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    // Destroy existing instance if any
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const startLat = initialCoordinates?.latitude || DEFAULT_CENTER[0];
    const startLng = initialCoordinates?.longitude || DEFAULT_CENTER[1];
    const startZoom = initialCoordinates ? PINNED_ZOOM : DEFAULT_ZOOM;

    const map = L.map(mapContainerRef.current, {
      center: [startLat, startLng],
      zoom: startZoom,
      zoomControl: false,
      attributionControl: true
    });

    // Standard OpenStreetMap tiles (no API key required)
    L.tileLayer(OSM_TILE_URL, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    // Initial marker if coordinates exist
    if (initialCoordinates) {
      placeOrMoveMarker(map, initialCoordinates.latitude, initialCoordinates.longitude, {
        accuracy: initialCoordinates.accuracy
      });
    }

    // Click handler to place/move marker
    map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      placeOrMoveMarker(map, lat, lng, { openPopup: true });
    });

    mapInstanceRef.current = map;

    // Invalidate size after rendering
    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, [isOpen, placeOrMoveMarker]);

  // Handle GPS Locate Me inside map
  const handleLocateMe = useCallback(() => {
    if (!navigator.geolocation || !mapInstanceRef.current) return;

    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingUser(false);
        const { latitude, longitude, accuracy } = pos.coords;
        const map = mapInstanceRef.current;
        if (!map) return;

        map.flyTo([latitude, longitude], PINNED_ZOOM, { duration: 1.2 });
        placeOrMoveMarker(map, latitude, longitude, { accuracy });
      },
      () => {
        setLocatingUser(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [placeOrMoveMarker]);

  // Handle Quick City Select
  const handleSelectCity = (city) => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    map.flyTo([city.lat, city.lng], 13, { duration: 1.0 });
    placeOrMoveMarker(map, city.lat, city.lng);
  };

  // Search Address / Place via Nominatim
  const handleSearch = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const q = searchQuery.trim();
    if (!q || !mapInstanceRef.current) return;

    setIsSearching(true);
    setSearchError(null);

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&q=${encodeURIComponent(
        q
      )}&limit=3`;
      const res = await fetch(url, {
        headers: { 'Accept-Language': 'en' }
      });
      const data = await res.json();

      if (data && data.length > 0) {
        const place = data[0];
        const lat = parseFloat(place.lat);
        const lon = parseFloat(place.lon);

        const map = mapInstanceRef.current;
        map.flyTo([lat, lon], PINNED_ZOOM, { duration: 1.2 });
        placeOrMoveMarker(map, lat, lon, { openPopup: true });
        if (markerRef.current && place.display_name) {
          markerRef.current.bindPopup(place.display_name.split(',').slice(0, 3).join(', ')).openPopup();
        }
      } else {
        setSearchError('Location not found. Try another landmark, street, or city.');
      }
    } catch {
      setSearchError('Search failed. Please pan or zoom manually on the map.');
    } finally {
      setIsSearching(false);
    }
  };

  // Fetch Overpass intersection roads whenever pin moves in modal
  useEffect(() => {
    if (!isOpen || !selectedCoords?.latitude || !selectedCoords?.longitude) {
      setNearbyRoads([]);
      setSelectedRoad(null);
      return;
    }

    if (skipNextRoadFetchRef.current) {
      skipNextRoadFetchRef.current = false;
      return;
    }

    let cancelled = false;
    setLoadingRoads(true);
    const timer = setTimeout(() => {
      fetchNearbyRoads(selectedCoords.latitude, selectedCoords.longitude, 75)
        .then((roads) => {
          if (cancelled) return;
          setNearbyRoads(roads);
          setSelectedRoad(roads[0] || null);
          setLoadingRoads(false);
        })
        .catch(() => {
          if (!cancelled) {
            setNearbyRoads([]);
            setSelectedRoad(null);
            setLoadingRoads(false);
          }
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, selectedCoords?.latitude, selectedCoords?.longitude]);

  const handleSelectRoadChip = (road) => {
    setSelectedRoad(road);
    if (!mapInstanceRef.current || typeof road.snappedLat !== 'number' || typeof road.snappedLng !== 'number') {
      return;
    }
    skipNextRoadFetchRef.current = true;
    placeOrMoveMarker(mapInstanceRef.current, road.snappedLat, road.snappedLng, { openPopup: true });
    if (markerRef.current) {
      markerRef.current.bindPopup(`${road.name} (${road.tierShort})`).openPopup();
    }
  };

  const handleConfirm = () => {
    if (selectedCoords) {
      onConfirm({
        ...selectedCoords,
        accuracy: selectedCoords.accuracy || 5,
        source: 'map',
        selectedRoad: selectedRoad || null
      });
      onClose();
    }
  };

  if (!isOpen) return null;

  const modalContent = (
    <div className="map-picker-backdrop" onClick={onClose}>
      <div className="map-picker-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="map-picker-header">
          <div className="map-picker-header__text">
            <h3 className="map-picker-title">
              <MapPin size={18} className="map-picker-title-icon" />
              <span>{t('mapPickerTitle')}</span>
            </h3>
            <p className="map-picker-subtitle">{t('mapPickerSubtitle')}</p>
          </div>
          <button
            type="button"
            className="map-picker-close-btn"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Close map"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search & Quick City Bar (not a <form>, prevents submitting outer ReportForm) */}
        <div className="map-picker-controls">
          <div className="map-picker-search" role="search">
            <Search size={16} className="map-search-icon" />
            <input
              type="text"
              className="map-search-input"
              placeholder={t('searchAddressPlaceholder')}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (searchError) setSearchError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSearch(e);
                }
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="map-search-clear"
                onClick={() => {
                  setSearchQuery('');
                  setSearchError(null);
                }}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
            <button
              type="button"
              className="map-search-btn"
              onClick={handleSearch}
              disabled={isSearching || !searchQuery.trim()}
            >
              {isSearching ? <Loader2 size={14} className="icon-spin" /> : 'Search'}
            </button>
          </div>

          {/* Popular City Chips */}
          <div className="map-city-chips">
            {POPULAR_CITIES.map((c) => (
              <button
                key={c.name}
                type="button"
                className="map-city-chip"
                onClick={() => handleSelectCity(c)}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {searchError && (
          <div className="map-search-error">
            <span>{searchError}</span>
          </div>
        )}

        {/* Map Viewport */}
        <div className="map-picker-viewport-container">
          <div ref={mapContainerRef} className="map-picker-viewport" />

          {/* Floating Map Actions (GPS Locate Me, Zoom) */}
          <div className="map-floating-controls">
            <button
              type="button"
              className="map-float-btn"
              onClick={handleLocateMe}
              disabled={locatingUser}
              title="Locate my GPS position"
            >
              <Crosshair size={18} className={locatingUser ? 'icon-spin' : ''} />
            </button>
            <button
              type="button"
              className="map-float-btn"
              onClick={() => mapInstanceRef.current?.zoomIn()}
              title="Zoom In"
            >
              <ZoomIn size={18} />
            </button>
            <button
              type="button"
              className="map-float-btn"
              onClick={() => mapInstanceRef.current?.zoomOut()}
              title="Zoom Out"
            >
              <ZoomOut size={18} />
            </button>
          </div>

          {/* Overlay Helper Instruction */}
          {!selectedCoords && (
            <div className="map-click-hint-badge">
              <MapPin size={14} />
              <span>Tap anywhere on the map to drop pin</span>
            </div>
          )}
        </div>

        {/* Chauraha / Intersection Road-Snapping Bar */}
        {selectedCoords && (loadingRoads || nearbyRoads.length > 0) && (
          <div className="map-road-snap-bar">
            <span className="map-road-snap-label">
              {loadingRoads
                ? 'Detecting intersecting roads...'
                : nearbyRoads.length > 1
                ? 'At crossing? Tap exact road:'
                : 'Snapped road:'}
            </span>
            <div className="map-road-chips">
              {nearbyRoads.map((road) => {
                const active = selectedRoad?.id === road.id;
                return (
                  <button
                    key={road.id}
                    type="button"
                    className={`map-road-chip ${active ? 'map-road-chip--active' : ''}`}
                    onClick={() => handleSelectRoadChip(road)}
                    title={`Snap pin to ${road.name} (~${road.distanceMeters}m)`}
                  >
                    <span className={`road-tier-pill road-tier-pill--${road.roadTier}`}>
                      {road.tierShort}
                    </span>
                    <span className="map-road-chip__name">{road.name}</span>
                    <span className="map-road-chip__dist">{road.distanceMeters}m</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer with Selected Coordinates & Action */}
        <div className="map-picker-footer">
          <div className="map-picker-footer__coords">
            {selectedCoords ? (
              <>
                <span className="coords-label">{t('gpsLocation')}:</span>
                <span className="coords-values">
                  <strong>{selectedCoords.latitude.toFixed(6)}° N</strong>,{' '}
                  <strong>{selectedCoords.longitude.toFixed(6)}° E</strong>
                </span>
              </>
            ) : (
              <span className="coords-placeholder">No pin placed yet. Tap map to select.</span>
            )}
          </div>

          <div className="map-picker-footer__actions">
            <button
              type="button"
              className="map-cancel-btn"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="map-confirm-btn"
              onClick={handleConfirm}
              disabled={!selectedCoords}
            >
              <Check size={16} />
              <span>{t('confirmLocationBtn')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
