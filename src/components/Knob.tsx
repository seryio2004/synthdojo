import React, { useId, useRef } from 'react';
import { useWheel } from './useWheel';

const SWEEP = 270; // de -135° a +135°

function polar(r: number, deg: number, c: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
}

export type KnobProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  log?: boolean;
  size?: number;
  accentColor?: string;
  format?: (v: number) => string;
  onChange: (v: number) => void;
};

/**
 * Perilla física skeuomórfica de aluminio/goma con arco LED y sombra 3D.
 * Soporta arrastre vertical/horizontal, rueda del ratón, teclado y doble clic para reset.
 */
export function Knob({
  label,
  value,
  min,
  max,
  step = 0.01,
  defaultValue,
  log = false,
  size = 68,
  accentColor = '#D8FF3E',
  format = (v) => String(Math.round(v * 100) / 100),
  onChange,
}: KnobProps) {
  const gradId = useId();
  const dragRef = useRef<{ startY: number; startX: number; startNorm: number } | null>(null);

  const toNorm = (v: number) => {
    const clamped = Math.min(max, Math.max(min, v));
    if (log && min > 0) {
      return Math.log(clamped / min) / Math.log(max / min);
    }
    return (clamped - min) / (max - min);
  };

  const fromNorm = (n: number) => {
    const clampedN = Math.min(1, Math.max(0, n));
    let raw: number;
    if (log && min > 0) {
      raw = min * Math.pow(max / min, clampedN);
    } else {
      raw = min + clampedN * (max - min);
    }
    const stepped = Math.round(raw / step) * step;
    return Math.min(max, Math.max(min, Number(stepped.toFixed(4))));
  };

  const norm = toNorm(value);
  const c = size / 2;
  const angle = -SWEEP / 2 + norm * SWEEP;
  const ticks = Array.from({ length: 11 }, (_, i) => -SWEEP / 2 + (i * SWEEP) / 10);
  const arcR = c - 4.5;
  const arcStart = polar(arcR, -SWEEP / 2, c);
  const arcEnd = polar(arcR, angle, c);
  const largeArc = norm * SWEEP > 180 ? 1 : 0;
  const pointerBase = polar(c * 0.16, angle, c);
  const pointerTip = polar(c * 0.56, angle, c);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startX: e.clientX, startNorm: norm };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dy = dragRef.current.startY - e.clientY;
    const dx = e.clientX - dragRef.current.startX;
    const sensitivity = e.shiftKey ? 420 : 160;
    const nextNorm = dragRef.current.startNorm + (dy + dx * 0.35) / sensitivity;
    const next = fromNorm(nextNorm);
    if (next !== value) onChange(next);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const wheelRef = useWheel<HTMLDivElement>((e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.035 : -0.035;
    onChange(fromNorm(norm + delta));
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const small = 0.02;
    const big = 0.1;
    let nextNorm: number | null = null;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') nextNorm = norm + small;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') nextNorm = norm - small;
    else if (e.key === 'PageUp') nextNorm = norm + big;
    else if (e.key === 'PageDown') nextNorm = norm - big;
    else if (e.key === 'Home') nextNorm = 0;
    else if (e.key === 'End') nextNorm = 1;
    if (nextNorm === null) return;
    e.preventDefault();
    onChange(fromNorm(nextNorm));
  };

  const handleDoubleClick = () => {
    if (defaultValue !== undefined) onChange(defaultValue);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        minWidth: size + 10,
      }}
    >
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={format(value)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        ref={wheelRef}
        onKeyDown={handleKeyDown}
        onDoubleClick={handleDoubleClick}
        title={`${label}: ${format(value)} (arrastra o doble clic para reset)`}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          cursor: 'ns-resize',
          touchAction: 'none',
          outline: 'none',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <defs>
            <radialGradient id={`${gradId}-cap`} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#4c5058" />
              <stop offset="55%" stopColor="#232529" />
              <stop offset="100%" stopColor="#111214" />
            </radialGradient>
            <linearGradient id={`${gradId}-ring`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#656a73" />
              <stop offset="100%" stopColor="#17181b" />
            </linearGradient>
          </defs>

          {/* Marcas serigrafiadas */}
          {ticks.map((t, i) => {
            const a = polar(c - 0.5, t, c);
            const b = polar(c - (i % 5 === 0 ? 6.5 : 3.5), t, c);
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={i % 5 === 0 ? '#8a867e' : '#4a4d54'}
                strokeWidth={i % 5 === 0 ? 1.5 : 1}
              />
            );
          })}

          {/* Arco LED luminoso */}
          {norm > 0.005 && (
            <path
              d={`M ${arcStart.x} ${arcStart.y} A ${arcR} ${arcR} 0 ${largeArc} 1 ${arcEnd.x} ${arcEnd.y}`}
              stroke={accentColor}
              strokeWidth={2.6}
              fill="none"
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 3px ${accentColor})` }}
            />
          )}

          {/* Sombra proyectada de la perilla */}
          <circle cx={c} cy={c + 3} r={c * 0.65} fill="rgba(0,0,0,0.62)" />

          {/* Cuerpo metálico exterior */}
          <circle
            cx={c}
            cy={c}
            r={c * 0.65}
            fill={`url(#${gradId}-ring)`}
            stroke="#08090a"
            strokeWidth={1.2}
          />

          {/* Tapa superior moleteada */}
          <circle
            cx={c}
            cy={c}
            r={c * 0.54}
            fill={`url(#${gradId}-cap)`}
            stroke="rgba(255,255,255,0.14)"
            strokeWidth={0.8}
          />

          {/* Aguja indicadora */}
          <line
            x1={pointerBase.x}
            y1={pointerBase.y}
            x2={pointerTip.x}
            y2={pointerTip.y}
            stroke={accentColor}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        </svg>
      </div>
      <span className="legend" style={{ fontSize: 10, textAlign: 'center', color: '#a8a399' }}>
        {label}
      </span>
      <span
        className="mono"
        style={{
          fontSize: 11,
          color: '#f4f1ea',
          background: '#0b0c0e',
          border: '1px solid #2e3137',
          borderRadius: 3,
          padding: '1px 6px',
          fontWeight: 600,
        }}
      >
        {format(value)}
      </span>
    </div>
  );
}
