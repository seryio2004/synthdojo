import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Play, Square } from 'lucide-react';
import { synthEngine } from '../audio/synthEngine';
import { useI18n } from '../core/i18n';
import type { SynthPatch } from '../core/patch';

type Step = { enabled: boolean; note: number; octave: number };

const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const OCTAVES = [1, 2, 3, 4, 5, 6];
const PATTERNS = [
  { id: 'bass', es: 'Bajo', en: 'Bass', octave: 2, notes: [0, -1, -1, 0, 0, -1, 7, -1, 0, -1, -1, 3, 5, -1, 7, -1] },
  { id: 'acid', es: 'Ácido', en: 'Acid', octave: 2, notes: [0, 0, -1, 12, 0, 3, -1, 7, 0, -1, 10, 0, 12, -1, 7, 3] },
  { id: 'arp', es: 'Arpegio', en: 'Arpeggio', octave: 3, notes: [0, 4, 7, 12, 4, 7, 12, 16, 0, 4, 7, 12, 16, 12, 7, 4] },
];

function makeSteps(pattern: (typeof PATTERNS)[number]): Step[] {
  return pattern.notes.map((pitch) => ({
    enabled: pitch >= 0,
    note: Math.max(0, pitch) % 12,
    octave: pattern.octave + Math.floor(Math.max(0, pitch) / 12),
  }));
}

export function initialSteps() {
  return makeSteps(PATTERNS[0]);
}

export function toggleStep(steps: Step[], index: number) {
  return steps.map((step, i) => i === index ? { ...step, enabled: !step.enabled } : step);
}

export function StepSequencer({ patch, steps, setSteps, playhead, setPlayhead }: {
  patch: SynthPatch;
  steps: Step[];
  setSteps: Dispatch<SetStateAction<Step[]>>;
  playhead: number | null;
  setPlayhead: (index: number | null) => void;
}) {
  const { t } = useI18n();
  const [bpm, setBpm] = useState(120);
  const live = useRef({ steps, bpm, patch });
  const timers = useRef<{ step?: number; gate?: number; heldNote?: number }>({});

  useEffect(() => {
    live.current = { steps, bpm, patch };
  }, [steps, bpm, patch]);

  useEffect(() => {
    const ids = timers.current;
    return () => {
      window.clearTimeout(ids.step);
      window.clearTimeout(ids.gate);
      synthEngine.allNotesOff('sequencer');
    };
  }, []);

  const playStep = (index: number, deadline: number) => {
    window.clearTimeout(timers.current.gate);
    if (timers.current.heldNote !== undefined) {
      synthEngine.noteOff(timers.current.heldNote, live.current.patch.release, 'sequencer');
      timers.current.heldNote = undefined;
    }
    const current = live.current;
    const step = current.steps[index];
    const duration = 60_000 / current.bpm / 4;
    setPlayhead(index);
    if (step.enabled) {
      const midi = (step.octave + 1) * 12 + step.note;
      synthEngine.noteOn(midi, current.patch, 'sequencer');
      timers.current.heldNote = midi;
      timers.current.gate = window.setTimeout(() => {
        synthEngine.noteOff(midi, live.current.patch.release, 'sequencer');
        timers.current.heldNote = undefined;
      }, duration * 0.65);
    }
    const now = performance.now();
    const next = deadline + duration > now ? deadline + duration : now + duration;
    timers.current.step = window.setTimeout(() => playStep((index + 1) % current.steps.length, next), next - now);
  };

  const stop = () => {
    window.clearTimeout(timers.current.step);
    window.clearTimeout(timers.current.gate);
    synthEngine.allNotesOff('sequencer');
    timers.current.heldNote = undefined;
    setPlayhead(null);
  };

  const editStep = (index: number, change: Partial<Step>) => {
    setSteps((previous) => previous.map((step, i) => (index === i ? { ...step, ...change } : step)));
  };

  return (
    <section className="panel-tight lab-controls" aria-label={t('Secuenciador', 'Sequencer')}>
      <span className="legend">{t('Secuenciador de 16 pasos', '16-step sequencer')}</span>
      <div className="lab-control-row">
        {playhead === null ? (
          <button type="button" className="btn btn-primary" onClick={() => {
            synthEngine.startAudio();
            playStep(0, performance.now());
          }}>
            <Play size={15} /> {t('Reproducir', 'Play')}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={stop}>
            <Square size={15} /> {t('Detener', 'Stop')}
          </button>
        )}
        <label className="lab-control-row">
          <span className="mono">{bpm} BPM</span>
          <input type="range" min={40} max={240} value={bpm} aria-label={t('Tempo en BPM', 'Tempo in BPM')}
            onChange={(event) => setBpm(Number(event.target.value))} />
        </label>
        <div className="chip-row" role="group" aria-label={t('Patrones', 'Patterns')}>
          {PATTERNS.map((pattern) => (
            <button type="button" className="chip" key={pattern.id} onClick={() => setSteps(makeSteps(pattern))}>
              {t(pattern.es, pattern.en)}
            </button>
          ))}
        </div>
      </div>
      <div className="sequencer-steps">
        {steps.map((step, index) => {
          const label = `${t('Paso', 'Step')} ${index + 1}`;
          return (
            <div key={index} role="group" aria-label={label}
              className={`sunken sequencer-step ${index === playhead ? 'sequencer-playing' : ''}`}>
              <button type="button" className={`chip ${step.enabled ? 'active' : ''}`} aria-pressed={step.enabled}
                aria-label={label} onClick={() => setSteps((previous) => toggleStep(previous, index))}>
                {index + 1}
              </button>
              <select className="sunken lab-field" value={step.note} aria-label={`${label} · ${t('Nota', 'Note')}`}
                onChange={(event) => editStep(index, { note: Number(event.target.value) })}>
                {NOTES.map((note, i) => <option key={note} value={i}>{note}</option>)}
              </select>
              <select className="sunken lab-field" value={step.octave} aria-label={`${label} · ${t('Octava', 'Octave')}`}
                onChange={(event) => editStep(index, { octave: Number(event.target.value) })}>
                {OCTAVES.map((octave) => <option key={octave} value={octave}>{octave}</option>)}
              </select>
            </div>
          );
        })}
      </div>
    </section>
  );
}
