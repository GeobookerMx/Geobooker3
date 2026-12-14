import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

/**
 * Privacy-first geolocation hook for DeliApp couriers (Capacitor native + Web fallback).
 * Never auto-prompts on mount: requires explicit courier consent/tap after reading disclosure.
 */
export function useCourierLocation() {
  const [tracking, setTracking] = useState(false);
  const [coords, setCoords] = useState(null);
  const [error, setError] = useState('');
  const watchIdRef = useRef(null);

  const stopTracking = useCallback(async () => {
    const id = watchIdRef.current;
    watchIdRef.current = null;
    setTracking(false);
    if (id === null || id === undefined) return;

    try {
      if (Capacitor.isNativePlatform()) {
        await Geolocation.clearWatch({ id });
      } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(id);
      }
    } catch {
      // Ignore cleanup errors
    }
  }, []);

  const startTracking = useCallback(async () => {
    setError('');
    try {
      if (Capacitor.isNativePlatform()) {
        const perm = await Geolocation.requestPermissions();
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          setError('Permiso de ubicación denegado. Puedes activarlo en Ajustes del teléfono.');
          return;
        }
        const current = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
        setCoords({
          lat: current.coords.latitude,
          lng: current.coords.longitude,
          accuracy: Math.round(current.coords.accuracy || 0),
          updatedAt: Date.now()
        });
        setTracking(true);
        watchIdRef.current = await Geolocation.watchPosition(
          { enableHighAccuracy: true },
          (pos, err) => {
            if (err) {
              setError('No se pudo actualizar tu señal GPS.');
              return;
            }
            if (pos?.coords) {
              setCoords({
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
                accuracy: Math.round(pos.coords.accuracy || 0),
                updatedAt: Date.now()
              });
            }
          }
        );
      } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
        setTracking(true);
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            setCoords({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: Math.round(pos.coords.accuracy || 0),
              updatedAt: Date.now()
            });
          },
          () => {
            setError('No se pudo obtener la ubicación en el navegador. Verifica el permiso.');
            setTracking(false);
          },
          { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
        );
      } else {
        setError('Este dispositivo no soporta geolocalización.');
      }
    } catch (e) {
      setError(e?.message || 'Error al activar ubicación GPS.');
      setTracking(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, [stopTracking]);

  return { tracking, coords, error, startTracking, stopTracking };
}
