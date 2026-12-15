import type { HardwareSynth } from './hardwareGuides';

export type GuidedRecipe = {
  title: string;
  steps: { controlId: string; instruction: string }[];
};

export const HARDWARE_RECIPES: Record<HardwareSynth['id'], GuidedRecipe[]> = {
  'volca-drum': [
    { title: 'Bombo profundo', steps: [
      { controlId: 'vd-parts', instruction: 'Selecciona la parte 1 para construir el bombo.' },
      { controlId: 'vd-select-param', instruction: 'Selecciona SRC y elige una onda seno con LEVEL / VALUE.' },
      { controlId: 'vd-pitch', instruction: 'Baja PITCH hasta obtener un cuerpo grave.' },
      { controlId: 'vd-mod', instruction: 'Aumenta la modulación de tono y su velocidad para crear el ataque.' },
      { controlId: 'vd-eg', instruction: 'Ajusta RELEASE corto para dejar espacio entre golpes.' },
    ] },
    { title: 'Metal resonante', steps: [
      { controlId: 'vd-select-param', instruction: 'Selecciona una fuente de ruido o sierra.' },
      { controlId: 'vd-steps', instruction: 'Activa unos pocos pasos separados para oír la cola.' },
      { controlId: 'vd-send', instruction: 'Sube SEND para alimentar el resonador.' },
      { controlId: 'vd-waveguide', instruction: 'Explora BODY, TUNE y DECAY hasta lograr una cola metálica afinada.' },
    ] },
  ],
  'digitakt-v2': [
    { title: 'Batería filtrada', steps: [
      { controlId: 'dt-tracks', instruction: 'Selecciona una pista de percusión.' },
      { controlId: 'dt-src', instruction: 'Carga una muestra de batería y ajusta su punto de inicio.' },
      { controlId: 'dt-trig', instruction: 'Programa varios golpes para escuchar el cambio en bucle.' },
      { controlId: 'dt-fltr', instruction: 'Baja la frecuencia del filtro y añade un poco de resonancia.' },
      { controlId: 'dt-amp', instruction: 'Acorta la envolvente para obtener golpes secos.' },
    ] },
    { title: 'Textura con movimiento', steps: [
      { controlId: 'dt-src', instruction: 'Elige una muestra sostenida y ajusta su afinación.' },
      { controlId: 'dt-mod', instruction: 'Asigna un LFO lento a la frecuencia del filtro con poca profundidad.' },
      { controlId: 'dt-fx', instruction: 'Añade delay o reverb de forma gradual.' },
      { controlId: 'dt-transport', instruction: 'Reproduce el patrón y escucha el movimiento de la textura.' },
    ] },
  ],
  'td3-acid': [
    { title: 'Línea Acid', steps: [
      { controlId: 'td3-mode', instruction: 'Selecciona PATTERN WRITE para editar un patrón.' },
      { controlId: 'td3-pitch-fn', instruction: 'Entra en PITCH MODE e introduce notas con el teclado.' },
      { controlId: 'td3-time-mod', instruction: 'Añade SLIDE y ACCENT a algunas notas; introduce su ritmo en TIME MODE.' },
      { controlId: 'td3-mode', instruction: 'Vuelve a PATTERN PLAY e inicia la reproducción con START/STOP.' },
      { controlId: 'td3-cutoff', instruction: 'Barre CUTOFF lentamente mientras escuchas el patrón.' },
    ] },
    { title: 'Bajo áspero', steps: [
      { controlId: 'td3-wave', instruction: 'Selecciona la onda de sierra para un bajo rico en armónicos.' },
      { controlId: 'td3-reso', instruction: 'Sube RESONANCE moderadamente para destacar el filtro.' },
      { controlId: 'td3-envmod', instruction: 'Aumenta ENV MOD para abrir el filtro en cada nota.' },
      { controlId: 'td3-decay', instruction: 'Ajusta DECAY para controlar la duración del barrido.' },
      { controlId: 'td3-dist', instruction: 'Activa la distorsión y añade cantidad poco a poco.' },
    ] },
  ],
  'pocket-operator': [
    { title: 'Primer patrón', steps: [
      { controlId: 'po-sound', instruction: 'Mantén SOUND y elige un sonido con la matriz.' },
      { controlId: 'po-write', instruction: 'Activa WRITE para introducir pasos.' },
      { controlId: 'po-matrix', instruction: 'Programa golpes en los pasos 1, 5, 9 y 13.' },
      { controlId: 'po-play', instruction: 'Pulsa PLAY para escuchar el patrón.' },
      { controlId: 'po-knobs', instruction: 'Explora A y B: sus parámetros dependen del modelo seleccionado.' },
    ] },
    { title: 'Transición con efectos', steps: [
      { controlId: 'po-pattern', instruction: 'Selecciona un patrón que ya tenga notas.' },
      { controlId: 'po-play', instruction: 'Inicia la reproducción del patrón.' },
      { controlId: 'po-fx', instruction: 'Mantén FX y pulsa la matriz para aplicar los efectos disponibles en tu modelo.' },
      { controlId: 'po-pattern', instruction: 'Suelta el efecto y encadena patrones manteniendo PATTERN y pulsando sus números.' },
    ] },
  ],
};
