import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type {
  CharacterAppearance,
  GameVariants,
  PlayerColor,
  SceneTheme,
} from '@dnd/shared';
import { AvatarSprite } from '../../scene/AvatarSprite.js';
import {
  CreadorPersonaje,
  createRandomAppearance,
} from '../../scene/CreadorPersonaje.js';
import { PLAYER_TOKEN_META, type PublicRoomSnapshot } from '../../types/socket.js';
import { Boton } from '../../ui/Boton.js';

interface LobbyScreenProps {
  connected: boolean;
  room: PublicRoomSnapshot | null;
  playerId: string | null;
  onCreateRoom: (
    name: string,
    color: PlayerColor,
    appearance?: CharacterAppearance,
    initialPhoto?: string | null
  ) => Promise<{ ok: boolean; error?: string }>;
  onJoinRoom: (
    code: string,
    name: string,
    color: PlayerColor,
    appearance?: CharacterAppearance,
    initialPhoto?: string | null
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateVariants: (v: Partial<GameVariants>) => Promise<unknown>;
  onUpdateColor: (c: PlayerColor) => Promise<unknown>;
  onUpdateCharacter: (
    a: CharacterAppearance
  ) => Promise<{ ok: boolean; duplicateWarning?: boolean }>;
  onUploadFacePhoto: (dataUrl: string | null) => Promise<unknown>;
  onStartGame: () => Promise<unknown>;
  onLeaveRoom: () => void;
  onOpenRules: () => void;
}

const ALL_COLORS: PlayerColor[] = ['crimson', 'emerald', 'cobalt', 'amber', 'violet', 'teal'];

const SEAT_POSITIONS = [
  { left: '50%', top: '8%' },
  { left: '86%', top: '28%' },
  { left: '86%', top: '72%' },
  { left: '50%', top: '92%' },
  { left: '14%', top: '72%' },
  { left: '14%', top: '28%' },
];

export function LobbyScreen({
  connected,
  room,
  playerId,
  onCreateRoom,
  onJoinRoom,
  onUpdateVariants,
  onUpdateColor,
  onUpdateCharacter,
  onUploadFacePhoto,
  onStartGame,
  onLeaveRoom,
  onOpenRules,
}: LobbyScreenProps) {
  const [name, setName] = useState(() => localStorage.getItem('dnd_name') ?? '');
  const [codeChars, setCodeChars] = useState<string[]>(() => {
    const param = (new URLSearchParams(window.location.search).get('room') ?? '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 4);
    return [param[0] ?? '', param[1] ?? '', param[2] ?? '', param[3] ?? ''];
  });
  const [selectedColor, setSelectedColor] = useState<PlayerColor>('crimson');
  const [appearance, setAppearance] = useState<CharacterAppearance>(() => {
    try {
      const saved = localStorage.getItem('dnd_appearance');
      if (saved) return JSON.parse(saved) as CharacterAppearance;
    } catch {
      // ignore
    }
    return createRandomAppearance();
  });
  const [localPhoto, setLocalPhoto] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const codeRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (name.trim()) localStorage.setItem('dnd_name', name.trim());
  }, [name]);

  useEffect(() => {
    localStorage.setItem('dnd_appearance', JSON.stringify(appearance));
  }, [appearance]);

