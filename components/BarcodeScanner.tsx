'use client';

import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Camera, X, Loader2, ScanLine } from 'lucide-react';

interface Props {
  onScan: (text: string) => void;
  onClose: () => void;
}

export default function BarcodeScanner({ onScan, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera not supported on this device.');
        }

        // Prefer back camera on mobile
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        });
        if (cancelled || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const reader = new BrowserMultiFormatReader();
        readerRef.current = reader;
        setStarting(false);

        await reader.decodeFromVideoElement(videoRef.current, (result, err) => {
          if (result && !cancelled) {
            onScan(result.getText());
          }
          // ignore err — fires constantly while no barcode visible
        });
      } catch (e: any) {
        if (cancelled) return;
        const msg = e?.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow it in your browser settings.'
          : e?.name === 'NotFoundError'
          ? 'No camera found on this device.'
          : String(e?.message ?? e);
        setError(msg);
        setStarting(false);
      }
    })();

    return () => {
      cancelled = true;
      // @ts-expect-error reset exists on the reader
      readerRef.current?.reset?.();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onScan]);

  return (
    <div className="fixed inset-0 z-[70] bg-black/95 flex flex-col animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between p-4">
        <div className="flex items-center gap-2 text-white">
          <Camera className="h-5 w-5" />
          <span className="font-semibold">Scan Barcode</span>
        </div>
        <button onClick={onClose} className="text-white/80 hover:text-white p-2">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Camera viewfinder */}
      <div className="flex-1 relative overflow-hidden flex items-center justify-center">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Scanning overlay frame */}
        <div className="relative z-10 w-80 max-w-[80vw] aspect-[3/2]">
          <div className="absolute inset-0 border-2 border-white/30 rounded-2xl" />
          {/* Animated scan line */}
          <div className="absolute inset-x-4 top-1/2 h-0.5 bg-gradient-to-r from-transparent via-dc-blue to-transparent shadow-glow-blue" />
          {/* Corner markers */}
          <span className="absolute top-0 left-0 w-6 h-6 border-l-2 border-t-2 border-dc-blue rounded-tl-2xl" />
          <span className="absolute top-0 right-0 w-6 h-6 border-r-2 border-t-2 border-dc-blue rounded-tr-2xl" />
          <span className="absolute bottom-0 left-0 w-6 h-6 border-l-2 border-b-2 border-dc-blue rounded-bl-2xl" />
          <span className="absolute bottom-0 right-0 w-6 h-6 border-r-2 border-b-2 border-dc-blue rounded-br-2xl" />
        </div>

        {starting && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-20">
            <Loader2 className="h-8 w-8 text-white animate-spin" />
          </div>
        )}

        {error && (
          <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 z-20">
            <div className="card-elevated p-5 text-center">
              <p className="text-status-danger font-medium">{error}</p>
              <button onClick={onClose} className="btn-ghost mt-4">Close</button>
            </div>
          </div>
        )}
      </div>

      {/* Footer hint */}
      <div className="p-6 text-center">
        <p className="text-white/70 text-sm flex items-center justify-center gap-2">
          <ScanLine className="h-4 w-4" />
          Hold the barcode inside the frame
        </p>
        <p className="text-white/40 text-xs mt-1">EAN, UPC, Code 128, QR — all supported</p>
      </div>
    </div>
  );
}
