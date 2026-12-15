import type { Locale } from './i18n';
import type { SynthPatch } from './patch';

export type PatchSection = 'osc' | 'filter' | 'envelope' | 'modulation' | 'fx';

export type ParamFeedback = {
  section: PatchSection;
  param: string;
  label: string;
  score: number; // 0..1
  status: 'perfect' | 'close' | 'off';
  hint?: string;
};

export type PatchEvaluation = {
  totalScore: number; // 0..100
  passed: boolean;
  items: ParamFeedback[];
  topAdvice: string;
};

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function linearMatch(actual: number, target: number, tolerance: number): number {
  const diff = Math.abs(actual - target);
  if (diff <= tolerance * 0.15) return 1;
  return clamp01(1 - diff / tolerance);
}

function logMatch(actual: number, target: number, octaveTolerance: number): number {
  const safeA = Math.max(20, actual);
  const safeT = Math.max(20, target);
  const octDiff = Math.abs(Math.log2(safeA / safeT));
  if (octDiff <= octaveTolerance * 0.12) return 1;
  return clamp01(1 - octDiff / octaveTolerance);
}

function statusFrom(score: number): 'perfect' | 'close' | 'off' {
  if (score >= 0.85) return 'perfect';
  if (score >= 0.55) return 'close';
  return 'off';
}

/**
 * Compara el patch del alumno contra el patch objetivo evaluando solo las secciones activas del ejercicio.
 */
