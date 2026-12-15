import { useState } from 'react';
import { Dice5, RotateCcw, Volume2 } from 'lucide-react';
import { synthEngine } from '../audio/synthEngine';
import { Oscilloscope } from '../components/Oscilloscope';
import { PianoKeyboard } from '../components/PianoKeyboard';
import { SynthPanel } from '../components/SynthPanel';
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
  const [octave, setOctave] = useState(3);
  const [activePresetId, setActivePresetId] = useState<string>('custom');

  const updatePatch = (next: SynthPatch) => {
    setActivePresetId('custom');
    onPatchChange(next);
    synthEngine.updateLivePatch(next);
  };

  const loadPreset = (id: string, p: SynthPatch) => {
    setActivePresetId(id);
    onPatchChange({ ...p });
    synthEngine.updateLivePatch(p);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header className="page-header" style={{ marginBottom: 2 }}>
        <div>
          <span className="legend">Sintetizador sustractivo · Web Audio</span>
          <h1 className="title" style={{ marginTop: 4 }}>
            Laboratorio de tonos
          </h1>
          <p className="subtitle">
            Diseña sonidos desde cero o disecciona un preset clásico viendo su onda y espectro.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => synthEngine.playPhrase(DEMO_CHORD, patch)}
          >
            <Volume2 size={16} /> Probar frase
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
            <Dice5 size={16} /> Aleatorizar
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

      {/* Fila superior: Presets + Osciloscopio */}
      <div className="grid-2">
        <div className="panel-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span className="legend">Presets de referencia</span>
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
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            {PRESETS.find((p) => p.id === activePresetId)?.description ??
              'Patch personalizado. Arrastra los mandos o haz doble clic en cualquiera para resetearlo.'}
          </p>
        </div>

        <div className="panel-tight">
          <Oscilloscope getAnalyser={() => synthEngine.getAnalyser()} height={92} />
        </div>
      </div>

      {/* Rack del sintetizador */}
      <SynthPanel patch={patch} onChange={updatePatch} />

      {/* Teclado */}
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
