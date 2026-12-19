import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../core/i18n';

type KeyDef = {
  offset: number; // semitonos desde C de la octava base
  name: string;
  black: boolean;
  shortcut: string;
  whiteIndex: number; // posición relativa entre teclas blancas
};

const KEYS: KeyDef[] = [
  { offset: 0, name: 'C', black: false, shortcut: 'A', whiteIndex: 0 },
  { offset: 1, name: 'C#', black: true, shortcut: 'W', whiteIndex: 0 },
  { offset: 2, name: 'D', black: false, shortcut: 'S', whiteIndex: 1 },
  { offset: 3, name: 'D#', black: true, shortcut: 'E', whiteIndex: 1 },
  { offset: 4, name: 'E', black: false, shortcut: 'D', whiteIndex: 2 },
  { offset: 5, name: 'F', black: false, shortcut: 'F', whiteIndex: 3 },
  { offset: 6, name: 'F#', black: true, shortcut: 'T', whiteIndex: 3 },
  { offset: 7, name: 'G', black: false, shortcut: 'G', whiteIndex: 4 },
  { offset: 8, name: 'G#', black: true, shortcut: 'Y', whiteIndex: 4 },
  { offset: 9, name: 'A', black: false, shortcut: 'H', whiteIndex: 5 },
  { offset: 10, name: 'A#', black: true, shortcut: 'U', whiteIndex: 5 },
  { offset: 11, name: 'B', black: false, shortcut: 'J', whiteIndex: 6 },
  { offset: 12, name: 'C', black: false, shortcut: 'K', whiteIndex: 7 },
  { offset: 13, name: 'C#', black: true, shortcut: 'O', whiteIndex: 7 },
  { offset: 14, name: 'D', black: false, shortcut: 'L', whiteIndex: 8 },
  { offset: 15, name: 'D#', black: true, shortcut: 'P', whiteIndex: 8 },
  { offset: 16, name: 'E', black: false, shortcut: ';', whiteIndex: 9 },
];

const WHITE_COUNT = KEYS.filter((k) => !k.black).length;

export function PianoKeyboard({
  octave,
  onOctaveChange,
  onNoteOn,
  onNoteOff,
  enableComputerKeyboard = true,
}: {
  octave: number;
  onOctaveChange: (oct: number) => void;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
  enableComputerKeyboard?: boolean;
}) {
  const { t } = useI18n();
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const activeRef = useRef<Set<number>>(new Set());
  const computerNotes = useRef(new Map<string, number>());
  const callbacks = useRef({ onNoteOn, onNoteOff });
  callbacks.current = { onNoteOn, onNoteOff };

  // Notes still held when the keyboard leaves the screen are released with it.
  useEffect(() => () => {
    activeRef.current.forEach((midi) => callbacks.current.onNoteOff(midi));
    activeRef.current.clear();
  }, []);

  const triggerOn = (midi: number) => {
    if (activeRef.current.has(midi)) return;
    activeRef.current.add(midi);
    setActiveNotes(new Set(activeRef.current));
    callbacks.current.onNoteOn(midi);
  };

  const triggerOff = (midi: number) => {
    if (!activeRef.current.has(midi)) return;
    activeRef.current.delete(midi);
    setActiveNotes(new Set(activeRef.current));
    callbacks.current.onNoteOff(midi);
  };

  useEffect(() => {
    if (!enableComputerKeyboard) return;
    const keyMap = new Map<string, number>();
    KEYS.forEach((k) => keyMap.set(k.shortcut.toLowerCase(), k.offset));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const lower = e.key.toLowerCase();
      if (lower === 'z') {
        onOctaveChange(Math.max(1, octave - 1));
        return;
      }
      if (lower === 'x') {
        onOctaveChange(Math.min(6, octave + 1));
        return;
      }
      const offset = keyMap.get(lower);
      if (offset !== undefined) {
        const note = (octave + 1) * 12 + offset;
        computerNotes.current.set(e.code || lower, note);
        triggerOn(note);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.code || e.key.toLowerCase();
      const note = computerNotes.current.get(key);
      if (note === undefined) return;
      computerNotes.current.delete(key);
      triggerOff(note);
    };

    // Switching window or tab while a key is held never delivers its keyup: release those notes instead of leaving them stuck.
    const releaseAll = () => {
      computerNotes.current.forEach((note) => triggerOff(note));
      computerNotes.current.clear();
    };
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [octave, enableComputerKeyboard]);

  const baseMidi = (octave + 1) * 12;
  const whiteKeys = KEYS.filter((k) => !k.black);
  const blackKeys = KEYS.filter((k) => k.black);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="legend">{t('Teclado', 'Keyboard')}</span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            {t('Usa', 'Use')} <span className="mono">A–L</span> {t('para tocar', 'to play')} · <span className="mono">Z / X</span> {t('octava', 'octave')}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOctaveChange(Math.max(1, octave - 1))}
            disabled={octave <= 1}
          >
            − Oct
          </button>
          <span className="mono" style={{ fontSize: 12.5, minWidth: 42, textAlign: 'center' }}>
            C{octave}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOctaveChange(Math.min(6, octave + 1))}
            disabled={octave >= 6}
          >
            + Oct
          </button>
        </div>
      </div>

      <div className="piano-wrap">
        {whiteKeys.map((k) => {
          const midi = baseMidi + k.offset;
          const isActive = activeNotes.has(midi);
          return (
            <div
              key={k.offset}
              className={`piano-white ${isActive ? 'active' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerOn(midi);
              }}
              onPointerUp={() => triggerOff(midi)}
              onPointerLeave={() => triggerOff(midi)}
              onPointerCancel={() => triggerOff(midi)}
            >
              <span>{k.name === 'C' ? `C${octave + (k.offset >= 12 ? 1 : 0)}` : k.name}</span>
              <span className="mono" style={{ fontSize: 9.5, opacity: 0.55 }}>
                {k.shortcut}
              </span>
            </div>
          );
        })}

        {blackKeys.map((k) => {
          const midi = baseMidi + k.offset;
          const isActive = activeNotes.has(midi);
          const pctWidth = 100 / WHITE_COUNT;
          const leftPct = (k.whiteIndex + 0.66) * pctWidth;
          return (
            <div
              key={k.offset}
              className={`piano-black ${isActive ? 'active' : ''}`}
              style={{
                left: `calc(${leftPct}% + 2px)`,
                width: `calc(${pctWidth * 0.64}%)`,
              }}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                triggerOn(midi);
              }}
              onPointerUp={() => triggerOff(midi)}
              onPointerLeave={() => triggerOff(midi)}
              onPointerCancel={() => triggerOff(midi)}
            >
              <span className="mono" style={{ fontSize: 9.5, opacity: 0.75 }}>
                {k.shortcut}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