export function evaluatePatch(
  actual: SynthPatch,
  target: SynthPatch,
  sections: PatchSection[],
  passThreshold = 82,
  locale: Locale = 'es',
): PatchEvaluation {
  const tr = (es: string, en: string) => (locale === 'en' ? en : es);
  const items: ParamFeedback[] = [];

  if (sections.includes('osc')) {
    const waveScore = actual.osc1Wave === target.osc1Wave ? 1 : 0;
    items.push({
      section: 'osc',
      param: 'osc1Wave',
      label: tr('Forma de onda (OSC 1)', 'Waveform (OSC 1)'),
      score: waveScore,
      status: statusFrom(waveScore),
      hint:
        waveScore < 1
          ? tr(
              'Escucha los armónicos: seno es pura, triángulo suave, cuadrada hueca y sierra brillante.',
              'Listen to the harmonics: sine is pure, triangle soft, square hollow, and saw bright.',
            )
          : undefined,
    });

    const octScore = linearMatch(actual.osc1Octave, target.osc1Octave, 2);
    items.push({
      section: 'osc',
      param: 'osc1Octave',
      label: tr('Octava (OSC 1)', 'Octave (OSC 1)'),
      score: octScore,
      status: statusFrom(octScore),
      hint:
        octScore < 0.85
          ? actual.osc1Octave < target.osc1Octave
            ? tr('Tu tono suena más grave: sube la octava.', 'Your tone is too low: raise the octave.')
            : tr('Tu tono suena más agudo: baja la octava.', 'Your tone is too high: lower the octave.')
          : undefined,
    });

    if (target.osc2Mix > 0.1 || actual.osc2Mix > 0.1) {
      const mixScore = linearMatch(actual.osc2Mix, target.osc2Mix, 0.7);
      items.push({
        section: 'osc',
        param: 'osc2Mix',
        label: tr('Mezcla OSC 2', 'OSC 2 Mix'),
        score: mixScore,
        status: statusFrom(mixScore),
        hint:
          mixScore < 0.85
            ? actual.osc2Mix < target.osc2Mix
              ? tr('Falta cuerpo del segundo oscilador: sube Mix OSC 2.', 'Needs more body from the second oscillator: raise OSC 2 Mix.')
              : tr('Demasiado peso en OSC 2: baja su mezcla.', 'Too much OSC 2: lower its mix.')
            : undefined,
      });

      const detuneScore = linearMatch(actual.osc2Detune, target.osc2Detune, 30);
      items.push({
        section: 'osc',
        param: 'osc2Detune',
        label: tr('Desafinación (Detune)', 'Detune'),
        score: detuneScore,
        status: statusFrom(detuneScore),
        hint:
          detuneScore < 0.85
            ? Math.abs(actual.osc2Detune) < Math.abs(target.osc2Detune)
              ? tr('El objetivo tiene más grosor/chorus: añade algo de Detune.', 'The target sounds thicker/chorused: add some Detune.')
              : tr('Tu sonido bate demasiado: reduce el Detune.', 'Too much beating: reduce Detune.')
            : undefined,
      });
    }
  }

  if (sections.includes('filter')) {
    const typeScore = actual.filterType === target.filterType ? 1 : 0;
    items.push({
      section: 'filter',
      param: 'filterType',
      label: tr('Tipo de filtro', 'Filter type'),
      score: typeScore,
      status: statusFrom(typeScore),
      hint:
        typeScore < 1
          ? tr(
              'Comprueba si el objetivo recorta agudos (LP), graves (HP) o deja una banda (BP).',
              'Check whether the target cuts highs (LP), lows (HP), or isolates a band (BP).',
            )
          : undefined,
    });

    const cutoffScore = logMatch(actual.filterCutoff, target.filterCutoff, 2.6);
    items.push({
      section: 'filter',
      param: 'filterCutoff',
      label: tr('Corte (Cutoff)', 'Filter Cutoff'),
      score: cutoffScore,
      status: statusFrom(cutoffScore),
      hint:
        cutoffScore < 0.85
          ? actual.filterCutoff < target.filterCutoff
            ? tr('Tu tono está demasiado apagado: abre el Cutoff.', 'Your tone is too dull: open the Cutoff.')
            : tr('Tu tono tiene demasiados agudos: cierra el Cutoff.', 'Your tone is too bright: close the Cutoff.')
          : undefined,
    });

    const resScore = linearMatch(actual.filterResonance, target.filterResonance, 9);
    items.push({
      section: 'filter',
      param: 'filterResonance',
      label: tr('Resonancia (Q)', 'Resonance (Q)'),
      score: resScore,
      status: statusFrom(resScore),
      hint:
        resScore < 0.85
          ? actual.filterResonance < target.filterResonance
            ? tr('Falta pico nasal/ácido en el filtro: sube la Resonancia.', 'Missing resonant/acid peak: raise Resonance.')
            : tr('El pico del filtro silba demasiado: baja la Resonancia.', 'Filter peak is ringing too much: lower Resonance.')
          : undefined,
    });

    if (target.filterEnvAmount > 300 || actual.filterEnvAmount > 300) {
      const envAmtScore = linearMatch(actual.filterEnvAmount, target.filterEnvAmount, 3500);
      items.push({
        section: 'filter',
        param: 'filterEnvAmount',
        label: tr('Envolvente al filtro', 'Env → Filter'),
        score: envAmtScore,
        status: statusFrom(envAmtScore),
        hint:
          envAmtScore < 0.85
            ? actual.filterEnvAmount < target.filterEnvAmount
              ? tr('Al inicio de la nota falta mordida de filtro: sube Env → Filtro.', 'Needs more filter snap on note attack: raise Env → Filter.')
              : tr('El golpe inicial del filtro es excesivo: baja Env → Filtro.', 'Initial filter snap is too strong: lower Env → Filter.')
            : undefined,
      });
    }
  }

  if (sections.includes('envelope')) {
    const attackScore = linearMatch(actual.attack, target.attack, 0.7);
    items.push({
      section: 'envelope',
      param: 'attack',
      label: tr('Ataque (Attack)', 'Attack'),
      score: attackScore,
      status: statusFrom(attackScore),
      hint:
        attackScore < 0.85
          ? actual.attack < target.attack
            ? tr('Tu nota entra demasiado brusca: sube el Attack para suavizar la entrada.', 'Note starts too abruptly: raise Attack to soften the onset.')
            : tr('Tu nota tarda demasiado en arrancar: baja el Attack.', 'Note fades in too slowly: lower Attack.')
          : undefined,
    });

    const decayScore = linearMatch(actual.decay, target.decay, 0.8);
    items.push({
      section: 'envelope',
      param: 'decay',
      label: tr('Caída (Decay)', 'Decay'),
      score: decayScore,
      status: statusFrom(decayScore),
      hint:
        decayScore < 0.85
          ? actual.decay < target.decay
            ? tr('La caída inicial es demasiado corta: sube el Decay.', 'Initial decay is too short: raise Decay.')
            : tr('La caída dura demasiado: baja el Decay.', 'Decay lasts too long: lower Decay.')
          : undefined,
    });

    const sustainScore = linearMatch(actual.sustain, target.sustain, 0.65);
    items.push({
      section: 'envelope',
      param: 'sustain',
      label: tr('Sostén (Sustain)', 'Sustain'),
      score: sustainScore,
      status: statusFrom(sustainScore),
      hint:
        sustainScore < 0.85
          ? actual.sustain < target.sustain
            ? tr('El tono se apaga al mantener la tecla: sube el Sustain.', 'Sound drops while holding a key: raise Sustain.')
            : tr('El objetivo es más percusivo: baja el Sustain.', 'Target is more percussive: lower Sustain.')
          : undefined,
    });

    const releaseScore = linearMatch(actual.release, target.release, 1.0);
    items.push({
      section: 'envelope',
      param: 'release',
      label: tr('Cola (Release)', 'Release'),
      score: releaseScore,
      status: statusFrom(releaseScore),
      hint:
        releaseScore < 0.85
          ? actual.release < target.release
            ? tr('Al soltar la tecla se corta en seco: sube el Release.', 'Cuts off abruptly on key release: raise Release.')
            : tr('La cola dura demasiado tras soltar: baja el Release.', 'Tail rings too long after release: lower Release.')
          : undefined,
    });
  }

  if (sections.includes('modulation')) {
    const depthScore = linearMatch(actual.lfoDepth, target.lfoDepth, 0.55);
    items.push({
      section: 'modulation',
      param: 'lfoDepth',
      label: tr('Profundidad LFO', 'LFO Depth'),
      score: depthScore,
      status: statusFrom(depthScore),
      hint:
        depthScore < 0.85
          ? actual.lfoDepth < target.lfoDepth
            ? tr('Falta movimiento periódico: sube la profundidad del LFO.', 'Missing periodic movement: raise LFO Depth.')
            : tr('Demasiada modulación: reduce la profundidad del LFO.', 'Too much modulation: lower LFO Depth.')
          : undefined,
    });

    if (target.lfoDepth > 0.05) {
      const targetScore = actual.lfoTarget === target.lfoTarget ? 1 : 0;
      items.push({
        section: 'modulation',
        param: 'lfoTarget',
        label: tr('Destino LFO', 'LFO Target'),
        score: targetScore,
        status: statusFrom(targetScore),
        hint:
          targetScore < 1
            ? tr(
                'Fíjate qué oscila: el brillo (Filtro), la nota (Afinación) o el volumen (Trémolo).',
                'Notice what is oscillating: brightness (Filter), pitch (Vibrato), or volume (Tremolo).',
              )
            : undefined,
      });

      const rateScore = linearMatch(actual.lfoRate, target.lfoRate, 4.5);
      items.push({
        section: 'modulation',
        param: 'lfoRate',
        label: tr('Velocidad LFO', 'LFO Rate'),
        score: rateScore,
        status: statusFrom(rateScore),
        hint:
          rateScore < 0.85
            ? actual.lfoRate < target.lfoRate
              ? tr('El vaivén es más lento que el objetivo: sube LFO Rate.', 'Modulation is slower than the target: raise LFO Rate.')
              : tr('El vaivén es demasiado rápido: baja LFO Rate.', 'Modulation is too fast: lower LFO Rate.')
            : undefined,
      });
    }
  }

  if (sections.includes('fx')) {
    for (const param of ['drive', 'delayMix'] as const) {
      const score = linearMatch(actual[param], target[param], param === 'drive' ? 0.5 : 0.4);
      items.push({
        section: 'fx', param,
        label: param === 'drive' ? tr('Saturación', 'Drive') : tr('Mezcla delay', 'Delay mix'),
        score, status: statusFrom(score),
        hint: param === 'drive'
          ? tr('Compara la saturación y ajusta Drive.', 'Compare the saturation and adjust Drive.')
          : tr('Escucha el eco y ajusta la mezcla de Delay.', 'Listen for the echo and adjust Delay mix.'),
      });
    }
  }

  const avg =
    items.length === 0 ? 0 : items.reduce((acc, it) => acc + it.score, 0) / items.length;
  const totalScore = Math.round(avg * 100);
  const weakest = [...items].sort((a, b) => a.score - b.score)[0];

  let topAdvice = tr(
    '¡Clavado! Has replicado el carácter del tono objetivo.',
    'Nailed it! You matched the character of the target tone.',
  );
  if (totalScore < passThreshold && weakest?.hint) {
    topAdvice = weakest.hint;
  } else if (totalScore < 95 && weakest?.hint) {
    topAdvice = tr(
      `Muy cerca (${totalScore}%). Ajuste fino: ${weakest.hint}`,
      `Very close (${totalScore}%). Fine tune: ${weakest.hint}`,
    );
  }

  return {
    totalScore,
    passed: totalScore >= passThreshold,
    items,
    topAdvice,
  };
}
