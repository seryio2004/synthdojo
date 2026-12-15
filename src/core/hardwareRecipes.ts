import type { HardwareSynth } from './hardwareGuides';

export type GuidedRecipe = {
  title: string;
  steps: { controlId: string; instruction: string }[];
};

export const HARDWARE_RECIPES: Record<HardwareSynth['id'], GuidedRecipe[]> = {
  'mvave-fm1': [
    { title: 'Campana FM metálica', steps: [
      { controlId: 'fm1-presets', instruction: 'Con SEQ apagado, carga una campana como punto de partida.' },
      { controlId: 'fm1-algorithm', instruction: 'Observa el diagrama y prueba cómo cambian las conexiones de los operadores.' },
      { controlId: 'fm1-edit', instruction: 'Entra en EDIT y toca la tecla de un operador modulador según el diagrama.' },
      { controlId: 'fm1-select', instruction: 'Selecciona la primera página del operador para acceder a afinación y nivel.' },
      { controlId: 'fm1-knob2', instruction: 'Ajusta FreqCoarse y escucha cómo cambia la relación de frecuencias.' },
      { controlId: 'fm1-knob4', instruction: 'Sube Out Level del modulador poco a poco para aumentar el brillo metálico.' },
      { controlId: 'fm1-env', instruction: 'Activa ENV: ataque corto, sustain bajo y release medio en KNOB 1–4.' },
    ] },
    { title: 'Secuencia de piano eléctrico', steps: [
      { controlId: 'fm1-seq', instruction: 'Desactiva ARP y activa SEQ; pulsa REC para empezar a introducir notas.' },
      { controlId: 'fm1-select', instruction: 'En la página 2 elige un piano eléctrico con Voice (KNOB 1); PRESETS no selecciona el sonido en SEQ.' },
      { controlId: 'fm1-seq', instruction: 'Toca una línea breve en el teclado y pulsa REC de nuevo para terminar.' },
      { controlId: 'fm1-play', instruction: 'Pulsa PLAY / STOP para escuchar el patrón.' },
      { controlId: 'fm1-select', instruction: 'En la página 2 ajusta tempo y gate; en la página 3 añade un poco de swing.' },
    ] },
  ],
  'arturia-microfreak': [
    { title: 'Wavetable que respira', steps: [
      { controlId: 'mf-type', instruction: 'Selecciona el modelo Wavetable en el oscilador digital.' },
      { controlId: 'mf-wave', instruction: 'Elige una tabla y mantén una nota en el teclado capacitivo.' },
      { controlId: 'mf-timbre', instruction: 'Recorre las posiciones de la tabla y deja un punto intermedio.' },
      { controlId: 'mf-matrix', instruction: 'Selecciona LFO → Timbre, pulsa MATRIX y añade poca modulación.' },
      { controlId: 'mf-lfo-rate', instruction: 'Elige una velocidad lenta para una transformación gradual.' },
      { controlId: 'mf-cutoff', instruction: 'Cierra ligeramente el filtro en LP para suavizar los armónicos altos.' },
    ] },
    { title: 'Arpegio con barrido analógico', steps: [
      { controlId: 'mf-type', instruction: 'Elige Basic Waves para una fuente rica en armónicos.' },
      { controlId: 'mf-arp-seq', instruction: 'Con Shift + Arp / Seq elige Arp; actívalo y mantén un acorde.' },
      { controlId: 'mf-resonance', instruction: 'Añade resonancia moderada para realzar el barrido.' },
      { controlId: 'mf-cutoff', instruction: 'Mueve CUTOFF lentamente en modo LP mientras suenan las notas.' },
      { controlId: 'mf-attack', instruction: 'Activa Amp Mod y deja ATTACK corto para articular cada nota.' },
    ] },
  ],
  'korg-minilogue-xd': [
    { title: 'Pad polifónico cálido', steps: [
      { controlId: 'mxd-voice', instruction: 'Selecciona POLY para disponer de cuatro voces.' },
      { controlId: 'mxd-shape', instruction: 'Elige sierra en VCO 1, ajusta SHAPE y mezcla VCO 2 ligeramente desafinado.' },
      { controlId: 'mxd-attack', instruction: 'Sube ATTACK de AMP EG para que los acordes entren gradualmente.' },
      { controlId: 'mxd-release', instruction: 'Aumenta RELEASE para unir los acordes al soltar las teclas.' },
      { controlId: 'mxd-cutoff', instruction: 'Cierra parcialmente el filtro para un pad oscuro.' },
      { controlId: 'mxd-fx-depth', instruction: 'Selecciona REV, activa el efecto y añade DEPTH con moderación.' },
    ] },
    { title: 'Brass analógico y digital', steps: [
      { controlId: 'mxd-voice', instruction: 'Elige POLY y toca acordes cortos de tres o cuatro notas.' },
      { controlId: 'mxd-multi', instruction: 'Selecciona VPM en el Multi-Engine, elige TYPE y mezcla poco nivel MULTI.' },
      { controlId: 'mxd-attack', instruction: 'Ajusta ATTACK corto, pero no completamente instantáneo.' },
      { controlId: 'mxd-cutoff', instruction: 'Abre CUTOFF para un brass brillante.' },
      { controlId: 'mxd-resonance', instruction: 'Mantén RESONANCE baja para conservar el cuerpo del acorde.' },
      { controlId: 'mxd-release', instruction: 'Acorta RELEASE para dejar huecos entre golpes.' },
    ] },
  ],
  'roland-s1': [
    { title: 'Bajo ácido estilo SH-101', steps: [
      { controlId: 's1-saw', instruction: 'Usa sierra como fuente principal; baja pulso, sub y ruido para escucharla sola.' },
      { controlId: 's1-step', instruction: 'Entra en STEP, introduce una línea de bajo y pulsa PLAY.' },
      { controlId: 's1-cutoff', instruction: 'Baja FREQ para dejar el sonido oscuro entre ataques.' },
      { controlId: 's1-resonance', instruction: 'Sube RESO moderadamente para dar el carácter ácido.' },
      { controlId: 's1-filter-env', instruction: 'Añade ENV para abrir el filtro en cada nota.' },
      { controlId: 's1-decay', instruction: 'Con ATTACK corto y SUSTAIN bajo, ajusta DECAY para un golpe definido.' },
    ] },
    { title: 'Lead con OSC Draw y eco', steps: [
      { controlId: 's1-draw', instruction: 'Pulsa SHIFT + 5, activa OSC Draw y dibuja la forma con los pads y TEMPO / VALUE.' },
      { controlId: 's1-saw', instruction: 'Baja la sierra y sube el nivel de pulso para escuchar la onda dibujada.' },
      { controlId: 's1-cutoff', instruction: 'Abre FREQ y mantén RESO moderada.' },
      { controlId: 's1-lfo-rate', instruction: 'Añade poco LFO al oscilador y ajusta RATE para un vibrato suave.' },
      { controlId: 's1-delay', instruction: 'Añade DELAY para obtener una cola rítmica sin tapar la frase.' },
    ] },
  ],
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
  'teenage-op1-field': [
    { title: 'Grabar un sketch en TAPE', steps: [
      { controlId: 'op1-synth', instruction: 'Pulsa SYNTH y elige un motor de bajo; ajusta el timbre con los encoders.' },
      { controlId: 'op1-tape', instruction: 'Pasa a TAPE para ver la cinta de cuatro pistas estéreo.' },
      { controlId: 'op1-t1-t4', instruction: 'Selecciona la pista 1 con T1 antes de grabar.' },
      { controlId: 'op1-keyboard', instruction: 'Toca una línea de bajo corta en el teclado.' },
      { controlId: 'op1-transport', instruction: 'Mantén REC mientras tocas y pulsa STOP al terminar.' },
      { controlId: 'op1-keys-1-4', instruction: 'Marca Loop In (1), Loop Out (2) y activa el bucle (3) para grabar capas en T2–T4.' },
    ] },
    { title: 'Kit de DRUM con filtro y LFO', steps: [
      { controlId: 'op1-drum', instruction: 'Pulsa DRUM para entrar en el modo de percusión y sampler.' },
      { controlId: 'op1-keyboard', instruction: 'Toca las teclas para oír los sonidos del kit y encuentra bombo, caja y hi-hat.' },
      { controlId: 'op1-t1-t4', instruction: 'Pulsa T1 para el kit, T2 para la envolvente, T3 para el efecto y T4 para el LFO.' },
      { controlId: 'op1-orange', instruction: 'Añade modulación con el encoder naranja y ajusta su profundidad.' },
      { controlId: 'op1-sequencer', instruction: 'Pulsa SHIFT + SEQUENCER para elegir Finger o Pattern y dispara un ritmo.' },
      { controlId: 'op1-transport', instruction: 'Graba el patrón en cinta con REC y escúchalo con PLAY; detén con STOP.' },
    ] },
  ],
  'behringer-crave': [
    { title: 'Bajo ácido con el secuenciador', steps: [
      { controlId: 'crv-shape', instruction: 'Elige la onda de sierra como fuente principal en el VCO 3340.' },
      { controlId: 'crv-vco', instruction: 'Afina FREQUENCY en una zona grave de bajo.' },
      { controlId: 'crv-sequencer', instruction: 'Activa unos cuantos pasos para crear el ritmo (usa PAGE para hasta 32 pasos).' },
      { controlId: 'crv-cutoff', instruction: 'Cierra el cutoff y súbelo poco a poco con RESONANCE moderada.' },
      { controlId: 'crv-decay', instruction: 'Con SUSTAIN OFF y ATTACK mínimo, ajusta DECAY corto para que cada paso tenga pegada.' },
      { controlId: 'crv-transport', instruction: 'Pulsa PLAY/STOP para escuchar el patrón y ajusta TEMPO / GATE LENGTH.' },
    ] },
    { title: 'LFO lento sobre el filtro', steps: [
      { controlId: 'crv-lfo-rate', instruction: 'Pon un LFO RATE lento y elige onda triangular en LFO SHAPE.' },
      { controlId: 'crv-vcf-mod-src', instruction: 'Selecciona LFO en MOD SOURCE (VCF) y sube VCF MOD con moderación.' },
      { controlId: 'crv-cutoff', instruction: 'Deja el cutoff en una zona media para que el LFO tenga margen de barrido.' },
      { controlId: 'crv-sequencer', instruction: 'Mantén una nota o un patrón corto mientras ajustas RESONANCE.' },
    ] },
  ],
  'novation-circuit-tracks': [
    { title: 'Ritmo básico con batería y synth', steps: [
      { controlId: 'ct-drum-tracks', instruction: 'Pulsa Drum 1 y programa un bombo y una caja en los pasos deseados.' },
      { controlId: 'ct-pads', instruction: 'Toca los pads para escuchar el kit y activa los pasos del patrón.' },
      { controlId: 'ct-synth-tracks', instruction: 'Cambia a Synth 1 y toca un acorde o una nota basada en el ritmo.' },
      { controlId: 'ct-osc', instruction: 'Ajusta el macro 1 para dar el timbre al synth.' },
      { controlId: 'ct-filter', instruction: 'Mueve el macro 5 mientras suena el patrón para esculpir el brillo.' },
      { controlId: 'ct-play', instruction: 'Inicia y detiene la reproducción para escuchar la mezcla.' },
    ] },
    { title: 'Transición de filtro y grabación en vivo', steps: [
      { controlId: 'ct-rec', instruction: 'Activa REC y elige una pista con el patrón ya sonando.' },
      { controlId: 'ct-fx-btn', instruction: 'Abre FX para elegir delay/reverb o sube el macro 8 del patch mientras grabas.' },
      { controlId: 'ct-master-filter', instruction: 'Usa el filtro maestro para cerrar y abrir toda la mezcla en la transición.' },
      { controlId: 'ct-volume', instruction: 'Ajusta el volumen general para escuchar el resultado sin saturar.' },
    ] },
  ],
  'korg-electribe': [
    { title: 'Base rítmica y bajo ácido en 16 pasos', steps: [
      { controlId: 'elc-trigger-seq', instruction: 'Pulsa TRIGGER para elegir el bombo y cambia a SEQUENCER para programar pasos 1, 5, 9 y 13.' },
      { controlId: 'elc-osc-type', instruction: 'Selecciona una parte de sinte y gira OSCILLATOR para elegir una onda de sierra.' },
      { controlId: 'elc-kbd-chord', instruction: 'Pulsa KEYBOARD y graba una línea de bajo sencilla con los 16 pads.' },
      { controlId: 'elc-cutoff', instruction: 'Activa LPF, baja CUTOFF y sube RESONANCE y EG INT para dar carácter ácido.' },
      { controlId: 'elc-transport', instruction: 'Pulsa PLAY y luego REC para grabar un barrido de filtro en tiempo real.' },
    ] },
    { title: 'Break en directo con Touch Pad y Step Jump', steps: [
      { controlId: 'elc-mfx-send', instruction: 'Activa MFX SEND en las partes de sinte y platos, dejando el bombo seco.' },
      { controlId: 'elc-touch-modes', instruction: 'Pulsa MASTER FX (y MFX HOLD si quieres congelar el efecto).' },
      { controlId: 'elc-touchpad', instruction: 'Desliza el dedo por el Touch Pad X/Y para abrir un break de filtro o delay.' },
      { controlId: 'elc-jump-set', instruction: 'Cambia a STEP JUMP y mantén dos pads seguidos para hacer un redoble antes del drop.' },
      { controlId: 'elc-part-mute-erase', instruction: 'Usa PART MUTE para quitar y devolver el bombo justo al entrar el compás 1.' },
    ] },
  ],
};
