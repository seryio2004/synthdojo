import { useI18n } from '../core/i18n';
import {
  filterLabel,
  INIT_PATCH,
  lfoTargetLabel,
  waveLabel,
  type FilterKind,
  type LfoTarget,
  type SynthPatch,
  type WaveType,
} from '../core/patch';
import type { PatchSection } from '../core/scoring';
import { Knob } from './Knob';

const WAVES: WaveType[] = ['sine', 'triangle', 'sawtooth', 'square'];
const FILTERS: FilterKind[] = ['lowpass', 'highpass', 'bandpass'];
const LFO_TARGETS: LfoTarget[] = ['cutoff', 'pitch', 'amp'];

function formatHz(hz: number): string {
  return hz >= 1000 ? `${(hz / 1000).toFixed(2)} kHz` : `${Math.round(hz)} Hz`;
}

function formatSec(s: number): string {
  return s < 1 ? `${Math.round(s * 1000)} ms` : `${s.toFixed(2)} s`;
}

function formatPct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

export function SynthPanel({
  patch,
  onChange,
  activeSections,
  showFx = true,
}: {
  patch: SynthPatch;
  onChange: (next: SynthPatch) => void;
  activeSections?: PatchSection[];
  showFx?: boolean;
}) {
  const { locale, t } = useI18n();
  const set = <K extends keyof SynthPatch>(key: K, val: SynthPatch[K]) => {
    onChange({ ...patch, [key]: val });
  };

  const isVisible = (section: PatchSection) => !activeSections || activeSections.includes(section);

  return (
    <div className="machine-chassis">
      {/* Cabecera física con tornillos y telemetría LIVE */}
      <div className="machine-screws">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="screw" />
          <span className="mono" style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', color: '#f4f1ea' }}>
            SD-01 ANALOG SUBTRACTIVE BENCH
          </span>
          <span className="live-pill">
            <span className="live-dot" />
            LIVE AUDIO ENGINE
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="mono" style={{ fontSize: 10.5, color: '#9c9890' }}>
            48 KHZ · WEB AUDIO DSP
          </span>
          <span className="screw" />
        </div>
      </div>

      {/* Displays OLED en tiempo real (estilo Stripe Analog Machine) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div className="oled-screen">
          <div className="oled-label">OSC 1 / OCT</div>
          <div className="oled-value">
            {waveLabel(patch.osc1Wave, locale).toUpperCase()} {patch.osc1Octave >= 0 ? `+${patch.osc1Octave}` : patch.osc1Octave}
          </div>
        </div>
        <div className="oled-screen">
          <div className="oled-label">VCF CUTOFF</div>
          <div className="oled-value">{formatHz(patch.filterCutoff)}</div>
        </div>
        <div className="oled-screen">
          <div className="oled-label">RESONANCE / ENV</div>
          <div className="oled-value">
            Q {patch.filterResonance.toFixed(1)} · +{Math.round(patch.filterEnvAmount)}
          </div>
        </div>
        <div className="oled-screen">
          <div className="oled-label">ADSR / LFO</div>
          <div className="oled-value">
            {Math.round(patch.attack * 1000)}m · {patch.lfoRate.toFixed(1)}Hz
          </div>
        </div>
      </div>

      <div className="synth-rack">
        {/* MÓDULO OSCILADORES */}
        {isVisible('osc') && (
          <section className="module-card" style={{ gridColumn: 'span 6' }}>
            <div className="module-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="module-dot" style={{ background: '#FF7849', color: '#FF7849' }} />
                <span className="legend" style={{ color: '#F4F1EA' }}>
                  {t('01 · VCO / Osciladores', '01 · VCO / Oscillators')}
                </span>
              </div>
              <div className="chip-row">
                {[-2, -1, 0, 1, 2].map((oct) => (
                  <button
                    key={oct}
                    type="button"
                    className={`chip mono ${patch.osc1Octave === oct ? 'active' : ''}`}
                    onClick={() => set('osc1Octave', oct)}
                  >
                    {oct > 0 ? `+${oct}` : oct}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="legend">{t('OSC 1 Onda', 'OSC 1 Wave')}</span>
                <div className="chip-row">
                  {WAVES.map((w) => (
                    <button
                      key={w}
                      type="button"
                      className={`chip ${patch.osc1Wave === w ? 'active' : ''}`}
                      onClick={() => set('osc1Wave', w)}
                    >
                      {waveLabel(w, locale)}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="legend">{t('OSC 2 Onda', 'OSC 2 Wave')}</span>
                <div className="chip-row">
                  {WAVES.map((w) => (
                    <button
                      key={w}
                      type="button"
                      className={`chip ${patch.osc2Wave === w ? 'active' : ''}`}
                      onClick={() => set('osc2Wave', w)}
                    >
                      {waveLabel(w, locale)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="knobs-row">
              <Knob
                label="Mix OSC 2"
                value={patch.osc2Mix}
                min={0}
                max={1}
                step={0.01}
                defaultValue={INIT_PATCH.osc2Mix}
                format={formatPct}
                accentColor="#FF7849"
                onChange={(v) => set('osc2Mix', v)}
              />
              <Knob
                label="Detune"
                value={patch.osc2Detune}
                min={-50}
                max={50}
                step={1}
                defaultValue={INIT_PATCH.osc2Detune}
                format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)} ct`}
                accentColor="#FF7849"
                onChange={(v) => set('osc2Detune', v)}
              />
              <Knob
                label={t('Semitonos', 'Semitones')}
                value={patch.osc2Semi}
                min={-12}
                max={12}
                step={1}
                defaultValue={INIT_PATCH.osc2Semi}
                format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)} st`}
                accentColor="#FF7849"
                onChange={(v) => set('osc2Semi', v)}
              />
              <Knob
                label="Sub −1 Oct"
                value={patch.subLevel}
                min={0}
                max={1}
                step={0.01}
                defaultValue={INIT_PATCH.subLevel}
                format={formatPct}
                accentColor="#FF7849"
                onChange={(v) => set('subLevel', v)}
              />
            </div>
          </section>
        )}

        {/* MÓDULO FILTRO */}
        {isVisible('filter') && (
          <section className="module-card" style={{ gridColumn: 'span 6' }}>
            <div className="module-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="module-dot" style={{ background: '#D8FF3E', color: '#D8FF3E' }} />
                <span className="legend" style={{ color: '#F4F1EA' }}>
                  {t('02 · VCF / Filtro', '02 · VCF / Filter')}
                </span>
              </div>
              <div className="chip-row">
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`chip ${patch.filterType === f ? 'active' : ''}`}
                    onClick={() => set('filterType', f)}
                  >
                    {filterLabel(f, locale)}
                  </button>
                ))}
              </div>
            </div>

            <div className="knobs-row" style={{ marginTop: 10 }}>
              <Knob
                label="Cutoff"
                value={patch.filterCutoff}
                min={60}
                max={14000}
                step={10}
                log
                size={78}
                defaultValue={INIT_PATCH.filterCutoff}
                format={formatHz}
                accentColor="#D8FF3E"
                onChange={(v) => set('filterCutoff', v)}
              />
              <Knob
                label={t('Resonancia', 'Resonance')}
                value={patch.filterResonance}
                min={0.5}
                max={18}
                step={0.1}
                size={78}
                defaultValue={INIT_PATCH.filterResonance}
                format={(v) => `Q ${v.toFixed(1)}`}
                accentColor="#D8FF3E"
                onChange={(v) => set('filterResonance', v)}
              />
              <Knob
                label={t('Env → Filtro', 'Env → Filter')}
                value={patch.filterEnvAmount}
                min={0}
                max={8000}
                step={20}
                size={78}
                defaultValue={INIT_PATCH.filterEnvAmount}
                format={(v) => `+${formatHz(v)}`}
                accentColor="#D8FF3E"
                onChange={(v) => set('filterEnvAmount', v)}
              />
            </div>
          </section>
        )}

        {/* MÓDULO ENVOLVENTE ADSR */}
        {isVisible('envelope') && (
          <section className="module-card" style={{ gridColumn: 'span 6' }}>
            <div className="module-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="module-dot" style={{ background: '#C084FC', color: '#C084FC' }} />
                <span className="legend" style={{ color: '#F4F1EA' }}>
                  03 · ENV / ADSR
                </span>
              </div>
              <span className="mono" style={{ fontSize: 10.5, color: '#9c9890' }}>
                CONTOUR GEN
              </span>
            </div>

            <div className="knobs-row">
              <Knob
                label="Attack"
                value={patch.attack}
                min={0.005}
                max={2.0}
                step={0.005}
                log
                defaultValue={INIT_PATCH.attack}
                format={formatSec}
                accentColor="#C084FC"
                onChange={(v) => set('attack', v)}
              />
              <Knob
                label="Decay"
                value={patch.decay}
                min={0.02}
                max={2.5}
                step={0.01}
                log
                defaultValue={INIT_PATCH.decay}
                format={formatSec}
                accentColor="#C084FC"
                onChange={(v) => set('decay', v)}
              />
              <Knob
                label="Sustain"
                value={patch.sustain}
                min={0}
                max={1}
                step={0.01}
                defaultValue={INIT_PATCH.sustain}
                format={formatPct}
                accentColor="#C084FC"
                onChange={(v) => set('sustain', v)}
              />
              <Knob
                label="Release"
                value={patch.release}
                min={0.02}
                max={3.0}
                step={0.01}
                log
                defaultValue={INIT_PATCH.release}
                format={formatSec}
                accentColor="#C084FC"
                onChange={(v) => set('release', v)}
              />
            </div>
          </section>
        )}

        {/* MÓDULO LFO Y FX */}
        {(isVisible('modulation') || showFx) && (
          <section className="module-card" style={{ gridColumn: 'span 6' }}>
            <div className="module-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="module-dot" style={{ background: '#38BDF8', color: '#38BDF8' }} />
                <span className="legend" style={{ color: '#F4F1EA' }}>
                  04 · LFO {showFx ? '& FX' : ''}
                </span>
              </div>
              {isVisible('modulation') && (
                <div className="chip-row">
                  {LFO_TARGETS.map((tTarget) => (
                    <button
                      key={tTarget}
                      type="button"
                      className={`chip ${patch.lfoTarget === tTarget ? 'active' : ''}`}
                      onClick={() => set('lfoTarget', tTarget)}
                    >
                      {lfoTargetLabel(tTarget, locale)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="knobs-row">
              {isVisible('modulation') && (
                <>
                  <Knob
                    label="LFO Rate"
                    value={patch.lfoRate}
                    min={0.1}
                    max={14}
                    step={0.1}
                    defaultValue={INIT_PATCH.lfoRate}
                    format={(v) => `${v.toFixed(1)} Hz`}
                    accentColor="#38BDF8"
                    onChange={(v) => set('lfoRate', v)}
                  />
                  <Knob
                    label="LFO Depth"
                    value={patch.lfoDepth}
                    min={0}
                    max={1}
                    step={0.01}
                    defaultValue={INIT_PATCH.lfoDepth}
                    format={formatPct}
                    accentColor="#38BDF8"
                    onChange={(v) => set('lfoDepth', v)}
                  />
                </>
              )}
              {showFx && (
                <>
                  <Knob
                    label="Drive"
                    value={patch.drive}
                    min={0}
                    max={1}
                    step={0.01}
                    defaultValue={INIT_PATCH.drive}
                    format={formatPct}
                    accentColor="#D8FF3E"
                    onChange={(v) => set('drive', v)}
                  />
                  <Knob
                    label="Delay"
                    value={patch.delayMix}
                    min={0}
                    max={0.6}
                    step={0.01}
                    defaultValue={INIT_PATCH.delayMix}
                    format={formatPct}
                    accentColor="#D8FF3E"
                    onChange={(v) => set('delayMix', v)}
                  />
                </>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Tornillos inferiores */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
        <span className="screw" />
        <span className="mono" style={{ fontSize: 10, color: '#6f6c66', letterSpacing: '0.12em' }}>
          SYNTHDOJO HARDWARE LAB · SERIAL #0042
        </span>
        <span className="screw" />
      </div>
    </div>
  );
}
