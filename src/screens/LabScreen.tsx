import { useRef, useState } from 'react';
import { Dice5, RotateCcw, Volume2 } from 'lucide-react';
import { synthEngine } from '../audio/synthEngine';
import { useWebMidi } from '../audio/useWebMidi';
import { MidiControls } from '../components/MidiControls';
import { Oscilloscope } from '../components/Oscilloscope';
import { PatchLibrary } from '../components/PatchLibrary';
import { PianoKeyboard } from '../components/PianoKeyboard';
import { initialSteps, StepSequencer, toggleStep } from '../components/StepSequencer';
import { SynthPanel } from '../components/SynthPanel';
import { Mpd218Groovebox } from '../components/Mpd218Groovebox';
import { AkaiMpkMiniSimulator, type AkaiPadBank, type AkaiPadMode } from '../components/simulators/AkaiMpkMiniSimulator';
import { useI18n } from '../core/i18n';
import { AKAI_SEQUENCE_NOTES, type PadNote } from '../core/midiProfiles';
import { INIT_PATCH, PRESETS, type SynthPatch, type WaveType } from '../core/patch';

const DEMO_CHORD = [
  { midi: 48, startSec: 0, durationSec: 0.45 },
  { midi: 55, startSec: 0.5, durationSec: 0.45 },
  { midi: 60, startSec: 1.0, durationSec: 0.7 },
];

const PAD_NOTES_KEY = 'synthdojo.akaiPadNotes';

function loadPadNotes(): PadNote[] {
  try {
    const saved: PadNote[] | null = JSON.parse(localStorage.getItem(PAD_NOTES_KEY) ?? 'null');
    if (Array.isArray(saved) && saved.length === AKAI_SEQUENCE_NOTES.length && saved.every((pad) =>
      pad && Number.isInteger(pad.note) && pad.note >= 0 && pad.note <= 127 &&
      Number.isInteger(pad.channel) && pad.channel >= 0 && pad.channel <= 15
    ) && new Set(saved.map(({ note, channel }) => channel * 128 + note)).size === saved.length) return saved;
  } catch {
    // The default mapping also works when storage is disabled.
  }
  return AKAI_SEQUENCE_NOTES;
}

const WAVES: WaveType[] = ['sine', 'triangle', 'sawtooth', 'square'];

function randomPatch(): SynthPatch {
  const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
  return {
    ...INIT_PATCH,
    osc1Wave: pick(WAVES),
    osc1Octave: pick([-1, 0, 0, 1]),
    osc2Wave: pick(WAVES),
    osc2Mix: Math.round(Math.random() * 80) / 100,
    osc2Detune: Math.round((Math.random() - 0.5) * 32),
    osc2Semi: pick([0, 0, 0, 7, -12, 12]),
    subLevel: Math.round(Math.random() * 60) / 100,
    filterType: 'lowpass',
    filterCutoff: Math.round(220 + Math.random() * 4800),
    filterResonance: Math.round((0.8 + Math.random() * 10) * 10) / 10,
    filterEnvAmount: Math.round(Math.random() * 4000),
    attack: Math.round((0.005 + Math.random() * 0.45) * 1000) / 1000,
    decay: Math.round((0.1 + Math.random() * 0.8) * 100) / 100,
    sustain: Math.round(Math.random() * 90) / 100,
    release: Math.round((0.1 + Math.random() * 0.9) * 100) / 100,
    lfoRate: Math.round((0.4 + Math.random() * 6) * 10) / 10,
    lfoDepth: Math.random() > 0.45 ? Math.round(Math.random() * 55) / 100 : 0,
    lfoTarget: pick(['cutoff', 'pitch', 'amp']),
    drive: Math.random() > 0.6 ? Math.round(Math.random() * 40) / 100 : 0,
    delayMix: Math.random() > 0.5 ? Math.round(Math.random() * 35) / 100 : 0,
  };
}

