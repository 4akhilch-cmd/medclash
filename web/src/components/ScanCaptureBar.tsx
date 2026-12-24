// Photo upload, laptop webcam capture, and glare tip controls inside the strip scanner.
import { Camera, UploadSimple, VideoCamera } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import type { ScanStrings } from '../i18n/scan';

interface ScanCaptureBarProps {
  busy: boolean;
  copy: ScanStrings;
  onImageReady: (url: string) => void;
  onError: (msg: string) => void;
}

export function ScanCaptureBar({ busy, copy, onImageReady, onError }: ScanCaptureBarProps) {
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    onImageReady(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleStartCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onError(copy.webcamError);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        void videoRef.current.play();
      });
    } catch {
      onError(copy.webcamError);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopCamera();
    onImageReady(canvas.toDataURL('image/png'));
  };

  return (
    <>
      <div className="scanner-actions-row">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          aria-label={copy.uploadPhoto}
          className="sr-only-input"
          onChange={handleFileChange}
        />
        <button
          type="button"
          className="scanner-primary-btn"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          <UploadSimple size={17} weight="duotone" aria-hidden="true" />
          {copy.uploadPhoto}
        </button>
        <button
          type="button"
          className="scanner-secondary-btn"
          disabled={busy}
          onClick={cameraActive ? stopCamera : () => void handleStartCamera()}
        >
          <VideoCamera size={17} weight="duotone" aria-hidden="true" />
          {cameraActive ? copy.stopWebcam : copy.useWebcam}
        </button>
      </div>

      <p className="scanner-capture-tip">{copy.captureTip}</p>

      {cameraActive && (
        <div className="webcam-box">
          <video ref={videoRef} playsInline muted className="webcam-video" />
          <button
            type="button"
            className="scanner-primary-btn webcam-capture-btn"
            onClick={handleCaptureFrame}
          >
            <Camera size={17} weight="duotone" aria-hidden="true" />
            {copy.capturePhoto}
          </button>
        </div>
      )}
    </>
  );
}
