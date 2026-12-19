import { useId } from 'react';
import { PO_BPM_PRESETS, poModel, poPattern, type PoModelId, type PoState } from '../../core/pocketOperatorState';

/*
 * LCD fiel de cada Pocket Operator, dibujada sobre la foto.
 *
 * La foto ya trae la pantalla real de cada modelo (ilustración, iconos y segmentos
 * apagados). Encima solo se redibujan los segmentos que cambian, en su posición
 * exacta: palabras de tempo, dígitos de 7 segmentos, ▶ / ●, barras de los knobs
 * A/B y, donde existen, indicadores de pasos. Cada zona se tapa primero con el
 * propio fondo del cristal (public/synths/po/lcd/<modelo>.png, un mapa suave del
 * color del LCD con su reflejo) para apagar lo que la foto trae encendido.
 *
 * Coordenadas en píxeles de la foto cuadrada 1024×1024, medidas sobre cada foto.
 */

type Box = [x: number, y: number, w: number, h: number];

type LcdLayout = {
  /** Color de los segmentos encendidos, muestreado de la foto. */
  ink: string;
  font: 400 | 700;
  /** Palabras de tempo en el orden de PO_BPM_PRESETS. */
  tempo: [label: string, ...box: Box][];
  digits: { x: number; y: number; w: number; h: number; pitch: number; n: number; patch: Box };
  play?: Box;
  rec?: Box;
  bars?: { a: [number, number]; b: [number, number]; rows: [number, number][] };
  /** PO-33: regleta IN/OUT de la muestra. */
  ticks?: { x0: number; x1: number; y: number; h: number; n: number; w: number };
  /** PO-12: 16 guiones (pasos con nota) y 4 rombos (posición del cabezal). */
  dashes?: { x: number; pitch: number; w: number; y: number; h: number };
  diamonds?: { xs: number[]; w: number; y: number; h: number };
};

const rows = (y0: number, y1: number, n: number): [number, number][] => {
  const step = (y1 - y0) / n;
  return Array.from({ length: n }, (_, i) => [y0 + i * step, y0 + i * step + step * 0.62] as [number, number]);
};

