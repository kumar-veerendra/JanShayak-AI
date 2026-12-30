import { useState, useCallback, useEffect, useRef } from 'react';
import { reverseGeocodeClient } from '../services/reverseGeocode.service';
import { fetchNearbyRoads } from '../services/roadSnap.service';

export function useLocation(initialCoordinates = null, initialAddress = '') {
  const [coordinates, setCoordinates] = useState(initialCoordinates);
  const [address, setAddress] = useState(initialAddress);
  const [addressDetails, setAddressDetails] = useState({ city: '', state: '', postcode: '' });
  const [nearbyRoads, setNearbyRoads] = useState([]);
  const [selectedRoad, setSelectedRoad] = useState(initialCoordinates?.selectedRoad || null);
  const [loadingRoads, setLoadingRoads] = useState(false);
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const manualRoadOverrideRef = useRef(initialCoordinates?.selectedRoad || null);

  // Auto-reverse geocode + Overpass intersection road detection whenever coordinates change
  useEffect(() => {
    let isCancelled = false;
    if (coordinates?.latitude && coordinates?.longitude) {
      setLoadingAddress(true);
      reverseGeocodeClient(coordinates.latitude, coordinates.longitude)
        .then((res) => {
          if (!isCancelled) {
            setAddress(res.formattedAddress);
            setAddressDetails({
              city: res.city || '',
              state: res.state || '',
              postcode: res.postcode || ''
            });
            setLoadingAddress(false);
          }
        })
        .catch(() => {
          if (!isCancelled) {
            setAddress(`Coordinates: ${coordinates.latitude.toFixed(5)}° N, ${coordinates.longitude.toFixed(5)}° E`);
            setAddressDetails({ city: '', state: '', postcode: '' });
            setLoadingAddress(false);
          }
        });

      setLoadingRoads(true);
      fetchNearbyRoads(coordinates.latitude, coordinates.longitude, 75)
        .then((roads) => {
          if (isCancelled) return;
          setNearbyRoads(roads);
          if (manualRoadOverrideRef.current) {
            // Keep the road explicitly chosen by user in MapPickerModal / road chip
            const match = roads.find((r) => r.name === manualRoadOverrideRef.current.name);
            setSelectedRoad(match || manualRoadOverrideRef.current);
            manualRoadOverrideRef.current = null;
          } else {
            setSelectedRoad(roads[0] || null);
          }
          setLoadingRoads(false);
        })
        .catch(() => {
          if (!isCancelled) {
            setNearbyRoads([]);
            setLoadingRoads(false);
          }
        });
    } else {
      setAddress('');
      setAddressDetails({ city: '', state: '', postcode: '' });
      setNearbyRoads([]);
      setSelectedRoad(null);
      setLoadingAddress(false);
      setLoadingRoads(false);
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
      if (coords.selectedRoad) {
        manualRoadOverrideRef.current = coords.selectedRoad;
        setSelectedRoad(coords.selectedRoad);
      } else {
        manualRoadOverrideRef.current = null;
      }
      setCoordinates({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy || 5,
        source: coords.source || 'map'
      });
      setError(null);
    }
  }, []);

  const selectIntersectionRoad = useCallback((road) => {
    if (!road) return;
    manualRoadOverrideRef.current = road;
    setSelectedRoad(road);
    if (typeof road.snappedLat === 'number' && typeof road.snappedLng === 'number') {
      setCoordinates((prev) => ({
        latitude: road.snappedLat,
        longitude: road.snappedLng,
        accuracy: 5,
        source: prev?.source || 'road_snap'
      }));
    }
  }, []);

  const clearLocation = useCallback(() => {
    manualRoadOverrideRef.current = null;
    setCoordinates(null);
    setAddress('');
    setAddressDetails({ city: '', state: '', postcode: '' });
    setNearbyRoads([]);
    setSelectedRoad(null);
    setError(null);
  }, []);

  return {
    coordinates,
    address,
    addressDetails,
    nearbyRoads,
    selectedRoad,
    loadingRoads,
    loadingAddress,
    loading,
    error,
    detectLocation,
    setManualLocation,
    selectIntersectionRoad,
    clearLocation
  };
}
