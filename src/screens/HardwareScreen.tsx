import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Lightbulb,
  Pause,
  Play,
  Search,
  Sliders,
  Sparkles,
  Zap,
} from 'lucide-react';
import { RealMachineBench } from '../components/replicas/RealMachineBench';
import {
  HARDWARE_SYNTHS,
  type HardwareControl,
  type HardwareSynth,
} from '../core/hardwareGuides';
import type { SynthPatch } from '../core/patch';

const DIMENSIONS: Record<HardwareSynth['id'], string> = {
  'volca-drum': '193 × 115 × 39 MM · ESCALA REAL',
  'digitakt-v2': '215 × 176 × 63 MM · ESCALA REAL',
  'td3-acid': '305 × 165 × 56 MM · ESCALA REAL',
  'pocket-operator': '60 × 125 × 18 MM · SERIE COMPLETA PO',
};

export function HardwareScreen({
  onTryInLab,
}: {
  onTryInLab: (patch: SynthPatch) => void;
}) {
  const [synthId, setSynthId] = useState<HardwareSynth['id']>('volca-drum');
  const baseSynth = HARDWARE_SYNTHS.find((s) => s.id === synthId) ?? HARDWARE_SYNTHS[0];
  const [variantId, setVariantId] = useState<string>('po-33');

  const activeVariant = baseSynth.variants
    ? baseSynth.variants.find((v) => v.id === variantId) ?? baseSynth.variants[0]
    : null;

  const synth: HardwareSynth = useMemo(() => {
    if (!activeVariant) return baseSynth;
    return {
      ...baseSynth,
      name: `${activeVariant.code} ${activeVariant.name}`,
      aka: activeVariant.tagline,
      imageUrl: activeVariant.imageUrl,
      controls: baseSynth.controls.map((c) => {
        if (c.id === 'po-right-top') {
          return { ...c, ...activeVariant.rightTopButton };
        }
        if (c.id === 'po-knobs') {
          return { ...c, ...activeVariant.knobsInfo };
        }
        if (c.id === 'po-matrix') {
          return { ...c, ...activeVariant.matrixInfo };
        }
        return c;
      }),
      shortcuts: [activeVariant.extraShortcut, ...baseSynth.shortcuts],
    };
  }, [baseSynth, activeVariant]);

  const [selectedControlId, setSelectedControlId] = useState<string>(synth.controls[0].id);
  const [activeSection, setActiveSection] = useState<string>('Todas');
  const [query, setQuery] = useState('');
  const [benchRunning, setBenchRunning] = useState(true);
  const [liveStep, setLiveStep] = useState(0);

  useEffect(() => {
    if (!benchRunning) return;
    const id = window.setInterval(() => {
      setLiveStep((s) => (s + 1) % 16);
    }, 145);
    return () => window.clearInterval(id);
  }, [benchRunning]);

  const handleSelectSynth = (next: HardwareSynth) => {
    setSynthId(next.id);
    setSelectedControlId(next.controls[0].id);
    setActiveSection('Todas');
    setQuery('');
  };

  const selectedControl: HardwareControl =
    synth.controls.find((c) => c.id === selectedControlId) ?? synth.controls[0];

  const selectedIdx = synth.controls.findIndex((c) => c.id === selectedControl.id);

  const filteredControls = useMemo(() => {
    const q = query.trim().toLowerCase();
    return synth.controls.filter((c) => {
      if (activeSection !== 'Todas' && c.section !== activeSection) return false;
      if (!q) return true;
      return (
        c.label.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.whatItDoes.toLowerCase().includes(q) ||
        c.howToUse.toLowerCase().includes(q)
      );
    });
  }, [synth, activeSection, query]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="legend">RÉPLICAS FÍSICAS A ESCALA · MANUAL INTERACTIVO</span>
          <h1 className="title" style={{ marginTop: 4 }}>
            Sintes reales · Botón a botón
          </h1>
          <p className="subtitle">
            Haz clic directamente sobre cualquier perilla, tecla o bloque de la réplica física para
            ver para qué sirve y cómo usarlo en tu máquina real.
          </p>
        </div>
      </header>

      {/* Selector de máquina */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        {HARDWARE_SYNTHS.map((item) => {
          const active = item.id === baseSynth.id;
          return (
            <button
              key={item.id}
              type="button"
              className="panel-tight"
              onClick={() => handleSelectSynth(item)}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                background: active ? 'var(--acid)' : undefined,
                color: active ? '#111111' : undefined,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="legend" style={{ color: active ? '#111111' : undefined }}>
                  {item.brand}
                </span>
                <span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>
                  {item.variants ? `${item.variants.length} MODELOS` : `${item.controls.length} CTRL`}
                </span>
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, textTransform: 'uppercase' }}>
                {item.name}
              </div>
              <div style={{ fontSize: 12.5, opacity: active ? 0.85 : 0.78 }}>{item.aka}</div>
            </button>
          );
        })}
      </div>

      {/* Selector de modelo para familias como Pocket Operator */}
      {baseSynth.variants && activeVariant && (
        <div className="panel-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span className="legend">Elige el modelo de Pocket Operator ({baseSynth.variants.length} reales)</span>
            <span className="mono" style={{ fontSize: 12, fontWeight: 700 }}>
              {activeVariant.code} {activeVariant.name.toUpperCase()} — {activeVariant.tagline}
            </span>
          </div>
          <div className="chip-row">
            {baseSynth.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`chip ${v.id === activeVariant.id ? 'active' : ''}`}
                onClick={() => setVariantId(v.id)}
              >
                {v.code} {v.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* RÉPLICA FÍSICA REAL + MANUAL TÉCNICO */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.55fr) minmax(0, 1fr)',
          gap: 20,
          alignItems: 'start',
        }}
        className="hardware-split"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Barra superior de banco físico LIVE */}
          <div
            className="panel-tight"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              background: '#111111',
              color: '#F4F1EA',
              padding: '10px 14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="live-pill">
                <span className="live-dot" />
                SYNTH BENCH
              </span>
              <span className="mono" style={{ fontSize: 11, color: '#D8FF3E', fontWeight: 700 }}>
                {DIMENSIONS[synth.id]}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="mono" style={{ fontSize: 11, color: '#A9A49B' }}>
                STEP {String(liveStep + 1).padStart(2, '0')}/16
              </span>
              <button
                type="button"
                onClick={() => setBenchRunning((r) => !r)}
                className="live-pill"
                style={{ cursor: 'pointer' }}
              >
                {benchRunning ? <Pause size={11} /> : <Play size={11} />}
                128 BPM
              </button>
            </div>
          </div>

          <RealMachineBench
            synth={synth}
            selectedId={selectedControl.id}
            onSelect={setSelectedControlId}
            liveStep={liveStep}
            running={benchRunning}
          />

          {/* Flujo de señal */}
          <div
            className="sunken"
            style={{
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span className="legend">Señal:</span>
            {synth.signalFlow.map((step, i) => (
              <div key={step} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 11.5, fontWeight: 600 }}>
                  {step}
                </span>
                {i < synth.signalFlow.length - 1 && <span style={{ fontWeight: 700 }}>→</span>}
              </div>
            ))}
          </div>
        </div>

        {/* Manual técnico físico al lado */}
        <aside className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14, justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="badge" style={{ background: 'var(--acid)', color: '#111111', borderColor: '#111111' }}>
                {selectedControl.section}
              </span>
              <span className="mono" style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>
                {String(selectedIdx + 1).padStart(2, '0')} / {String(synth.controls.length).padStart(2, '0')}
              </span>
            </div>

            <h2 className="h2" style={{ fontSize: 23 }}>
              {selectedControl.label}
            </h2>

            <p style={{ margin: 0, fontSize: 14.5, fontWeight: 600 }}>{selectedControl.summary}</p>

            <div style={{ borderTop: '2px solid var(--line)', paddingTop: 12 }}>
              <div className="legend" style={{ marginBottom: 4 }}>
                01 · Para qué sirve
              </div>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
                {selectedControl.whatItDoes}
              </p>
            </div>

            <div style={{ borderTop: '1px dashed var(--line)', paddingTop: 12 }}>
              <div className="legend" style={{ marginBottom: 4 }}>
                02 · Cómo usarlo
              </div>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
                {selectedControl.howToUse}
              </p>
            </div>

            {selectedControl.proTip && (
              <div
                style={{
                  padding: '10px 12px',
                  border: '2px solid #111111',
                  background: 'var(--acid)',
                  color: '#111111',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'flex',
                  gap: 8,
                  alignItems: 'flex-start',
                }}
              >
                <Lightbulb size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{selectedControl.proTip}</span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', paddingTop: 10, borderTop: '2px solid var(--line)' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const prev = (selectedIdx - 1 + synth.controls.length) % synth.controls.length;
                  setSelectedControlId(synth.controls[prev].id);
                }}
              >
                <ChevronLeft size={15} /> Anterior
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const next = (selectedIdx + 1) % synth.controls.length;
                  setSelectedControlId(synth.controls[next].id);
                }}
              >
                Siguiente <ChevronRight size={15} />
              </button>
            </div>

            {synth.labPatch && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onTryInLab(synth.labPatch!)}
              >
                <Sliders size={14} /> Probar en Lab
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Índice completo de botones */}
      <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Cpu size={16} />
            <span className="legend">Índice completo de botones ({filteredControls.length})</span>
          </div>
          <div
            className="sunken"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              minWidth: 240,
            }}
          >
            <Search size={14} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar botón, cutoff, LFO, grid, slide..."
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                width: '100%',
                fontSize: 13,
              }}
            />
          </div>
        </div>

        <div className="chip-row">
          {['Todas', ...synth.sections].map((sec) => (
            <button
              key={sec}
              type="button"
              className={`chip ${activeSection === sec ? 'active' : ''}`}
              onClick={() => setActiveSection(sec)}
            >
              {sec}
            </button>
          ))}
        </div>

        <div className="grid-2" style={{ gap: 10 }}>
          {filteredControls.map((ctrl) => {
            const active = ctrl.id === selectedControl.id;
            return (
              <button
                key={ctrl.id}
                type="button"
                className="sunken"
                onClick={() => setSelectedControlId(ctrl.id)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  cursor: 'pointer',
                  background: active ? 'var(--acid)' : undefined,
                  color: active ? '#111111' : undefined,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 700 }}>
                    {ctrl.label}
                  </span>
                  <span className="mono" style={{ fontSize: 10.5, opacity: 0.75 }}>
                    {ctrl.section}
                  </span>
                </div>
                <span style={{ fontSize: 13, opacity: active ? 0.9 : 0.78 }}>{ctrl.summary}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Atajos esenciales + Recetas */}
      <div className="grid-2">
        <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={16} />
            <span className="legend">Atajos esenciales · {synth.name}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {synth.shortcuts.map((s) => (
              <div
                key={s.combo}
                className="sunken"
                style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}
              >
                <span
                  className="mono"
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    background: '#111111',
                    color: '#D8FF3E',
                    padding: '2px 7px',
                    width: 'fit-content',
                  }}
                >
                  {s.combo}
                </span>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>{s.action}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} />
            <span className="legend">Recetas paso a paso</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {synth.recipes.map((r) => (
              <div key={r.title} className="sunken" style={{ padding: 14 }}>
                <h3 className="h3" style={{ fontSize: 15 }}>
                  {r.title}
                </h3>
                <p style={{ margin: '4px 0 8px', fontSize: 12.5, color: 'var(--muted)' }}>{r.goal}</p>
                <ol
                  style={{
                    margin: 0,
                    paddingLeft: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    fontSize: 13,
                  }}
                >
                  {r.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
