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
  feedback?: { correctId: string; answerId: string };
};

function ledPosition(id: HardwareSynth['id'], step: number) {
  switch (id) {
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
  }
}

export function RealMachineBench({ synth, selectedId, onSelect, liveStep, running, feedback }: Props) {
  const { t } = useI18n();
  const [guides, setGuides] = useState(true);
  const led = ledPosition(synth.id, liveStep);

  return (
    <div className="machine-bench">
      <img src={synth.imageUrl} alt={`${synth.brand} ${synth.name}, vista cenital`} />
      <div className="machine-hud" data-guides={guides}>
        <span className="machine-camera">REC / LIVE CAM</span>
        <span className="machine-angle">TOP-DOWN BENCH</span>
        <button type="button" className="machine-toggle" aria-pressed={guides}
          onClick={() => setGuides(value => !value)}>
          <Scan size={13} /> {t('Retículas', 'Guides')}
        </button>
        {synth.controls.map(({ id, pos: { x, y, w, h }, label }) => (
          <button key={id} type="button" className="machine-control"
            data-result={feedback ? id === feedback.correctId ? 'correct' : id === feedback.answerId ? 'wrong' : undefined : undefined}
            aria-label={label} aria-pressed={selectedId === id}
            onClick={() => onSelect(id)}
            style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
            <span style={{ left: `clamp(${19 - x}cqw, 50%, ${81 - x}cqw)` }}>{label}</span>
          </button>
        ))}
        <span key={liveStep} aria-hidden="true" className="machine-led"
          style={{ left: `${led.x}%`, top: `${led.y}%`, animationPlayState: running ? 'running' : 'paused' }} />
      </div>
    </div>
  );
}
