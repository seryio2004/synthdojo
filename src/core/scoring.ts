import type { SynthPatch } from './patch';

export type PatchSection = 'osc' | 'filter' | 'envelope' | 'modulation';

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
): PatchEvaluation {
  const items: ParamFeedback[] = [];

  if (sections.includes('osc')) {
    const waveScore = actual.osc1Wave === target.osc1Wave ? 1 : 0;
    items.push({
      section: 'osc',
      param: 'osc1Wave',
      label: 'Forma de onda (OSC 1)',
      score: waveScore,
      status: statusFrom(waveScore),
      hint:
        waveScore < 1
          ? 'Escucha los armónicos: seno es pura, triángulo suave, cuadrada hueca y sierra brillante.'
          : undefined,
    });

    const octScore = linearMatch(actual.osc1Octave, target.osc1Octave, 2);
    items.push({
      section: 'osc',
      param: 'osc1Octave',
      label: 'Octava (OSC 1)',
      score: octScore,
      status: statusFrom(octScore),
      hint:
        octScore < 0.85
          ? actual.osc1Octave < target.osc1Octave
            ? 'Tu tono suena más grave: sube la octava.'
            : 'Tu tono suena más agudo: baja la octava.'
          : undefined,
    });

    if (target.osc2Mix > 0.1 || actual.osc2Mix > 0.1) {
      const mixScore = linearMatch(actual.osc2Mix, target.osc2Mix, 0.7);
      items.push({
        section: 'osc',
        param: 'osc2Mix',
        label: 'Mezcla OSC 2',
        score: mixScore,
        status: statusFrom(mixScore),
        hint:
          mixScore < 0.85
            ? actual.osc2Mix < target.osc2Mix
              ? 'Falta cuerpo del segundo oscilador: sube Mix OSC 2.'
              : 'Demasiado peso en OSC 2: baja su mezcla.'
            : undefined,
      });

      const detuneScore = linearMatch(actual.osc2Detune, target.osc2Detune, 30);
      items.push({
        section: 'osc',
        param: 'osc2Detune',
        label: 'Desafinación (Detune)',
        score: detuneScore,
        status: statusFrom(detuneScore),
        hint:
          detuneScore < 0.85
            ? Math.abs(actual.osc2Detune) < Math.abs(target.osc2Detune)
              ? 'El objetivo tiene más grosor/chorus: añade algo de Detune.'
              : 'Tu sonido bate demasiado: reduce el Detune.'
            : undefined,
      });
    }
  }

  if (sections.includes('filter')) {
    const typeScore = actual.filterType === target.filterType ? 1 : 0;
    items.push({
      section: 'filter',
      param: 'filterType',
      label: 'Tipo de filtro',
      score: typeScore,
      status: statusFrom(typeScore),
      hint:
        typeScore < 1
          ? 'Comprueba si el objetivo recorta agudos (LP), graves (HP) o deja una banda (BP).'
          : undefined,
    });

    const cutoffScore = logMatch(actual.filterCutoff, target.filterCutoff, 2.6);
    items.push({
      section: 'filter',
      param: 'filterCutoff',
      label: 'Corte (Cutoff)',
      score: cutoffScore,
      status: statusFrom(cutoffScore),
      hint:
        cutoffScore < 0.85
          ? actual.filterCutoff < target.filterCutoff
            ? 'Tu tono está demasiado apagado: abre el Cutoff.'
            : 'Tu tono tiene demasiados agudos: cierra el Cutoff.'
          : undefined,
    });

    const resScore = linearMatch(actual.filterResonance, target.filterResonance, 9);
    items.push({
      section: 'filter',
      param: 'filterResonance',
      label: 'Resonancia (Q)',
      score: resScore,
      status: statusFrom(resScore),
      hint:
        resScore < 0.85
          ? actual.filterResonance < target.filterResonance
            ? 'Falta pico nasal/ácido en el filtro: sube la Resonancia.'
            : 'El pico del filtro silba demasiado: baja la Resonancia.'
          : undefined,
    });

    if (target.filterEnvAmount > 300 || actual.filterEnvAmount > 300) {
      const envAmtScore = linearMatch(actual.filterEnvAmount, target.filterEnvAmount, 3500);
      items.push({
        section: 'filter',
        param: 'filterEnvAmount',
        label: 'Envolvente al filtro',
        score: envAmtScore,
        status: statusFrom(envAmtScore),
        hint:
          envAmtScore < 0.85
            ? actual.filterEnvAmount < target.filterEnvAmount
              ? 'Al inicio de la nota falta mordida de filtro: sube Env -> Filtro.'
              : 'El golpe inicial del filtro es excesivo: baja Env -> Filtro.'
            : undefined,
      });
    }
  }

  if (sections.includes('envelope')) {
    const attackScore = linearMatch(actual.attack, target.attack, 0.7);
    items.push({
      section: 'envelope',
      param: 'attack',
      label: 'Ataque (Attack)',
      score: attackScore,
      status: statusFrom(attackScore),
      hint:
        attackScore < 0.85
          ? actual.attack < target.attack
            ? 'Tu nota entra demasiado brusca: sube el Attack para suavizar la entrada.'
            : 'Tu nota tarda demasiado en arrancar: baja el Attack.'
          : undefined,
    });

    const decayScore = linearMatch(actual.decay, target.decay, 0.8);
    items.push({
      section: 'envelope',
      param: 'decay',
      label: 'Caída (Decay)',
      score: decayScore,
      status: statusFrom(decayScore),
      hint:
        decayScore < 0.85
          ? actual.decay < target.decay
            ? 'La caída inicial es demasiado corta: sube el Decay.'
            : 'La caída dura demasiado: baja el Decay.'
          : undefined,
    });

    const sustainScore = linearMatch(actual.sustain, target.sustain, 0.65);
    items.push({
      section: 'envelope',
      param: 'sustain',
      label: 'Sostén (Sustain)',
      score: sustainScore,
      status: statusFrom(sustainScore),
      hint:
        sustainScore < 0.85
          ? actual.sustain < target.sustain
            ? 'El tono se apaga al mantener la tecla: sube el Sustain.'
            : 'El objetivo es más percusivo: baja el Sustain.'
          : undefined,
    });

    const releaseScore = linearMatch(actual.release, target.release, 1.0);
    items.push({
      section: 'envelope',
      param: 'release',
      label: 'Cola (Release)',
      score: releaseScore,
      status: statusFrom(releaseScore),
      hint:
        releaseScore < 0.85
          ? actual.release < target.release
            ? 'Al soltar la tecla se corta en seco: sube el Release.'
            : 'La cola dura demasiado tras soltar: baja el Release.'
          : undefined,
    });
  }

  if (sections.includes('modulation')) {
    const depthScore = linearMatch(actual.lfoDepth, target.lfoDepth, 0.55);
    items.push({
      section: 'modulation',
      param: 'lfoDepth',
      label: 'Profundidad LFO',
      score: depthScore,
      status: statusFrom(depthScore),
      hint:
        depthScore < 0.85
          ? actual.lfoDepth < target.lfoDepth
            ? 'Falta movimiento periódico: sube la profundidad del LFO.'
            : 'Demasiada modulación: reduce la profundidad del LFO.'
          : undefined,
    });

    if (target.lfoDepth > 0.05) {
      const targetScore = actual.lfoTarget === target.lfoTarget ? 1 : 0;
      items.push({
        section: 'modulation',
        param: 'lfoTarget',
        label: 'Destino LFO',
        score: targetScore,
        status: statusFrom(targetScore),
        hint:
          targetScore < 1
            ? 'Fíjate qué oscila: el brillo (Filtro), la nota (Afinación) o el volumen (Trémolo).'
            : undefined,
      });

      const rateScore = linearMatch(actual.lfoRate, target.lfoRate, 4.5);
      items.push({
        section: 'modulation',
        param: 'lfoRate',
        label: 'Velocidad LFO',
        score: rateScore,
        status: statusFrom(rateScore),
        hint:
          rateScore < 0.85
            ? actual.lfoRate < target.lfoRate
              ? 'El vaivén es más lento que el objetivo: sube LFO Rate.'
              : 'El vaivén es demasiado rápido: baja LFO Rate.'
            : undefined,
      });
    }
  }

  const avg =
    items.length === 0 ? 0 : items.reduce((acc, it) => acc + it.score, 0) / items.length;
  const totalScore = Math.round(avg * 100);
  const weakest = [...items].sort((a, b) => a.score - b.score)[0];

  let topAdvice = '¡Clavado! Has replicado el carácter del tono objetivo.';
  if (totalScore < passThreshold && weakest?.hint) {
    topAdvice = weakest.hint;
  } else if (totalScore < 95 && weakest?.hint) {
    topAdvice = `Muy cerca (${totalScore}%). Ajuste fino: ${weakest.hint}`;
  }

  return {
    totalScore,
    passed: totalScore >= passThreshold,
    items,
    topAdvice,
  };
}
