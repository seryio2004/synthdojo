import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../core/i18n';

type Mode = 'wave' | 'spectrum';

export function Oscilloscope({
  getAnalyser,
  height = 112,
  label = 'CRT Scope · Real-Time',
}: {
  getAnalyser: () => AnalyserNode | null;
  height?: number;
  label?: string;
}) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<Mode>('wave');

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
          canvas.width = Math.max(1, Math.round(rect.width * dpr));
          canvas.height = Math.max(1, Math.round(rect.height * dpr));
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;

          // Pantalla CRT fósforo oscuro estilo instrumento de laboratorio
          ctx.fillStyle = '#070a08';
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = 'rgba(216, 255, 62, 0.12)';
          ctx.lineWidth = Math.max(1, dpr * 0.8);
          ctx.beginPath();
          for (let i = 1; i < 4; i++) {
            const y = (h * i) / 4;
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
          }
          for (let i = 1; i < 8; i++) {
            const x = (w * i) / 8;
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
          }
          ctx.stroke();

          const analyser = getAnalyser();
          if (analyser) {
            if (mode === 'wave') {
              const data = new Uint8Array(analyser.fftSize);
              analyser.getByteTimeDomainData(data);

              let trigger = 0;
              for (let i = 1; i < data.length / 2; i++) {
                if (data[i - 1] < 128 && data[i] >= 128) {
                  trigger = i;
                  break;
                }
              }

              ctx.strokeStyle = '#D8FF3E';
              ctx.shadowColor = 'rgba(216, 255, 62, 0.7)';
              ctx.shadowBlur = 6 * dpr;
              ctx.lineWidth = 2 * dpr;
              ctx.beginPath();
              const sliceLen = Math.min(data.length - trigger, 512);
              for (let i = 0; i < sliceLen; i++) {
                const v = (data[trigger + i] - 128) / 128;
                const x = (i / (sliceLen - 1)) * w;
                const y = h / 2 - v * (h * 0.42);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.stroke();
              ctx.shadowBlur = 0;
            } else {
              const freq = new Uint8Array(analyser.frequencyBinCount);
              analyser.getByteFrequencyData(freq);
              const bars = 48;
              const barW = w / bars;
              ctx.fillStyle = '#D8FF3E';
              for (let i = 0; i < bars; i++) {
                const idx = Math.min(
                  freq.length - 1,
                  Math.floor(Math.pow(i / bars, 1.8) * (freq.length * 0.45)),
                );
                const val = freq[idx] / 255;
                const bh = Math.max(2 * dpr, val * h * 0.88);
                ctx.globalAlpha = 0.25 + val * 0.75;
                ctx.fillRect(i * barW + dpr, h - bh, Math.max(1, barW - 2 * dpr), bh);
              }
              ctx.globalAlpha = 1;
            }
          } else {
            ctx.strokeStyle = '#D8FF3E';
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 1.5 * dpr;
            ctx.beginPath();
            ctx.moveTo(0, h / 2);
            ctx.lineTo(w, h / 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [getAnalyser, mode]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span className="legend">{label}</span>
        <div className="chip-row">
          <button
            type="button"
            className={`chip ${mode === 'wave' ? 'active' : ''}`}
            onClick={() => setMode('wave')}
          >
            {t('Onda', 'Wave')}
          </button>
          <button
            type="button"
            className={`chip ${mode === 'spectrum' ? 'active' : ''}`}
            onClick={() => setMode('spectrum')}
          >
            {t('Espectro', 'Spectrum')}
          </button>
        </div>
      </div>
      <div className="oled-screen" style={{ padding: 0, height }}>
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block' }}
          aria-label="Osciloscopio CRT en tiempo real"
        />
      </div>
    </div>
  );
}
