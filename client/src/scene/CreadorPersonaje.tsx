import { useState } from 'react';
import { Dices, ImagePlus, RotateCw } from 'lucide-react';
import type {
  CharacterAppearance,
  CharacterBody,
  CharacterExpression,
  CharacterExtra,
  CharacterHandItem,
  CharacterOutfit,
  CharacterPalette,
} from '@dnd/shared';
import { Boton } from '../ui/Boton.js';
import { Avatar3DPreview } from './Avatar3DPreview.js';
import { AvatarSprite, CHARACTER_PALETTES } from './AvatarSprite.js';
import { SubirCaraModal } from './SubirCaraModal.js';

const BODIES: Array<{ id: CharacterBody; label: string }> = [
  { id: 'humano', label: 'Humano' },
  { id: 'enano', label: 'Enano' },
  { id: 'elfo', label: 'Elfo' },
  { id: 'mediano', label: 'Mediano' },
  { id: 'orco', label: 'Orco' },
  { id: 'tiefling', label: 'Tiefling' },
];

const OUTFITS: Array<{ id: CharacterOutfit; label: string }> = [
  { id: 'guerrero', label: 'Guerrero' },
  { id: 'mago', label: 'Mago' },
  { id: 'bardo', label: 'Bardo' },
  { id: 'picaro', label: 'Pícaro' },
  { id: 'clerigo', label: 'Clérigo' },
  { id: 'barbaro', label: 'Bárbaro' },
  { id: 'tabernero', label: 'Tabernero' },
  { id: 'trovador', label: 'Trovador' },
];

const EXTRAS: Array<{ id: CharacterExtra; label: string }> = [
  { id: 'ninguno', label: 'Ninguno' },
  { id: 'sombrero', label: 'Sombrero' },
  { id: 'barba', label: 'Barba' },
  { id: 'cuernos', label: 'Cuernos' },
  { id: 'trenza', label: 'Trenza' },
  { id: 'corona', label: 'Corona' },
];

const HAND_ITEMS: Array<{ id: CharacterHandItem; label: string }> = [
  { id: 'jarra', label: 'Jarra' },
  { id: 'espada', label: 'Espada' },
  { id: 'baston', label: 'Bastón' },
  { id: 'laud', label: 'Laúd' },
  { id: 'libro', label: 'Libro' },
  { id: 'daga', label: 'Daga' },
];

const EXPRESSIONS: Array<{ id: CharacterExpression; label: string }> = [
  { id: 'alegre', label: 'Alegre' },
  { id: 'serio', label: 'Serio' },
  { id: 'picaro', label: 'Pícaro' },
  { id: 'sorprendido', label: 'Sorprendido' },
];

const PALETTE_KEYS = Object.keys(CHARACTER_PALETTES) as CharacterPalette[];

export function createRandomAppearance(): CharacterAppearance {
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
  return {
    body: pick(BODIES).id,
    outfit: pick(OUTFITS).id,
    palette: pick(PALETTE_KEYS),
    extra: pick(EXTRAS).id,
    handItem: pick(HAND_ITEMS).id,
    expression: pick(EXPRESSIONS).id,
  };
}

interface CreadorPersonajeProps {
  appearance: CharacterAppearance;
  facePhotoDataUrl: string | null;
  photosDisabled?: boolean;
  duplicateWarning?: boolean;
  onChangeAppearance: (next: CharacterAppearance) => void;
  onChangePhoto: (dataUrl: string | null) => Promise<void> | void;
}