export function LabScreen({
  patch,
  onPatchChange,
}: {
  patch: SynthPatch;
  onPatchChange: (p: SynthPatch) => void;
}) {
  const { locale, t } = useI18n();
  const [octave, setOctave] = useState(3);
  const [steps, setSteps] = useState(initialSteps);
  const [playhead, setPlayhead] = useState<number | null>(null);
  const [padSequencer, setPadSequencer] = useState(false);
  const [padNotes, setPadNotes] = useState(loadPadNotes);
  const [padBank, setPadBank] = useState<AkaiPadBank>('A');
  const [padMode, setPadMode] = useState<AkaiPadMode>('notes');
  const [learningStep, setLearningStep] = useState<number | null>(null);
  const learnedNotes = useRef<PadNote[] | null>(null);
  const [activePresetId, setActivePresetId] = useState<string>('custom');

  const updatePatch = (next: SynthPatch) => {
    setActivePresetId('custom');
    onPatchChange(next);
    synthEngine.updateLivePatch(next);
  };

  const togglePadStep = (index: number) => setSteps((previous) => toggleStep(previous, index));
  const stopLearning = () => {
    learnedNotes.current = null;
    setLearningStep(null);
  };
  const togglePadSequencer = () => {
    stopLearning();
    setPadSequencer((enabled) => !enabled);
  };
  const midi = useWebMidi(patch, undefined, {
    onPatchChange: updatePatch,
    padNotes,
    onPadControl: padSequencer ? togglePadStep : undefined,
    onPadNote: ({ note, channel }, simulated) => {
      const matches = (pad: PadNote) => pad.note === note && pad.channel === channel;
      const draft = learnedNotes.current;
      if (draft && !simulated) {
        if (draft.some(matches)) return true;
        draft.push({ note, channel });
        if (draft.length === AKAI_SEQUENCE_NOTES.length) {
          setPadNotes(draft);
          try {
            localStorage.setItem(PAD_NOTES_KEY, JSON.stringify(draft));
          } catch {
            // The mapping remains available for the current Lab session.
          }
          stopLearning();
        } else {
          setLearningStep(draft.length);
        }
        return true;
      }
      if (!padSequencer) return false;
      const index = padNotes.findIndex(matches);
      if (index < 0) return false;
      togglePadStep(index);
      return true;
    },
  });

  const loadPreset = (id: string, p: SynthPatch) => {
    setActivePresetId(id);
    onPatchChange({ ...p });
    synthEngine.updateLivePatch(p);
  };

  const activePreset = PRESETS.find((p) => p.id === activePresetId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header className="page-header" style={{ marginBottom: 2 }}>
        <div>
          <span className="legend">
            {t('Sintetizador sustractivo · Web Audio', 'Subtractive synthesizer · Web Audio')}
          </span>
          <h1 className="title" style={{ marginTop: 4 }}>
            {t('Laboratorio de tonos', 'Tone Lab')}
          </h1>
          <p className="subtitle">
            {t(
              'Diseña sonidos desde cero o disecciona un preset clásico viendo su onda y espectro.',
              'Design sounds from scratch or dissect a classic preset while watching its waveform and spectrum.',
            )}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => synthEngine.playPhrase(DEMO_CHORD, patch)}
          >
            <Volume2 size={16} /> {t('Probar frase', 'Play phrase')}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const p = randomPatch();
              setActivePresetId('random');
              onPatchChange(p);
              synthEngine.updateLivePatch(p);
            }}
          >
            <Dice5 size={16} /> {t('Aleatorizar', 'Randomize')}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => loadPreset('init', INIT_PATCH)}
          >
            <RotateCcw size={15} /> Init
          </button>
        </div>
      </header>

      <div className="grid-2">
        <div className="panel-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span className="legend">{t('Presets de referencia', 'Reference presets')}</span>
          <div className="chip-row">
            {PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                className={`chip ${activePresetId === pr.id ? 'active' : ''}`}
                onClick={() => loadPreset(pr.id, pr.patch)}
              >
                {pr.name}
              </button>
            ))}
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
            {activePreset
              ? locale === 'en'
                ? activePreset.descriptionEn
                : activePreset.description
              : t(
                  'Patch personalizado. Arrastra los mandos o haz doble clic en cualquiera para resetearlo.',
                  'Custom patch. Drag any knob or double-click to reset it.',
                )}
          </p>
        </div>

        <div className="panel-tight">
          <Oscilloscope getAnalyser={() => synthEngine.getAnalyser()} height={92} />
        </div>
      </div>

      <PatchLibrary patch={patch} activeId={activePresetId} onLoad={loadPreset} />

      <div className="panel-tight">
        <MidiControls
          {...midi}
          padSequencer={padSequencer}
          akaiViewer={(
            <AkaiMpkMiniSimulator
              imageUrl="./synths/akai-mpk-mini-mk2.jpg"
              patch={patch}
              knobBank={midi.bank}
              onKnobBankChange={midi.setBank}
              padBank={padBank}
              onPadBankChange={setPadBank}
              padMode={padMode}
              onPadModeChange={setPadMode}
              padNotes={padNotes}
              steps={steps}
              padSequencer={padSequencer}
              playhead={playhead}
              octave={octave}
              onOctaveChange={setOctave}
              simulate={midi.simulate}
              simulateKeys={midi.simulateKeys}
              hardware={midi.hardware}
              device={midi.profile === 'akai-mpk-mini-mk2' ? midi.devices[0] ?? null : null}
            />
          )}
          mpdViewer={<Mpd218Groovebox midiReady={midi.status === 'ready'} />}
        />
      </div>

      {midi.profile === 'akai-mpk-mini-mk2' && <div className="panel-tight lab-controls">
        <div className="lab-control-row">
          <button type="button" className={`chip ${padSequencer ? 'active' : ''}`} aria-pressed={padSequencer}
            onClick={togglePadSequencer}>
            {t('Pads → secuenciador', 'Pads → sequencer')}
          </button>
          {padSequencer && learningStep === null && (
            <button type="button" className="btn btn-sm" disabled={midi.devices.length === 0} onClick={() => {
              learnedNotes.current = [];
              setLearningStep(0);
            }}>{t('Aprender pads MIDI', 'Learn MIDI pads')}</button>
          )}
          {learningStep !== null && (
            <button type="button" className="btn btn-sm" onClick={stopLearning}>{t('Cancelar', 'Cancel')}</button>
          )}
        </div>
        {learningStep !== null ? (
          <small role="status">{t('Con CC, Prog Change y Note Repeat apagados, pulsa', 'With CC, Prog Change, and Note Repeat off, press')} Pad {learningStep % 8 + 1} · {t('Banco', 'Bank')} {learningStep < 8 ? 'A' : 'B'}</small>
        ) : padSequencer && (
          <small>{t(
            'Banco A: pasos 1–8. Banco B: pasos 9–16. Si tus pads usan otra asignación, conecta el Akai y pulsa Aprender pads MIDI. Si el teclado comparte notas con los pads, asigna un canal distinto a los pads en el editor.',
            'Bank A: steps 1–8. Bank B: steps 9–16. If your pads use a different assignment, connect the Akai and select Learn MIDI pads. If the keys share notes with the pads, put the pads on a different channel in the editor.',
          )}</small>
        )}
      </div>}

      <SynthPanel patch={patch} onChange={updatePatch} />

      <StepSequencer patch={patch} steps={steps} setSteps={setSteps} playhead={playhead} setPlayhead={setPlayhead} />

      <div className="panel-tight">
        <PianoKeyboard
          octave={octave}
          onOctaveChange={setOctave}
          onNoteOn={(midi) => synthEngine.noteOn(midi, patch)}
          onNoteOff={(midi) => synthEngine.noteOff(midi, patch.release)}
        />
      </div>
    </div>
  );
}