const LAYOUTS: Record<PoModelId, LcdLayout> = {
  'po-12': {
    ink: '#3f3d3d',
    font: 400,
    tempo: [['HIP-HOP', 382, 340, 53, 10], ['DISCO', 441, 340, 38, 10], ['TECHNO', 384, 351, 52, 10]],
    digits: { x: 592.5, y: 341, w: 15, h: 24, pitch: 17.5, n: 3, patch: [588, 338, 58, 30] },
    play: [359, 401, 12, 16],
    rec: [377, 401, 15, 16],
    bars: { a: [620, 636], b: [649, 664], rows: rows(415, 438, 6) },
    dashes: { x: 359, pitch: 19.56, w: 13, y: 450.5, h: 4.5 },
    diamonds: { xs: [356, 382.5, 409, 435], w: 21.5, y: 370, h: 20.5 },
  },
  'po-14': {
    ink: '#3b3b3b',
    font: 400,
    tempo: [['HIP HOP', 382, 340, 44, 10], ['DISCO', 430, 340, 48, 10], ['TECHNO', 383, 351, 53, 11]],
    digits: { x: 595, y: 337.5, w: 15, h: 26, pitch: 17.5, n: 3, patch: [591, 335, 56, 32] },
    rec: [354, 445, 16, 16],
    bars: { a: [644, 655], b: [657.5, 669], rows: rows(385, 421, 8) },
  },
  'po-16': {
    ink: '#3e3b3c',
    font: 400,
    tempo: [['HIP HOP', 381, 339, 55, 11], ['DISCO', 440, 339, 40, 11], ['TECHNO', 382, 351, 54, 10]],
    digits: { x: 594, y: 339, w: 15, h: 25, pitch: 17, n: 3, patch: [586, 336, 61, 31] },
    bars: { a: [645, 656], b: [657.5, 669], rows: rows(398, 434, 7) },
  },
  'po-20': {
    ink: '#3c3a3b',
    font: 400,
    tempo: [['HIP-HOP', 354, 337, 51, 12], ['DISCO', 354, 351, 40, 10], ['TECHNO', 354, 362, 51, 10]],
    digits: { x: 597.5, y: 337.5, w: 14, h: 25, pitch: 16.5, n: 3, patch: [588, 335, 60, 31] },
    rec: [355, 441, 16, 16],
    play: [375, 441, 14, 16],
    bars: { a: [626, 646], b: [649, 669], rows: [[370, 374], [377.5, 381], [386, 391], [396, 404], [407.5, 417.5], [421, 434]] },
  },
  'po-24': {
    ink: '#3c3c3c',
    font: 400,
    tempo: [['HIP-HOP', 355, 370, 54, 10], ['DISCO', 355, 381, 43, 10], ['TECHNO', 355, 395, 54, 11]],
    digits: { x: 592.5, y: 339, w: 15, h: 26, pitch: 17.5, n: 3, patch: [589, 336, 58, 32] },
    rec: [386, 340, 23, 22],
    play: [416, 341, 14, 19],
    bars: { a: [644, 654], b: [656, 666], rows: rows(412, 440, 7) },
  },
  'po-28': {
    ink: '#3a3839',
    font: 400,
    tempo: [['HIP-HOP', 381, 339, 53, 11], ['DISCO', 436, 339, 40, 11], ['TECHNO', 381, 351, 54, 10]],
    digits: { x: 595, y: 339, w: 14, h: 25, pitch: 17.5, n: 3, patch: [585, 336, 62, 31] },
    rec: [612, 367, 13, 13],
    play: [630, 367, 11, 13],
    bars: { a: [645, 656], b: [659, 669], rows: rows(366, 410, 6) },
  },
  'po-32': {
    ink: '#3e3b3c',
    font: 700,
    tempo: [['HIP-HOP', 352, 336, 53, 12], ['DISCO', 407, 336, 39, 12], ['TENCHO', 354, 350, 52, 10]],
    digits: { x: 600, y: 336, w: 15, h: 26, pitch: 16.25, n: 3, patch: [597, 333, 53, 32] },
    rec: [354, 361, 15, 13],
    play: [372, 361, 12, 13],
    bars: { a: [637, 652], b: [656, 671], rows: rows(386, 432.5, 8) },
  },
  'po-33': {
    ink: '#3a3d3c',
    font: 700,
    tempo: [['HIP-HOP', 352, 337, 53, 12], ['DISCO', 407, 337, 39, 12], ['TENCHO', 354, 350, 52, 10]],
    digits: { x: 597.5, y: 337.5, w: 15, h: 26, pitch: 17.5, n: 3, patch: [590, 334, 60, 33] },
    play: [570, 340, 16, 20],
    ticks: { x0: 388, x1: 631, y: 446, h: 10, n: 40, w: 2.6 },
  },
  'po-35': {
    ink: '#2e2c2c',
    font: 700,
    tempo: [['HIP-HOP', 604, 411, 64, 10], ['DISCO', 604, 426, 46, 14], ['TENCHO', 605, 444, 63, 12]],
    digits: { x: 487.5, y: 336, w: 28, h: 33, pitch: 32.5, n: 5, patch: [486, 333, 164, 39] },
    play: [626, 386, 18, 19],
    rec: [649, 386, 19, 19],
    bars: { a: [560, 577.5], b: [581, 599], rows: rows(388, 436, 7) },
  },
};

/** Zona del mapa de fondo (public/synths/po/lcd/*.png): celdas de 6 px centradas desde (346, 330). */
const BG = { x: 343, y: 327, w: 336, h: 138 };
const GHOST_OPACITY = 0.09;

// Segmentos a–g de cada carácter.
const SEGS: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g',
};

