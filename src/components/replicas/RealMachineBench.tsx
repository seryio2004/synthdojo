import { useState } from 'react';
import { Scan } from 'lucide-react';
import { useI18n } from '../../core/i18n';
import type { HardwareSynth } from '../../core/hardwareGuides';
import './RealMachineBench.css';

type Props = {
  synth: HardwareSynth;
  selectedId: string;
  onSelect: (id: string) => void;
  liveStep: number;
  running: boolean;
  showControlLabels?: boolean;
  feedback?: { correctId: string; answerId: string };
};

function ledPosition(id: HardwareSynth['id'], step: number) {
  switch (id) {
    case 'mvave-fm1':
      return { x: 11.8 + 76.4 * step / 15, y: 65 };
    case 'korg-minilogue-xd':
      return { x: 32.3 + 36.6 * step / 15, y: 44.8 };
    case 'roland-s1':
      return { x: 7.4 + 85 * step / 15, y: 80.4 };
    case 'arturia-microfreak':
      return null; // No row of 16 step LEDs on this panel.
    case 'volca-drum':
      return { x: 7.4 + (92.5 - 7.4) * step / 15, y: 66.8 };
    case 'digitakt-v2':
      return { x: 22.8 + (89.2 - 22.8) * (step % 8) / 7, y: step < 8 ? 71.5 : 81.8 };
    case 'td3-acid':
      return { x: 28.4 + (63.2 - 28.4) * (step % 8) / 7, y: 62.1 };
    case 'pocket-operator': {
      const col = step % 4;
      const row = Math.floor(step / 4);
      return { x: 36.4 + col * 6.8, y: 59.5 + row * 7.8 };
    }
    case 'teenage-op1-field':
      return null; // No 16-step LED row on the OP-1 Field panel.
    case 'behringer-crave':
      return { x: 54.4 + (85.4 - 54.4) * (step % 8) / 7, y: 80.7 };
    case 'novation-circuit-tracks': {
      const col = step % 8;
      const row = Math.floor(step / 8);
      return { x: 16.9 + col * 8.35, y: 56.6 + row * 9.8 };
    }
    case 'korg-electribe': {
      const col = step % 8;
      const row = Math.floor(step / 8);
      return { x: 34.7 + col * 7.3, y: 66.8 + row * 12.0 };
    }
  }
}

export function RealMachineBench({ synth, selectedId, onSelect, liveStep, running, feedback, showControlLabels = true }: Props) {
  const { t } = useI18n();
  const [guides, setGuides] = useState(true);
  const led = ledPosition(synth.id, liveStep);
  const hasLegend = showControlLabels && (synth.id === 'digitakt-v2' || synth.id === 'td3-acid');
  const controlResult = (id: string) => feedback
    ? id === feedback.correctId ? 'correct' : id === feedback.answerId ? 'wrong' : undefined
    : undefined;

  return (
    <div className="machine-replica">
      <div className="machine-bench" data-legible={hasLegend} data-synth={synth.id}>
        <img src={synth.imageUrl} alt={`${synth.brand} ${synth.name}, vista cenital`} />
        <div className="machine-hud" data-guides={guides}>
          <span className="machine-camera">REC / LIVE CAM</span>
          <span className="machine-angle">TOP-DOWN BENCH</span>
          <button type="button" className="machine-toggle" aria-pressed={guides}
            onClick={() => setGuides(value => !value)}>
            <Scan size={13} /> {hasLegend ? t('Etiquetas', 'Labels') : t('Retículas', 'Guides')}
          </button>
          {synth.controls.map(({ id, pos: { x, y, w, h }, label }, index) => (
            <button key={id} type="button" className="machine-control"
              data-result={controlResult(id)}
              aria-label={label} aria-pressed={selectedId === id}
              onClick={() => onSelect(id)}
              style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
              {hasLegend && guides && <span className="machine-control-number" aria-hidden="true">{index + 1}</span>}
              <span className="machine-control-label" style={{ left: `clamp(${19 - x}cqw, 50%, ${81 - x}cqw)` }}>{label}</span>
            </button>
          ))}
          {led && <span key={liveStep} aria-hidden="true" className="machine-led"
            style={{ left: `${led.x}%`, top: `${led.y}%`, animationPlayState: running ? 'running' : 'paused' }} />}
        </div>
      </div>
      {hasLegend && guides && <div className="machine-legend">
        <p className="machine-legend-title">{t('Controles · pulsa un número o su etiqueta', 'Controls · select a number or its label')}</p>
        <ol aria-label={t('Leyenda de controles', 'Control legend')}>
          {synth.controls.map(({ id, label }, index) => <li key={id}>
            <button type="button" aria-pressed={selectedId === id} data-result={controlResult(id)}
              onClick={() => onSelect(id)}>
              <span className="machine-legend-number" aria-hidden="true">{index + 1}</span>
              <span>{label}</span>
            </button>
          </li>)}
        </ol>
      </div>}
    </div>
  );
}
