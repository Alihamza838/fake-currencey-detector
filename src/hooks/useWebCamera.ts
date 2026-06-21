import { useState, useEffect, useRef, useCallback } from 'react';
import { CameraPermissionStatus } from '../types/scanner';

export function useWebCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraPermissionStatus>('PENDING');
  const [error, setError] = useState<string | null>(null);
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [hasTorchCapability, setHasTorchCapability] = useState(false);

  const activeStreamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((track: { stop: () => void; }) => {
        track.stop();
      });
      activeStreamRef.current = null;
      setStream(null);
      setIsTorchOn(false);
    }
  }, []);

  const startCamera = useCallback(async () => {
    // Stop any existing stream before opening a new one
    stopCamera();
    setStatus('PENDING');
    setError(null);

    const constraints: MediaStreamConstraints = {
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    };

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Web camera API is not supported in this browser environment.');
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      activeStreamRef.current = mediaStream;
      setStream(mediaStream);
      setStatus('GRANTED');

      // Check for torch capability from the video track
      const videoTrack = mediaStream.getVideoTracks()[0];
      if (videoTrack) {
        // Some older browsers might not support getCapabilities
        if (typeof videoTrack.getCapabilities === 'function') {
          const caps = videoTrack.getCapabilities() as any;
          if (caps && caps.torch) {
            setHasTorchCapability(true);
          } else {
            setHasTorchCapability(false);
          }
        } else {
          setHasTorchCapability(false);
        }
      }
    } catch (err: any) {
      console.warn('Error accessing user media:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setStatus('DENIED');
        setError('Camera permission was denied. Please allow camera access in your settings to scan currency.');
      } else {
        setStatus('NOT_SUPPORTED');
        setError(err.message || 'Could not access the system camera.');
      }
    }
  }, [stopCamera]);

  const toggleTorch = useCallback(async () => {
    if (!activeStreamRef.current) return;
    const videoTrack = activeStreamRef.current.getVideoTracks()[0];
    if (!videoTrack) return;

    try {
      const nextTorchState = !isTorchOn;
      // Also write constraints to native tracks if supported
      if (typeof videoTrack.getCapabilities === 'function') {
        const caps = videoTrack.getCapabilities() as any;
        if (caps && caps.torch) {
          await videoTrack.applyConstraints({
            advanced: [{ torch: nextTorchState } as any],
          });
        }
      }
      setIsTorchOn(nextTorchState);
    } catch (err) {
      console.error('Failed to toggle camera hardware torch:', err);
      // Fallback: toggle state locally so UV simulation still glows visually even if physical torch fails
      setIsTorchOn((prev: any) => !prev);
    }
  }, [isTorchOn]);

  useEffect(() => {
    // Auto start camera on hook mount
    startCamera();

    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  return {
    stream,
    status,
    error,
    isTorchOn,
    hasTorchCapability,
    toggleTorch,
    startCamera,
    stopCamera,
  };
}