function sevenSeg(x: number, y: number, w: number, h: number) {
  const t = w * 0.17;
  const half = h / 2;
  const r = (sx: number, sy: number, sw: number, sh: number) => ({ x: sx, y: sy, width: sw, height: sh });
  return {
    a: r(x + t * 0.7, y, w - t * 1.4, t),
    b: r(x + w - t, y + t * 0.7, t, half - t * 1.05),
    c: r(x + w - t, y + half + t * 0.35, t, half - t * 1.05),
    d: r(x + t * 0.7, y + h - t, w - t * 1.4, t),
    e: r(x, y + half + t * 0.35, t, half - t * 1.05),
    f: r(x, y + t * 0.7, t, half - t * 1.05),
    g: r(x + t * 0.7, y + half - t / 2, w - t * 1.4, t),
  } as Record<string, { x: number; y: number; width: number; height: number }>;
}

const pad = ([x, y, w, h]: Box, p = 1.5): Box => [x - p, y - p, w + p * 2, h + p * 2];

export function poLcdBackgroundUrl(imageUrl: string) {
  return imageUrl.replace(/([^/]+)\.webp$/, 'lcd/$1.png');
}

export function PoRealLcd({ s, playhead, recording, imageUrl, className }: { s: PoState; playhead: number | null; recording: boolean; imageUrl: string; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const model = poModel(s);
  const L = LAYOUTS[model.id];
  const pattern = poPattern(s);
  const track = pattern.tracks[s.sound];
  const held = s.heldStep;
  const a = held !== null ? track.steps[held].a ?? track.a : track.a;
  const b = held !== null ? track.steps[held].b ?? track.b : track.b;
  const preset = PO_BPM_PRESETS.findIndex((p) => p.bpm === s.bpm);
  const text = (s.digits ?? String(Math.round(s.bpm))).slice(-L.digits.n).padStart(L.digits.n, ' ');
  const bg = `url(#po-bg-${uid})`;
  const blink = Math.floor(performance.now() / 160) % 2 === 0;

  const patch = (box: Box, key: string) => <rect key={key} x={box[0]} y={box[1]} width={box[2]} height={box[3]} fill={bg} filter={`url(#po-soft-${uid})`} />;
  const seg = (on: boolean) => (on ? { fill: L.ink, opacity: 0.9 } : { fill: L.ink, opacity: GHOST_OPACITY });

  const icon = (box: Box | undefined, kind: 'play' | 'rec', on: boolean) => {
    if (!box) return null;
    const [x, y, w, h] = box;
    const st = seg(on);
    if (kind === 'play') {
      const tw = Math.min(w, h * 0.8);
      return (
        <g key={kind}>
          {patch(pad(box), `${kind}-p`)}
          <polygon points={`${x + (w - tw) / 2},${y} ${x + (w + tw) / 2},${y + h / 2} ${x + (w - tw) / 2},${y + h}`} {...st} />
        </g>
      );
    }
    const side = Math.min(w, h);
    const sx = x + (w - side) / 2;
    const sy = y + (h - side) / 2;
    const cr = side * 0.27;
    return (
      <g key={kind}>
        {patch(pad(box), `${kind}-p`)}
        <path
          fillRule="evenodd"
          d={`M${sx},${sy}h${side}v${side}h${-side}z M${sx + side / 2 - cr},${sy + side / 2} a${cr},${cr} 0 1,0 ${cr * 2},0 a${cr},${cr} 0 1,0 ${-cr * 2},0z`}
          {...st}
        />
      </g>
    );
  };

  return (
    <svg className={className} viewBox="0 0 1024 1024" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id={`po-bg-${uid}`} patternUnits="userSpaceOnUse" x={BG.x} y={BG.y} width={BG.w} height={BG.h}>
          <image href={poLcdBackgroundUrl(imageUrl)} x={0} y={0} width={BG.w} height={BG.h} preserveAspectRatio="none" />
        </pattern>
        <filter id={`po-soft-${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="0.6" />
        </filter>
      </defs>

      {/* Tempo: HIP-HOP / DISCO / TECHNO */}
      <g fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif" fontWeight={L.font}>
        {L.tempo.map(([label, x, y, w, h], i) => (
          <g key={label}>
            {patch(pad([x, y, w, h]), 'p')}
            <text x={x} y={y + h} fontSize={h * 1.36} textLength={w} lengthAdjust="spacingAndGlyphs" {...seg(preset === i)}>
              {label}
            </text>
          </g>
        ))}
      </g>

      {/* Dígitos de 7 segmentos */}
      {patch(L.digits.patch, 'digits')}
      {Array.from(text).map((ch, i) => {
        const cell = sevenSeg(L.digits.x + i * L.digits.pitch, L.digits.y, L.digits.w, L.digits.h);
        const lit = SEGS[ch] ?? '';
        return (
          <g key={i}>
            {Object.entries(cell).map(([k, r]) => (
              <rect key={k} {...r} rx={r.width < r.height ? r.width / 2 : r.height / 2} {...seg(lit.includes(k))} />
            ))}
          </g>
        );
      })}

      {icon(L.play, 'play', s.playing)}
      {icon(L.rec, 'rec', s.write || s.liveRec || recording)}

      {/* Barras de los knobs A/B */}
      {L.bars &&
        (['a', 'b'] as const).map((k) => {
          const [x0, x1] = L.bars![k];
          const rs = L.bars!.rows;
          const v = k === 'a' ? a : b;
          const lit = Math.round((v / 100) * rs.length);
          return (
            <g key={k}>
              {patch(pad([x0, rs[0][0], x1 - x0, rs[rs.length - 1][1] - rs[0][0]]), 'p')}
              {rs.map(([y0, y1], i) => (
                <rect key={i} x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={0.6} {...seg(rs.length - i <= lit)} />
              ))}
            </g>
          );
        })}

      {/* PO-33: regleta IN/OUT */}
      {L.ticks &&
        (() => {
          const t = L.ticks;
          const start = a / 100;
          const end = start + (b / 100) * (1 - start);
          const pitch = (t.x1 - t.x0 - t.w) / (t.n - 1);
          return (
            <g>
              {patch([t.x0 - 1, t.y - 1.5, t.x1 - t.x0 + 2, t.h + 3], 'p')}
              {Array.from({ length: t.n }, (_, i) => {
                const f = (i + 0.5) / t.n;
                return <rect key={i} x={t.x0 + i * pitch} y={t.y} width={t.w} height={t.h} rx={t.w / 2} {...seg(f >= start && f <= end)} />;
              })}
            </g>
          );
        })()}

      {/* PO-12: guiones de pasos y rombos del cabezal */}
      {L.dashes &&
        (() => {
          const d = L.dashes;
          return (
            <g>
              {patch([d.x - 1.5, d.y - 1.5, d.pitch * 15 + d.w + 3, d.h + 3], 'p')}
              {track.steps.map((st, i) => {
                const on = st.notes.length > 0;
                const head = playhead === i || held === i;
                return <rect key={i} x={d.x + i * d.pitch} y={d.y} width={d.w} height={d.h} {...seg(head ? (on ? !blink : true) : on)} />;
              })}
            </g>
          );
        })()}
      {L.diamonds &&
        (() => {
          const dm = L.diamonds;
          const cur = playhead ?? held;
          return (
            <g>
              {patch([dm.xs[0] - 2, dm.y - 2, dm.xs[3] + dm.w - dm.xs[0] + 4, dm.h + 4], 'p')}
              {dm.xs.map((x, g) => {
                const xm = x + dm.w / 2;
                const ym = dm.y + dm.h / 2;
                const y0 = dm.y;
                const y1 = dm.y + dm.h;
                // Trazos en sentido horario: ↗ arriba-izq, ↘ arriba-der, ↙ abajo-der, ↖ abajo-izq.
                const strokes: [number, number, number, number][] = [
                  [x, ym - 1.5, xm - 1.5, y0],
                  [xm + 1.5, y0, x + dm.w, ym - 1.5],
                  [x + dm.w, ym + 1.5, xm + 1.5, y1],
                  [xm - 1.5, y1, x, ym + 1.5],
                ];
                return strokes.map(([sx, sy, ex, ey], k) => {
                  const st = seg(cur === g * 4 + k);
                  return <line key={`${g}-${k}`} x1={sx} y1={sy} x2={ex} y2={ey} stroke={st.fill} strokeOpacity={st.opacity} strokeWidth={2} strokeLinecap="round" />;
                });
              })}
            </g>
          );
        })()}
    </svg>
  );
}