  const handleCopyInvite = async () => {
    if (!room) return;
    await navigator.clipboard.writeText(`${window.location.origin}?room=${room.code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreate = async () => {
    setCodeError(null);
    if (!name.trim()) {
      setNameError('Escribe tu nombre antes de crear una sala.');
      return;
    }
    setNameError(null);
    await onCreateRoom(name.trim(), selectedColor, appearance, localPhoto);
  };

  const handleJoin = async () => {
    const joinedCode = codeChars.join('').trim().toUpperCase();
    let hasErr = false;
    if (!name.trim()) {
      setNameError('Escribe tu nombre para sentarte a la mesa.');
      hasErr = true;
    } else {
      setNameError(null);
    }
    if (joinedCode.length < 4) {
      setCodeError('Introduce el código completo de 4 letras.');
      hasErr = true;
    } else {
      setCodeError(null);
    }
    if (hasErr) return;

    const res = await onJoinRoom(joinedCode, name.trim(), selectedColor, appearance, localPhoto);
    if (!res.ok && res.error) {
      setCodeError(res.error);
    }
  };

  const handleCodeBoxChange = (idx: number, raw: string) => {
    const cleaned = raw.toUpperCase().replace(/[^A-Z]/g, '');
    if (cleaned.length > 1) {
      const next = [...codeChars];
      for (let i = 0; i < 4; i++) next[i] = cleaned[i] ?? next[i];
      setCodeChars(next);
      setCodeError(null);
      codeRefs.current[Math.min(3, cleaned.length - 1)]?.focus();
      return;
    }
    const next = [...codeChars];
    next[idx] = cleaned;
    setCodeChars(next);
    setCodeError(null);
    if (cleaned && idx < 3) codeRefs.current[idx + 1]?.focus();
  };

  const handleCodeBoxKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !codeChars[idx] && idx > 0) {
      codeRefs.current[idx - 1]?.focus();
    } else if (e.key === 'Enter') {
      void handleJoin();
    }
  };

  // =========================================================================
  // SALA DE ESPERA (Waiting Room)
  // =========================================================================
  if (room) {
    const isHost = room.hostId === playerId;
    const v = room.variants;
    const canStart = isHost && room.players.length >= 2 && room.players.length <= 6;
    const myLobbyPlayer = room.players.find((p) => p.id === playerId);
    const currentAppearance = myLobbyPlayer?.appearance ?? appearance;
    const currentPhoto = myLobbyPlayer?.facePhotoDataUrl ?? null;

    return (
      <div className="surface-mesa min-h-dvh flex flex-col">
        <header className="h-12 border-b border-[var(--mesa-borde)] bg-[#22160F] px-4 flex items-center justify-between gap-3">
          <span className="font-titulo text-lg font-bold text-[var(--pergamino)]">
            Dungeons &amp; Drinks
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenRules}
              className="font-ui text-sm text-[var(--pergamino)] underline underline-offset-4 hover:text-[var(--laton)] cursor-pointer"
            >
              Cómo jugar
            </button>
            <Boton variante="fantasma" tamano="sm" onClick={onLeaveRoom}>
              Salir
            </Boton>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 grid gap-6 lg:grid-cols-12 items-start">
          {/* Left: Round Table + Character Customizer */}
          <section className="lg:col-span-7 surface-pergamino carta-fisica p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(42,30,20,0.2)] pb-4">
              <div>
                <div className="font-ui text-xs font-bold uppercase tracking-wider text-[var(--tinta-suave)]">
                  Código de sala
                </div>
                <div className="font-titulo text-4xl font-bold tracking-[0.18em] text-[var(--tinta)] tabular-nums">
                  {room.code}
                </div>
              </div>
              <Boton variante="secundario" onClick={handleCopyInvite}>
                {copied ? <Check className="w-4 h-4 text-[var(--bosque)]" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Enlace copiado' : 'Copiar enlace'}
              </Boton>
            </div>

            {/* Round wooden table with 6 seats showing illustrated characters */}
            <div className="relative mx-auto w-full max-w-[440px] aspect-square my-2">
              <div
                aria-hidden="true"
                className="absolute inset-[18%] rounded-full border-4 border-[var(--mesa-borde)] surface-mesa shadow-[0_4px_0_rgba(0,0,0,0.35)] flex flex-col items-center justify-center text-center p-4"
              >
                <span className="font-titulo text-lg text-[var(--pergamino)]">
                  Mesa de Taberna
                </span>
                <span className="font-ui text-xs text-[var(--pergamino-2)] tabular-nums mt-1">
                  {room.players.length} / 6 asientos
                </span>
              </div>

              {SEAT_POSITIONS.map((pos, idx) => {
                const player = room.players[idx];
                if (!player) {
                  return (
                    <div
                      key={idx}
                      style={{ left: pos.left, top: pos.top }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                    >
                      <div className="w-12 h-12 rounded-full border-2 border-dashed border-[rgba(42,30,20,0.4)] bg-[var(--pergamino-2)] flex items-center justify-center font-ui text-xs text-[var(--tinta-suave)]">
                        {idx + 1}
                      </div>
                      <span className="mt-1 font-ui text-xs text-[var(--tinta-suave)] whitespace-nowrap">
                        Silla libre
                      </span>
                    </div>
                  );
                }

                const meta = PLAYER_TOKEN_META[player.color];
                return (
                  <div
                    key={player.id}
                    style={{ left: pos.left, top: pos.top }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                  >
                    <AvatarSprite
                      appearance={player.appearance}
                      facePhotoDataUrl={player.facePhotoDataUrl}
                      uniqueClipId={`seat-${player.id}`}
                      className="w-16 h-18"
                    />
                    <span
                      style={{ borderBottom: `2px solid ${meta.hex}` }}
                      className="-mt-1 rounded-[4px] bg-[var(--pergamino)] border border-[rgba(42,30,20,0.3)] px-1.5 py-0.5 font-ui text-xs font-bold text-[var(--tinta)] whitespace-nowrap"
                    >
                      {meta.shape} {player.name}
                      {player.id === room.hostId ? ' (Anfitrión)' : player.id === playerId ? ' (Tú)' : ''}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Character Customizer & Emblem Color in Waiting Room */}
            <div className="border-t border-[rgba(42,30,20,0.2)] pt-4 space-y-3">
              <div className="font-ui text-xs font-bold uppercase tracking-wider text-[var(--tinta-suave)]">
                Tu personaje y peana
              </div>
              <CreadorPersonaje
                appearance={currentAppearance}
                facePhotoDataUrl={currentPhoto}
                photosDisabled={Boolean(v.disablePhotos)}
                duplicateWarning={duplicateWarning}
                onChangeAppearance={async (next) => {
                  setAppearance(next);
                  const res = await onUpdateCharacter(next);
                  setDuplicateWarning(Boolean(res.duplicateWarning));
                }}
                onChangePhoto={async (dataUrl) => {
                  setLocalPhoto(dataUrl);
                  await onUploadFacePhoto(dataUrl);
                }}
              />

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-ui text-xs font-bold text-[var(--tinta-suave)] mr-1">
                  Emblema peana:
                </span>
                {ALL_COLORS.map((c) => {
                  const meta = PLAYER_TOKEN_META[c];
                  const taken = room.players.some((p) => p.id !== playerId && p.color === c);
                  const mine = myLobbyPlayer?.color === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={taken}
                      onClick={() => onUpdateColor(c)}
                      title={taken ? `${meta.label} (ocupado)` : meta.label}
                      style={{ backgroundColor: meta.hex, color: meta.textHex }}
                      className={[
                        'w-8 h-8 rounded-full border-2 flex items-center justify-center font-ui text-xs font-bold cursor-pointer',
                        mine ? 'border-[var(--laton)] ring-2 ring-[var(--tinta)]' : 'border-[var(--tinta)]',
                        taken ? 'opacity-25 cursor-not-allowed' : '',
                      ].join(' ')}
                    >
                      {meta.shape}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right: Game Rules, Scene Theme & Start */}
          <section className="lg:col-span-5 surface-pergamino carta-fisica p-5 space-y-5">
            <div>
              <h2 className="font-titulo text-2xl font-bold text-[var(--tinta)]">
                Reglas y escenario
              </h2>
              <p className="text-sm text-[var(--tinta-suave)]">
                {isHost
                  ? 'Elige el escenario y las variantes antes de empezar.'
                  : 'Solo el anfitrión puede modificar estas opciones.'}
              </p>
            </div>

            <div className="space-y-3 text-sm">
              {/* Scene selector */}
              <div>
                <label className="block font-ui text-xs font-bold uppercase tracking-wider text-[var(--tinta)] mb-1">
                  Escenario de combate
                </label>
                <select
                  disabled={!isHost}
                  value={v.sceneTheme ?? 'bosque'}
                  onChange={(e) =>
                    onUpdateVariants({
                      sceneTheme: e.target.value as SceneTheme | 'azar',
                    })
                  }
                  className="w-full min-h-[40px] rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino-2)] px-3 text-sm text-[var(--tinta)]"
                >
                  <option value="bosque">Bosque encantado</option>
                  <option value="cueva">Cueva de cristal</option>
                  <option value="taberna">Taberna en ruinas</option>
                  <option value="azar">Al azar al empezar</option>
                </select>
              </div>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={v.drinkingMode}
                  onChange={(e) => onUpdateVariants({ drinkingMode: e.target.checked })}
                  className="mt-1 w-4 h-4 accent-[var(--bosque)]"
                />
                <div>
                  <div className="font-ui font-bold text-[var(--tinta)]">Modo Bebida</div>
                  <div className="text-sm text-[var(--tinta-suave)]">
                    Cada segmento de vida tiene color y símbolo de bebida.
                  </div>
                </div>
              </label>

              {v.drinkingMode && (
                <div className="rounded-[4px] border border-[rgba(42,30,20,0.3)] bg-[var(--pergamino-2)] p-3 space-y-2 text-xs">
                  <div className="grid grid-cols-3 gap-2">
                    {(['red', 'yellow', 'green'] as const).map((color) => (
                      <div key={color} className="space-y-1">
                        <div className="font-ui font-bold text-[var(--tinta)]">
                          {color === 'red' ? 'Chupito (C)' : color === 'yellow' ? 'Jarra (J)' : 'Vaso (V)'}
                        </div>
                        <input
                          type="text"
                          disabled={!isHost}
                          value={v.drinkConfig[color].drinkName}
                          onChange={(e) =>
                            onUpdateVariants({
                              drinkConfig: {
                                ...v.drinkConfig,
                                [color]: { ...v.drinkConfig[color], drinkName: e.target.value },
                              },
                            })
                          }
                          className="w-full rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino)] px-2 py-1 text-[var(--tinta)]"
                        />
                        <input
                          type="number"
                          min={0}
                          max={20}
                          disabled={!isHost}
                          value={v.drinkConfig[color].sips}
                          onChange={(e) =>
                            onUpdateVariants({
                              drinkConfig: {
                                ...v.drinkConfig,
                                [color]: {
                                  ...v.drinkConfig[color],
                                  sips: Math.max(0, Number(e.target.value) || 0),
                                },
                              },
                            })
                          }
                          className="w-full rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino)] px-2 py-1 text-[var(--tinta)] tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 font-ui font-semibold text-[var(--bosque)] cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={v.drinkConfig.nonAlcoholic}
                      onChange={(e) =>
                        onUpdateVariants({
                          drinkConfig: { ...v.drinkConfig, nonAlcoholic: e.target.checked },
                        })
                      }
                      className="accent-[var(--bosque)]"
                    />
                    Usar versión sin alcohol
                  </label>
                  <p className="text-[12px] text-[var(--tinta-suave)]">
                    Solo mayores de edad. Bebe con moderación, sustituye por bebida sin alcohol cuando quieras y nunca conduzcas tras beber.
                  </p>
                </div>
              )}

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={v.tripleBoss}
                  onChange={(e) => onUpdateVariants({ tripleBoss: e.target.checked })}
                  className="mt-1 w-4 h-4 accent-[var(--bosque)]"
                />
                <div>
                  <div className="font-ui font-bold text-[var(--tinta)]">Triple Jefe</div>
                  <div className="text-sm text-[var(--tinta-suave)]">
                    Al aparecer el primer Jefe entran otros dos; la partida acaba al derrotar a los 3.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={v.seriousEurogamer}
                  onChange={(e) => onUpdateVariants({ seriousEurogamer: e.target.checked })}
                  className="mt-1 w-4 h-4 accent-[var(--bosque)]"
                />
                <div>
                  <div className="font-ui font-bold text-[var(--tinta)]">Sin cartas Borracho</div>
                  <div className="text-sm text-[var(--tinta-suave)]">
                    Modo Eurogamer serio: solo estrategia.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={Boolean(v.disablePhotos)}
                  onChange={(e) => onUpdateVariants({ disablePhotos: e.target.checked })}
                  className="mt-1 w-4 h-4 accent-[var(--bosque)]"
                />
                <div>
                  <div className="font-ui font-bold text-[var(--tinta)]">
                    Desactivar fotos para todos
                  </div>
                  <div className="text-sm text-[var(--tinta-suave)]">
                    Usa solo las caras ilustradas por defecto en toda la sala.
                  </div>
                </div>
              </label>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[rgba(42,30,20,0.18)]">
                <div>
                  <label className="block font-ui text-xs font-bold text-[var(--tinta)] mb-1">
                    Ventana hechizos (seg)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={90}
                    disabled={!isHost}
                    value={v.spellWindowSeconds}
                    onChange={(e) =>
                      onUpdateVariants({
                        spellWindowSeconds: Math.min(90, Math.max(5, Number(e.target.value) || 20)),
                      })
                    }
                    className="w-full min-h-[40px] rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino-2)] px-3 text-sm text-[var(--tinta)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-ui text-xs font-bold text-[var(--tinta)] mb-1">
                    Acusación Borracho
                  </label>
                  <select
                    disabled={!isHost}
                    value={v.accusationMode}
                    onChange={(e) =>
                      onUpdateVariants({ accusationMode: e.target.value as 'vote' | 'host' })
                    }
                    className="w-full min-h-[40px] rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino-2)] px-2 text-sm text-[var(--tinta)]"
                  >
                    <option value="vote">Votación simple</option>
                    <option value="host">Árbitro (Anfitrión)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              {isHost ? (
                <>
                  <Boton
                    variante="primario"
                    tamano="lg"
                    disabled={!canStart}
                    onClick={onStartGame}
                    className="w-full"
                  >
                    Empezar partida
                  </Boton>
                  {room.players.length < 2 && (
                    <p className="text-center font-ui text-xs font-semibold text-[var(--tinta-suave)]">
                      Faltan jugadores (mínimo 2 para empezar).
                    </p>
                  )}
                </>
              ) : (
                <div className="rounded-[4px] border border-[rgba(42,30,20,0.25)] bg-[var(--pergamino-2)] py-3 text-center font-ui text-sm font-semibold text-[var(--tinta)]">
                  Esperando a que el anfitrión inicie la partida…
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  // =========================================================================
  // LOBBY PRINCIPAL (Entry screen)
  // =========================================================================
  return (
    <div className="surface-mesa relative min-h-dvh flex flex-col items-center justify-center px-4 py-8">
      <div className="fixed top-3 right-4 font-ui text-xs text-[var(--pergamino-2)] flex items-center gap-1.5">
        <span
          className={`w-2 h-2 rounded-full ${connected ? 'bg-[#6F9B66]' : 'bg-[var(--laton)]'}`}
        />
        <span>{connected ? 'Conectado' : 'Conectando…'}</span>
      </div>

      <header className="mb-5 text-center">
        <h1 className="font-titulo text-[40px] leading-tight font-bold text-[var(--pergamino)]">
          Dungeons &amp; Drinks
        </h1>
        <div className="mx-auto my-2 h-[2px] w-40 bg-[var(--laton)]" />
        <p className="text-base text-[var(--pergamino-2)]">
          Taberna de mazmorras · 2–6 jugadores
        </p>
      </header>

      <main className="surface-pergamino carta-fisica w-full max-w-[600px] p-6 space-y-5">
        {/* Step 1: Name */}
        <section className="space-y-1.5">
          <label
            htmlFor="player-name-input"
            className="block font-ui text-sm font-bold text-[var(--tinta)]"
          >
            1. Tu nombre
          </label>
          <input
            id="player-name-input"
            type="text"
            maxLength={20}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
            }}
            placeholder="Ej. Sir Birra"
            className="w-full min-h-[44px] rounded-[4px] border border-[var(--tinta)] bg-[#F5EDD9] px-3.5 text-base text-[var(--tinta)] placeholder:text-[var(--tinta-suave)]"
          />
          {nameError && (
            <p role="alert" className="font-ui text-xs font-semibold text-[var(--sello)]">
              {nameError}
            </p>
          )}
        </section>

        {/* Step 2: Character Creator + Emblem */}
        <section className="space-y-2.5 border-t border-[rgba(42,30,20,0.18)] pt-4">
          <div className="font-ui text-sm font-bold text-[var(--tinta)]">
            2. Tu personaje y emblema
          </div>
          <CreadorPersonaje
            appearance={appearance}
            facePhotoDataUrl={localPhoto}
            onChangeAppearance={setAppearance}
            onChangePhoto={(url) => setLocalPhoto(url)}
          />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="font-ui text-xs font-bold text-[var(--tinta-suave)] mr-1">
              Emblema peana:
            </span>
            {ALL_COLORS.map((c) => {
              const meta = PLAYER_TOKEN_META[c];
              const isSelected = selectedColor === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedColor(c)}
                  aria-label={`Elegir emblema ${meta.label}`}
                  aria-pressed={isSelected}
                  title={meta.label}
                  style={{ backgroundColor: meta.hex, color: meta.textHex }}
                  className={[
                    'w-8 h-8 rounded-full border-2 flex items-center justify-center font-ui text-xs font-bold cursor-pointer',
                    isSelected ? 'border-[var(--laton)] ring-2 ring-[var(--tinta)] scale-105' : 'border-[var(--tinta)]',
                  ].join(' ')}
                >
                  {meta.shape}
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 3: Choose Path */}
        <section className="space-y-2.5 border-t border-[rgba(42,30,20,0.18)] pt-4">
          <div className="font-ui text-sm font-bold text-[var(--tinta)]">
            3. Elige camino
          </div>

          <div className="grid gap-4 sm:grid-cols-2 items-start">
            <div className="space-y-1.5">
              <Boton
                variante="primario"
                tamano="lg"
                disabled={!connected}
                onClick={handleCreate}
                className="w-full"
              >
                Crear sala
              </Boton>
              <p className="text-xs text-[var(--tinta-suave)]">
                Abre una partida nueva y comparte el código.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex gap-1.5" aria-label="Código de sala de 4 letras">
                {codeChars.map((ch, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      codeRefs.current[idx] = el;
                    }}
                    type="text"
                    maxLength={4}
                    value={ch}
                    onChange={(e) => handleCodeBoxChange(idx, e.target.value)}
                    onKeyDown={(e) => handleCodeBoxKeyDown(idx, e)}
                    aria-label={`Letra ${idx + 1} del código`}
                    className="w-full min-h-[44px] rounded-[4px] border border-[var(--tinta)] bg-[#F5EDD9] text-center font-titulo text-lg font-bold uppercase text-[var(--tinta)]"
                  />
                ))}
              </div>
              <Boton
                variante="secundario"
                tamano="md"
                disabled={!connected}
                onClick={handleJoin}
                className="w-full"
              >
                Unirse con código
              </Boton>
              {codeError && (
                <p role="alert" className="font-ui text-xs font-semibold text-[var(--sello)]">
                  {codeError}
                </p>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-4">
        <button
          type="button"
          onClick={onOpenRules}
          className="font-ui text-sm font-semibold text-[var(--pergamino)] underline underline-offset-4 hover:text-[var(--laton)] cursor-pointer"
        >
          Cómo jugar
        </button>
      </footer>
    </div>
  );
}