export function CreadorPersonaje({
  appearance,
  facePhotoDataUrl,
  photosDisabled = false,
  duplicateWarning = false,
  onChangeAppearance,
  onChangePhoto,
}: CreadorPersonajeProps) {
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');

  const patch = (partial: Partial<CharacterAppearance>) =>
    onChangeAppearance({ ...appearance, ...partial });

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-12 items-center">
        {/* Live 3D Miniature Preview (Three.js) */}
        <div className="sm:col-span-5 relative flex flex-col items-center justify-center rounded-[6px] border border-[var(--tinta)] bg-[#261A12] p-3">
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
            title="Cambiar entre vista 3D y 2D"
            className="absolute top-2 right-2 z-10 rounded-[4px] border border-[rgba(233,221,192,0.35)] bg-[rgba(20,13,9,0.75)] px-1.5 py-0.5 font-ui text-[10px] font-bold uppercase text-[var(--pergamino)] hover:bg-[#3A271B] cursor-pointer"
          >
            {viewMode === '3d' ? '3D' : '2D'}
          </button>

          {viewMode === '3d' ? (
            <>
              <Avatar3DPreview
                appearance={appearance}
                facePhotoDataUrl={photosDisabled ? null : facePhotoDataUrl}
                className="w-full h-44"
              />
              <span className="inline-flex items-center gap-1 font-ui text-[11px] text-[var(--pergamino-2)] mb-1">
                <RotateCw className="w-3 h-3" /> Arrastra para girar 360°
              </span>
            </>
          ) : (
            <AvatarSprite
              appearance={appearance}
              facePhotoDataUrl={photosDisabled ? null : facePhotoDataUrl}
              uniqueClipId="creator-live"
              className="w-28 h-36 my-4"
            />
          )}

          <div className="mt-1 flex flex-wrap justify-center gap-1.5">
            <Boton
              variante="laton"
              tamano="sm"
              onClick={() => onChangeAppearance(createRandomAppearance())}
            >
              <Dices className="w-3.5 h-3.5" /> Aleatorio
            </Boton>
            {!photosDisabled && (
              <Boton
                variante="secundario"
                tamano="sm"
                onClick={() => setPhotoModalOpen(true)}
              >
                <ImagePlus className="w-3.5 h-3.5" /> {facePhotoDataUrl ? 'Cambiar cara' : 'Subir cara'}
              </Boton>
            )}
          </div>
        </div>

        {/* Selectors */}
        <div className="sm:col-span-7 grid grid-cols-2 gap-2 text-xs">
          <label className="space-y-1">
            <span className="font-ui font-bold text-[var(--tinta)]">Cuerpo</span>
            <select
              value={appearance.body}
              onChange={(e) => patch({ body: e.target.value as CharacterBody })}
              className="w-full min-h-[36px] rounded-[4px] border border-[var(--tinta)] bg-[#F5EDD9] px-2 text-[var(--tinta)]"
            >
              {BODIES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-ui font-bold text-[var(--tinta)]">Clase / Atuendo</span>
            <select
              value={appearance.outfit}
              onChange={(e) => patch({ outfit: e.target.value as CharacterOutfit })}
              className="w-full min-h-[36px] rounded-[4px] border border-[var(--tinta)] bg-[#F5EDD9] px-2 text-[var(--tinta)]"
            >
              {OUTFITS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-ui font-bold text-[var(--tinta)]">Extra cabeza</span>
            <select
              value={appearance.extra}
              onChange={(e) => patch({ extra: e.target.value as CharacterExtra })}
              className="w-full min-h-[36px] rounded-[4px] border border-[var(--tinta)] bg-[#F5EDD9] px-2 text-[var(--tinta)]"
            >
              {EXTRAS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-ui font-bold text-[var(--tinta)]">Accesorio mano</span>
            <select
              value={appearance.handItem}
              onChange={(e) => patch({ handItem: e.target.value as CharacterHandItem })}
              className="w-full min-h-[36px] rounded-[4px] border border-[var(--tinta)] bg-[#F5EDD9] px-2 text-[var(--tinta)]"
            >
              {HAND_ITEMS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 col-span-2">
            <span className="font-ui font-bold text-[var(--tinta)]">Expresión (sin foto)</span>
            <select
              value={appearance.expression}
              onChange={(e) => patch({ expression: e.target.value as CharacterExpression })}
              className="w-full min-h-[36px] rounded-[4px] border border-[var(--tinta)] bg-[#F5EDD9] px-2 text-[var(--tinta)]"
            >
              {EXPRESSIONS.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.label}
                </option>
              ))}
            </select>
          </label>

          <div className="col-span-2 space-y-1">
            <span className="font-ui font-bold text-[var(--tinta)]">Paleta de ropa</span>
            <div className="flex flex-wrap gap-1.5">
              {PALETTE_KEYS.map((key) => {
                const p = CHARACTER_PALETTES[key];
                const active = appearance.palette === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => patch({ palette: key })}
                    title={p.label}
                    aria-label={`Paleta ${p.label}`}
                    style={{ backgroundColor: p.primary }}
                    className={[
                      'w-7 h-7 rounded-full border-2 cursor-pointer',
                      active ? 'border-[var(--laton)] ring-2 ring-[var(--tinta)]' : 'border-[var(--tinta)]',
                    ].join(' ')}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {duplicateWarning && (
        <p className="font-ui text-xs font-semibold text-[var(--sello)]">
          Otro jugador usa la misma combinación de cuerpo, clase y paleta. Te sugerimos variar un detalle.
        </p>
      )}

      <SubirCaraModal
        open={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        appearance={appearance}
        currentPhoto={facePhotoDataUrl}
        onConfirmPhoto={onChangePhoto}
      />
    </div>
  );
}
