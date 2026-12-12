import { useEffect, useRef, useState } from 'react';
import { Camera, Upload, Trash2 } from 'lucide-react';
import type { CharacterAppearance } from '@dnd/shared';
import { Boton } from '../ui/Boton.js';
import { Modal } from '../ui/Modal.js';
import { AvatarSprite } from './AvatarSprite.js';

interface SubirCaraModalProps {
  open: boolean;
  onClose: () => void;
  appearance: CharacterAppearance;
  currentPhoto: string | null;
  onConfirmPhoto: (dataUrl: string | null) => Promise<void> | void;
}

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export function SubirCaraModal({
  open,
  onClose,
  appearance,
  currentPhoto,
  onConfirmPhoto,
}: SubirCaraModalProps) {
  const [sourceUrl, setSourceUrl] = useState<string | null>(currentPhoto);
  const [zoom, setZoom] = useState(1.1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewWebp, setPreviewWebp] = useState<string | null>(currentPhoto);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) stopCamera();
  }, [open]);

  // Re-render 256x256 WebP (which strips all EXIF metadata!) whenever crop changes
  useEffect(() => {
    if (!sourceUrl) {
      setPreviewWebp(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, 256, 256);
      const scale = Math.max(256 / img.width, 256 / img.height) * zoom;
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const dx = (256 - drawW) / 2 + pan.x * 1.2;
      const dy = (256 - drawH) / 2 + pan.y * 1.2;
      ctx.drawImage(img, dx, dy, drawW, drawH);

      const webp = canvas.toDataURL('image/webp', 0.82);
      setPreviewWebp(webp);
    };
    img.src = sourceUrl;
  }, [sourceUrl, zoom, pan]);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Solo se permiten imágenes PNG, JPEG o WebP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('La imagen supera el máximo de 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSourceUrl(String(reader.result));
      setZoom(1.1);
      setPan({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
  };

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 50);
    } catch {
      setError('No se pudo acceder a la cámara.');
    }
  };

  const captureCamera = () => {
    const video = videoRef.current;
    if (!video) return;
    const c = document.createElement('canvas');
    c.width = video.videoWidth || 320;
    c.height = video.videoHeight || 320;
    c.getContext('2d')?.drawImage(video, 0, 0, c.width, c.height);
    setSourceUrl(c.toDataURL('image/png'));
    stopCamera();
  };

  return (
    <Modal open={open} onClose={onClose} title="Subir cara para tu personaje" maxWidthClass="max-w-xl">
      <div className="space-y-4 text-sm text-[var(--tinta)]">
        {/* Upload / Camera controls */}
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex items-center gap-2 rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino-2)] px-3 py-2 font-ui text-sm font-semibold cursor-pointer hover:bg-[#D1BF95]">
            <Upload className="w-4 h-4" /> Elegir imagen
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>

          {!cameraActive ? (
            <Boton variante="secundario" tamano="sm" onClick={startCamera}>
              <Camera className="w-4 h-4" /> Usar cámara
            </Boton>
          ) : (
            <Boton variante="primario" tamano="sm" onClick={captureCamera}>
              Tomar foto
            </Boton>
          )}

          {sourceUrl && (
            <Boton
              variante="peligro"
              tamano="sm"
              onClick={() => {
                setSourceUrl(null);
                setPreviewWebp(null);
              }}
            >
              <Trash2 className="w-4 h-4" /> Sin foto
            </Boton>
          )}
        </div>

        {error && (
          <p role="alert" className="font-ui text-xs font-semibold text-[var(--sello)]">
            {error}
          </p>
        )}

        {cameraActive && (
          <div className="rounded-[6px] overflow-hidden border border-[var(--tinta)] bg-black">
            <video ref={videoRef} className="w-full max-h-56 object-cover" playsInline muted />
          </div>
        )}

        {/* Interactive Circular Cropper + Live Character Preview */}
        <div className="grid gap-4 sm:grid-cols-2 items-center">
          <div className="space-y-2">
            <div className="font-ui text-xs font-bold uppercase text-[var(--tinta-suave)]">
              Recorte (arrastra y haz zoom)
            </div>
            <div
              onPointerDown={(e) => {
                if (!sourceUrl) return;
                setDragging(true);
                dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
              }}
              onPointerMove={(e) => {
                if (!dragging) return;
                setPan({
                  x: Math.max(-80, Math.min(80, dragStart.current.panX + (e.clientX - dragStart.current.x))),
                  y: Math.max(-80, Math.min(80, dragStart.current.panY + (e.clientY - dragStart.current.y))),
                });
              }}
              onPointerUp={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
              className="relative mx-auto w-44 h-44 rounded-full border-2 border-[var(--laton)] bg-[var(--pergamino-2)] overflow-hidden cursor-grab active:cursor-grabbing flex items-center justify-center select-none"
            >
              {previewWebp ? (
                <img
                  src={previewWebp}
                  alt="Vista previa recortada"
                  draggable={false}
                  className="w-full h-full object-cover pointer-events-none"
                />
              ) : (
                <span className="font-ui text-xs text-[var(--tinta-suave)] px-4 text-center">
                  Sube una imagen PNG/JPG/WebP (máx. 3 MB)
                </span>
              )}
            </div>

            {sourceUrl && (
              <label className="block font-ui text-xs text-[var(--tinta-suave)]">
                Zoom: {zoom.toFixed(1)}×
                <input
                  type="range"
                  min={1}
                  max={2.6}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[var(--bosque)]"
                />
              </label>
            )}
          </div>

          <div className="flex flex-col items-center justify-center rounded-[6px] border border-[rgba(42,30,20,0.25)] bg-[#2B1D14] p-4">
            <span className="font-ui text-xs text-[var(--pergamino-2)] mb-1">
              Vista en tu personaje
            </span>
            <AvatarSprite
              appearance={appearance}
              facePhotoDataUrl={previewWebp}
              uniqueClipId="crop-preview"
              className="w-32 h-36"
            />
          </div>
        </div>

        {/* Mandatory Privacy Consent */}
        <label className="flex items-start gap-2.5 rounded-[4px] border border-[rgba(42,30,20,0.25)] bg-[var(--pergamino-2)] p-3 cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[var(--bosque)]"
          />
          <span className="text-xs leading-snug text-[var(--tinta)]">
            <strong>Privacidad:</strong> Tu imagen se recorta a 256×256 WebP sin metadatos EXIF, solo la verán los jugadores de esta sala en memoria y se borra al terminar la partida.
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-[rgba(42,30,20,0.2)]">
          <Boton variante="secundario" onClick={onClose}>
            Cancelar
          </Boton>
          <Boton
            variante="primario"
            disabled={Boolean(previewWebp) && !consent}
            onClick={async () => {
              await onConfirmPhoto(previewWebp);
              onClose();
            }}
          >
            Confirmar cara
          </Boton>
        </div>
      </div>
    </Modal>
  );
}
