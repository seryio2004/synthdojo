import { useRef, useState } from 'react';
import { Dice5, RotateCcw, Volume2 } from 'lucide-react';
import { synthEngine } from '../audio/synthEngine';
import { useWebMidi } from '../audio/useWebMidi';
import { MidiControls } from '../components/MidiControls';
import { Oscilloscope } from '../components/Oscilloscope';
import { PatchLibrary } from '../components/PatchLibrary';
import { PianoKeyboard } from '../components/PianoKeyboard';
import { StepSequencer } from '../components/StepSequencer';
import { SynthPanel } from '../components/SynthPanel';
import { useI18n } from '../core/i18n';
import { INIT_PATCH, PRESETS, type SynthPatch, type WaveType } from '../core/patch';

const DEMO_CHORD = [
  { midi: 48, startSec: 0, durationSec: 0.45 },
  { midi: 55, startSec: 0.5, durationSec: 0.45 },
  { midi: 60, startSec: 1.0, durationSec: 0.7 },
];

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
  const midiPatch = useRef(patch);
  midiPatch.current = patch;
  const [activePresetId, setActivePresetId] = useState<string>('custom');

  const updatePatch = (next: SynthPatch) => {
    setActivePresetId('custom');
    onPatchChange(next);
    synthEngine.updateLivePatch(next);
  };

  const midi = useWebMidi(patch, undefined, {
    onPatchParamChange: (param, value) => {
      midiPatch.current = { ...midiPatch.current, [param]: value };
      updatePatch(midiPatch.current);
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

      <SynthPanel patch={patch} onChange={updatePatch} />

      <StepSequencer patch={patch} />

      <div className="panel-tight">
        <MidiControls {...midi} />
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
