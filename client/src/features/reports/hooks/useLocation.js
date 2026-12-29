import { useState, useCallback, useEffect } from 'react';
import { reverseGeocodeClient } from '../services/reverseGeocode.service';

export function useLocation(initialCoordinates = null, initialAddress = '') {
  const [coordinates, setCoordinates] = useState(initialCoordinates);
  const [address, setAddress] = useState(initialAddress);
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Auto-reverse geocode whenever coordinates change
  useEffect(() => {
    let isCancelled = false;
    if (coordinates?.latitude && coordinates?.longitude) {
      setLoadingAddress(true);
      reverseGeocodeClient(coordinates.latitude, coordinates.longitude)
        .then((res) => {
          if (!isCancelled) {
            setAddress(res.formattedAddress);
            setLoadingAddress(false);
          }
        })
        .catch(() => {
          if (!isCancelled) {
            setAddress(`Coordinates: ${coordinates.latitude.toFixed(5)}° N, ${coordinates.longitude.toFixed(5)}° E`);
            setLoadingAddress(false);
          }
        });
    } else {
      setAddress('');
      setLoadingAddress(false);
    }

    return () => {
      isCancelled = true;
    };
  }, [coordinates?.latitude, coordinates?.longitude]);

  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Please use a modern mobile or desktop browser.');
      return;
    }

    setLoading(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoordinates({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          source: 'gps'
        });
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        switch (err.code) {
          case err.PERMISSION_DENIED:
            setError('Location access was denied. Please allow location permissions in your browser to tag the issue location accurately.');
            break;
          case err.POSITION_UNAVAILABLE:
            setError('Location information is currently unavailable. Please check your GPS / device settings.');
            break;
          case err.TIMEOUT:
            setError('Location request timed out. Please try detecting your location again.');
            break;
          default:
            setError('An error occurred while detecting your location.');
            break;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  }, []);

  const setManualLocation = useCallback((coords) => {
    if (coords && typeof coords.latitude === 'number' && typeof coords.longitude === 'number') {
      setCoordinates({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy || 5,
        source: coords.source || 'map'
      });
      setError(null);
    }
  }, []);

  const clearLocation = useCallback(() => {
    setCoordinates(null);
    setAddress('');
    setError(null);
  }, []);

  return {
    coordinates,
    address,
    loadingAddress,
    loading,
    error,
    detectLocation,
    setManualLocation,
    clearLocation
  };
}
