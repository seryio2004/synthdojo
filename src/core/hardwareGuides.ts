import { INIT_PATCH, type SynthPatch } from './patch';

export type ControlKind = 'knob' | 'button' | 'switch' | 'combo' | 'pad';

export type HardwareControl = {
  id: string;
  label: string; // Serigrafía real en el sinte
  section: string;
  kind: ControlKind;
  summary: string;
  whatItDoes: string;
  howToUse: string;
  proTip?: string;
  /** Coordenadas relativas (0-100) para el mapa interactivo del panel frontal */
  pos: { x: number; y: number; w?: number; h?: number };
};

export type HardwareRecipe = {
  title: string;
  goal: string;
  steps: string[];
};

export type HardwareShortcut = {
  combo: string;
  action: string;
};

export type HardwareSynth = {
  id: 'volca-drum' | 'digitakt-v2' | 'td3-acid';
  name: string;
  brand: string;
  aka: string;
  type: string;
  accentColor: string;
  panelBg: string;
  imageUrl: string;
  summary: string;
  signalFlow: string[];
  sections: string[];
  controls: HardwareControl[];
  shortcuts: HardwareShortcut[];
  recipes: HardwareRecipe[];
  labPatch?: SynthPatch;
};

export const HARDWARE_SYNTHS: HardwareSynth[] = [
  {
    id: 'volca-drum',
    imageUrl: '/synths/volca-drum.png',
    name: 'Volca Drum',
    brand: 'Korg',
    aka: 'Sintetizador digital de percusión (6 partes)',
    type: 'Percusión DSP · Doble capa + Waveguide',
    accentColor: '#D4844A',
    panelBg: '#1D1B1A',
    summary:
      'No usa samples: sintetiza cada golpe en tiempo real con 6 partes independientes. Cada parte tiene 2 capas (Layer 1 y 2) con oscilador (SRC), modulador (MOD) y envolvente (EG), más el resonador físico Waveguide en la mitad dorada.',
    signalFlow: [
      'SRC (Wave × 2 capas)',
      'PITCH / MOD (Amount·Rate)',
      'EG (Attack·Release)',
      'BIT / FOLD / DRIVE / GAIN',
      'SEND → WAVEGUIDE (Decay·Body·Tune)',
    ],
    sections: ['Capas y Selección', 'Síntesis (SRC/MOD/EG)', 'Waveguide y Global', 'Secuenciador'],
    controls: [
      {
        id: 'vd-oled',
        label: 'PANTALLA OLED (LAY 1-2 · SRC · MOD · EG)',
        section: 'Capas y Selección',
        kind: 'button',
        summary: 'Muestra la capa activa, las formas de onda SRC/MOD/EG y el modelo Waveguide.',
        whatItDoes:
          'Visualiza en tiempo real si estás editando Layer 1, Layer 2 o LAY 1-2, el icono de oscilador/modulación/envolvente seleccionado y la animación del resonador (Tubo o Cuerda).',
        howToUse:
          'Mírala al girar SELECT / PARAM para navegar por las formas de onda SRC, tipos de MOD, curvas de EG y efectos por parte (BIT, FOLD, DRIVE, PAN).',
        pos: { x: 27.5, y: 12, w: 22.5, h: 16 },
      },
      {
        id: 'vd-level',
        label: 'LEVEL / VALUE',
        section: 'Capas y Selección',
        kind: 'knob',
        summary: 'Volumen de la capa (o valor del parámetro seleccionado con SELECT PARAM).',
        whatItDoes:
          'En modo normal ajusta el volumen de Layer 1, Layer 2 o ambas. Cuando eliges un sub-parámetro con SELECT PARAM (como SRC, BIT, FOLD, DRIVE o PAN), este mando cambia su valor.',
        howToUse:
          'Gira SELECT PARAM hasta elegir el parámetro que quieres editar y luego gira LEVEL / VALUE para ajustarlo.',
        pos: { x: 8.5, y: 29, w: 8.5, h: 10.5 },
      },
      {
        id: 'vd-mod',
        label: 'MOD (AMOUNT / RATE)',
        section: 'Síntesis (SRC/MOD/EG)',
        kind: 'knob',
        summary: 'Profundidad (AMOUNT) y velocidad (RATE) de la modulación de tono.',
        whatItDoes:
          'Aplica un barrido de tono (pitch envelope) o modulación rápida al oscilador. Es lo que convierte una onda seno plana en un bombo con pegada o en una percusión metálica FM.',
        howToUse:
          'Sube AMOUNT para dar "punch" al golpe y ajusta RATE para decidir si el barrido cae en un instante (kick) o oscila (sonidos robóticos/metálicos).',
        pos: { x: 18.5, y: 29, w: 16.0, h: 10.5 },
      },
      {
        id: 'vd-select-param',
        label: 'SELECT / PARAM',
        section: 'Síntesis (SRC/MOD/EG)',
        kind: 'knob',
        summary: 'Encoder principal para elegir SRC (onda), tipo de MOD, curva EG y FX (BIT/FOLD/DRIVE/PAN).',
        whatItDoes:
          'Navega por los parámetros de síntesis mostrados en la pantalla OLED: tipo de onda (Seno, Sierra, Ruido HPF/LPF/BPF), tipo de MOD, curva EG, Bit Reduction, Wavefolder, Drive y Pan.',
        howToUse:
          'Gíralo para mover el cursor en la pantalla OLED y luego usa LEVEL / VALUE para cambiar el valor o tipo seleccionado.',
        proTip: 'Presiona el encoder para alternar rápido entre parámetros principales y los efectos de textura (BIT/FOLD/DRIVE).',
        pos: { x: 36.2, y: 29, w: 8.5, h: 10.5 },
      },
      {
        id: 'vd-pitch',
        label: 'PITCH',
        section: 'Síntesis (SRC/MOD/EG)',
        kind: 'knob',
        summary: 'Afinación fundamental de la capa activa.',
        whatItDoes: 'Ajusta la frecuencia base del oscilador en la capa seleccionada (Layer 1, 2 o ambas).',
        howToUse: 'Bájalo para bombos profundos o súbelo para hi-hats, aros y clicks agudos.',
        pos: { x: 9.2, y: 40.2, w: 6.8, h: 9.8 },
      },
      {
        id: 'vd-eg',
        label: 'EG (ATTACK / RELEASE)',
        section: 'Síntesis (SRC/MOD/EG)',
        kind: 'knob',
        summary: 'Envolvente de volumen: tiempo de ataque (ATTACK) y cola (RELEASE).',
        whatItDoes:
          'ATTACK controla cuán rápido entra el golpe; RELEASE define cuánto tarda en apagarse. Un Release corto da hi-hats secos y clicks; largo da toms y platillos.',
        howToUse:
          'Deja ATTACK al mínimo para percusión seca y usa RELEASE para esculpir el tamaño del golpe en la mezcla.',
        pos: { x: 18.5, y: 40.2, w: 16.0, h: 9.8 },
      },
      {
        id: 'vd-send',
        label: 'SEND (→ Waveguide)',
        section: 'Waveguide y Global',
        kind: 'knob',
        summary: 'Cantidad de señal de la parte actual enviada al resonador Waveguide.',
        whatItDoes:
          'Decide cuánto de la parte seleccionada pasa por el resonador físico (Tubo o Cuerda). Cada una de las 6 partes tiene su propio nivel de SEND.',
        howToUse:
          'Déjalo en 0 en el bombo para mantener los graves limpios y súbelo en cajas, percusiones o claps para darles cuerpo metálico.',
        pos: { x: 36.8, y: 40.2, w: 6.8, h: 9.8 },
      },
      {
        id: 'vd-waveguide',
        label: 'WAVE GUIDE (DECAY / BODY / TUNE)',
        section: 'Waveguide y Global',
        kind: 'knob',
        summary: 'Resonador físico maestro tipo Tubo o Cuerda con 3 perillas en triángulo.',
        whatItDoes:
          'DECAY controla la duración de la resonancia, BODY ajusta el carácter/amortiguación armónica y TUNE afina la nota fundamental del resonador.',
        howToUse:
          'Sube SEND en una parte, cambia entre Tubo y Cuerda con FUNC + paso 11 (MODEL) y gira TUNE mientras suena para sacar melodías metálicas.',
        proTip: 'Graba movimientos de TUNE con REC (Motion) para crear líneas de percusión afinadas hipnóticas.',
        pos: { x: 52.5, y: 29.5, w: 16.0, h: 20.5 },
      },
      {
        id: 'vd-global',
        label: 'SWING / TEMPO / VOLUME',
        section: 'Waveguide y Global',
        kind: 'knob',
        summary: 'Groove (SWING), velocidad del reloj (TEMPO) y volumen general (VOLUME).',
        whatItDoes:
          'SWING desplaza las semicorcheas pares para dar groove humano; TEMPO ajusta el BPM (con luz parpadeante al pulso); VOLUME controla la salida principal.',
        howToUse: 'Añade un toque de SWING (entre 52% y 60%) en ritmos house o breakbeat para quitarles rigidez.',
        pos: { x: 73.0, y: 24.5, w: 23.0, h: 11.5 },
      },
      {
        id: 'vd-layer-buttons',
        label: 'EDIT/STEP · ACT. STEP (SLICE) · LAYER 1/2 (ACCENT)',
        section: 'Capas y Selección',
        kind: 'button',
        summary: 'Cambia de modo de edición, activa pasos/redobles (SLICE) y elige Layer 1, 2 o 1+2 (ACCENT).',
        whatItDoes:
          'EDIT/STEP alterna entre editar pasos y parámetros; ACT. STEP permite saltar pasos del compás (y con FUNC abre SLICE); LAYER 1/2 selecciona la capa a editar (y con FUNC abre ACCENT).',
        howToUse:
          'Pulsa LAYER 1/2 para trabajar Layer 1 (cuerpo) y Layer 2 (transitorio) por separado, o mantén FUNC + ACT. STEP para meter redobles SLICE.',
        pos: { x: 17.8, y: 50.5, w: 26.5, h: 10.0 },
      },
      {
        id: 'vd-func-rec',
        label: 'STEP JUMP · MUTE · PLAY · REC · FUNC',
        section: 'Secuenciador',
        kind: 'button',
        summary: 'Directo (Step Jump, Mute), guardar/cargar Kits y Programas, transporte y Shift (FUNC).',
        whatItDoes:
          'PLAY y REC controlan reproducción y grabación en vivo/Motion; MUTE silencia partes; STEP JUMP salta a cualquier paso; FUNC desbloquea LOAD/SAVE KIT, LOAD/SAVE PRG y las funciones de la cinta inferior.',
        howToUse:
          'Pulsa FUNC + MUTE (SAVE KIT) o FUNC + REC (SAVE PRG) para guardar tus sonidos y patrones.',
        pos: { x: 51.8, y: 50.5, w: 44.5, h: 10.0 },
      },
      {
        id: 'vd-parts',
        label: 'PARTS 1–6 (Cinta táctil izquierda)',
        section: 'Capas y Selección',
        kind: 'pad',
        summary: 'Las 6 partes de percusión (y pasos 1–6 en modo Step).',
        whatItDoes:
          'En modo normal tocan y seleccionan cada una de las 6 pistas de batería para editarla. En modo Step representan los pasos 1 a 6 del secuenciador.',
        howToUse: 'Toca una parte del 1 al 6 para seleccionarla, edita su sonido con las perillas negras y enciende sus pasos.',
        pos: { x: 4.5, y: 64.5, w: 33.8, h: 16.5 },
      },
      {
        id: 'vd-steps',
        label: 'PASOS 7–16 · COPY · CHOKE · RANDOMIZE · MODEL · MOTION · CLEAR',
        section: 'Secuenciador',
        kind: 'pad',
        summary: 'Pasos 7–16 del secuenciador + utilidades avanzadas manteniendo FUNC.',
        whatItDoes:
          'Con FUNC pulsado: 7 COPY, 8 CHOKE, 9 RANDOMIZE LAYER, 10 RANDOMIZE PATTERN, 11 MODEL (Tube/String), 12–14 MOTION (On/Off, Clr Part, Clr All) y 15–16 CLEAR (Part, All).',
        howToUse:
          'Mantén FUNC y pulsa 9 (LAYER) para generar sonidos aleatorios al instante o 10 (PATTERN) para crear ritmos nuevos.',
        pos: { x: 38.8, y: 64.5, w: 56.8, h: 16.5 },
      },
    ],
    shortcuts: [
      { combo: 'FUNC + 9 (RANDOMIZE LAYER)', action: 'Aleatoriza el sonido de la capa actual para inspirarte al instante.' },
      { combo: 'FUNC + 10 (RANDOMIZE PATTERN)', action: 'Aleatoriza el patrón de pasos de la parte seleccionada.' },
      { combo: 'FUNC + 11 (MODEL: TUBE / STRING)', action: 'Alterna el resonador Waveguide entre Tubo cilíndrico y Cuerda.' },
      { combo: 'FUNC + 8 (CHOKE)', action: 'Activa Choke para que una parte corte a otra (ideal para Hi-Hat cerrado/abierto).' },
      { combo: 'FUNC + 12 (MOTION ON/OFF)', action: 'Activa o desactiva la reproducción de automatizaciones de mandos grabadas.' },
      { combo: 'FUNC + ACT. STEP (SLICE) / LAYER 1/2 (ACCENT)', action: 'Edita redobles (Slice) o golpes acentuados (Accent) paso a paso.' },
    ],
    recipes: [
      {
        title: 'Bombo Techno seco con pegada',
        goal: 'Construir un kick profundo con transitorio limpio usando las 2 capas.',
        steps: [
          'Selecciona PART 1 y pulsa LAYER 1/2 hasta ver solo Layer 1 en la pantalla OLED.',
          'Con SELECT PARAM elige SRC = Seno, pon PITCH bajo y EG RELEASE medio.',
          'Sube MOD AMOUNT y ajusta MOD RATE rápido para crear el golpe grave con caída de tono.',
          'Pulsa LAYER 1/2 para pasar a Layer 2, pon SRC = Ruido HPF, EG RELEASE muy corto y LEVEL suave para el "click".',
          'Deja SEND en 0 para mantener los subgraves limpios y sube un poco DRIVE desde SELECT PARAM.',
        ],
      },
      {
        title: 'Percusión metálica industrial con Waveguide',
        goal: 'Sacar texturas mecánicas afinadas sobre un patrón simple.',
        steps: [
          'En PART 4 elige SRC = Sierra o Ruido BPF y sube FOLD desde SELECT PARAM + LEVEL/VALUE.',
          'Enciende varios pasos irregulares (ej. 3, 7, 12, 15) y aplica SLICE (FUNC + ACT. STEP) en el paso 15.',
          'Sube la perilla SEND de la Parte 4 al 70% y ajusta DECAY y BODY en el triángulo WAVE GUIDE.',
          'Pulsa REC y mueve TUNE en tiempo real para grabar melodías metálicas con Motion Sequence.',
        ],
      },
    ],
  },

  {
    id: 'digitakt-v2',
    imageUrl: '/synths/digitakt-ii.png',
    name: 'Digitakt II (v2)',
    brand: 'Elektron',
    aka: 'Drum Computer & Stereo Sampler de 16 pistas · 128 pasos',
    type: 'Sampler Estéreo · 16 Pistas · 3 LFOs · Secuenciador Euclidiano',
    accentColor: '#5FA58A',
    panelBg: '#16181A',
    summary:
      'La evolución total del clásico de Elektron: 16 pistas configurables libremente como Audio Estéreo o MIDI, secuenciador de hasta 128 pasos (8 páginas), 5 máquinas SRC (Oneshot, Werp, Stretch, Repitch, Grid), filtros intercambiables (incluidos Comb y EQ), 3 LFOs por pista (en MOD), Chorus y secuenciador Euclidiano.',
    signalFlow: [
      'SRC (Estéreo · 5 Machines)',
      'FLTR (Multi/LP4/Comb/EQ + Base-Width)',
      'AMP (ADSR + Overdrive)',
      'MOD (3× LFOs por pista)',
      'FX (Chorus + Delay + Reverb + Comp)',
    ],
    sections: ['Páginas de Parámetros', 'Encoders A–H', 'Secuenciador 128p y P-Locks', 'Workflow y Directo'],
    controls: [
      {
        id: 'dt-vol-data',
        label: 'MAIN VOLUME · LEVEL/DATA (Preset Pool)',
        section: 'Workflow y Directo',
        kind: 'knob',
        summary: 'Volumen maestro y encoder principal de navegación / nivel de pista / Preset Pool.',
        whatItDoes:
          'Main Volume controla la salida general. Level/Data ajusta el volumen de la pista seleccionada, navega por menús y al pulsarlo abre el Preset Pool para cambiar sonidos al vuelo.',
        howToUse:
          'Gira Level/Data para mezclar pistas rápido o pulsa FUNC + Level/Data para explorar el Preset Pool.',
        pos: { x: 5.0, y: 21.5, w: 9.5, h: 22.0 },
      },
      {
        id: 'dt-encoders',
        label: 'ENCODERS A–H',
        section: 'Encoders A–H',
        kind: 'knob',
        summary: '8 encoders infinitos (A–D arriba, E–H abajo) que controlan la página OLED activa.',
        whatItDoes:
          'Girar normal = ajuste fino; presionar + girar = saltos rápidos; FUNC + presionar = reset del parámetro a su valor por defecto.',
        howToUse:
          'Mantén un paso en Grid Rec y gira cualquiera de los 8 encoders A–H para grabar un Parameter Lock instantáneo.',
        pos: { x: 50.5, y: 21.5, w: 45.0, h: 20.5 },
      },
      {
        id: 'dt-trig',
        label: 'TRIG (Quantize)',
        section: 'Páginas de Parámetros',
        kind: 'button',
        summary: 'Nota, velocity, duración, Trig Conditions, Euclidiano y (con FUNC) Quantize.',
        whatItDoes:
          'Define la nota, velocity, length y probabilidad/condición de cada paso (ej. 1:4 o 50%). También aloja el Secuenciador Euclidiano y con FUNC + TRIG abre el menú de cuantización.',
        howToUse:
          'Mantén un paso pulsado y ajusta COND para que un fill suene cada 4 vueltas, o activa Euclidiano en la página TRIG.',
        pos: { x: 51.5, y: 44.0, w: 6.8, h: 7.2 },
      },
      {
        id: 'dt-src',
        label: 'SRC (Machine)',
        section: 'Páginas de Parámetros',
        kind: 'button',
        summary: 'Motor estéreo con 5 máquinas: Oneshot, Werp, Stretch, Repitch y Grid.',
        whatItDoes:
          'Controla el sample estéreo (Tune, Start, Length, Loop, Slice). Con FUNC + SRC abres el selector de Machine para cambiar entre Oneshot, Grid (troceo en slices), Werp, Stretch, Repitch o pista MIDI.',
        howToUse:
          'Pulsa FUNC + SRC → elige GRID para trocear un breakbeat en 16 slices y disparar cada golpe con P-Locks.',
        proTip: 'Cualquiera de las 16 pistas puede ser Audio Estéreo o MIDI desde FUNC + SRC.',
        pos: { x: 58.8, y: 44.0, w: 6.8, h: 7.2 },
      },
      {
        id: 'dt-fltr',
        label: 'FLTR (Setup)',
        section: 'Páginas de Parámetros',
        kind: 'button',
        summary: 'Filtro intercambiable (Multi-Mode, LP4, Comb−/+, EQ) + Base-Width.',
        whatItDoes:
          'Filtro principal con envolvente ADSR más filtro Base-Width en su segunda página. Con FUNC + FLTR (Setup) cambias la máquina de filtro entre Multi-Mode, LP4, Comb−/+, EQ y Legacy.',
        howToUse:
          'Pulsa FUNC + FLTR para elegir Comb+ sobre una percusión y sacar resonancias metálicas afinadas.',
        pos: { x: 66.0, y: 44.0, w: 6.8, h: 7.2 },
      },
      {
        id: 'dt-amp',
        label: 'AMP (Sequencer)',
        section: 'Páginas de Parámetros',
        kind: 'button',
        summary: 'Envolvente de volumen, Overdrive, Panorama y envíos a Chorus, Delay y Reverb.',
        whatItDoes:
          'Ajusta Attack, Hold, Decay/Release, Overdrive, Pan y envíos independientes a Chorus, Delay y Reverb. Con FUNC + AMP abre ajustes de Sequencer.',
        howToUse:
          'Usa P-Locks en los envíos de Delay/Reverb para mandar solo un golpe puntual al espacio.',
        pos: { x: 73.2, y: 44.0, w: 6.8, h: 7.2 },
      },
      {
        id: 'dt-fx',
        label: 'FX (Send FX)',
        section: 'Páginas de Parámetros',
        kind: 'button',
        summary: 'Efectos por pista (Bit, SRR, Overdrive) y Send FX globales (Chorus, Delay, Reverb, Comp).',
        whatItDoes:
          'Controla la degradación/saturación de la pista y con FUNC + FX (Send FX) abre el Chorus, Delay, Reverb y el Compresor Master estéreo con Sidechain.',
        howToUse:
          'Pulsa FUNC + FX hasta el Compresor, pon SCS = T1 (tu bombo) y ajusta Threshold para conseguir pegada club.',
        pos: { x: 80.4, y: 44.0, w: 6.8, h: 7.2 },
      },
      {
        id: 'dt-mod',
        label: 'MOD (Mixer · 3× LFO)',
        section: 'Páginas de Parámetros',
        kind: 'button',
        summary: 'Los 3 LFOs asignables por pista y (con FUNC) el Mixer de las 16 pistas.',
        whatItDoes:
          'Pulsa MOD repetidamente para alternar entre LFO 1, LFO 2 y LFO 3 (un LFO puede modular a otro LFO). Con FUNC + MOD abres el Mixer general y las entradas externas.',
        howToUse:
          'Asigna LFO 1 (onda RND en modo HOLD) a Slice o Sample Start, y LFO 2 a Pan para dar vida estéreo.',
        pos: { x: 87.6, y: 44.0, w: 6.8, h: 7.2 },
      },
      {
        id: 'dt-func',
        label: 'FUNC (Tecla naranja Shift)',
        section: 'Workflow y Directo',
        kind: 'button',
        summary: 'Tecla Shift maestra naranja: accede a todas las funciones escritas en amarillo.',
        whatItDoes:
          'Combinada con cualquier botón ejecuta su función secundaria en amarillo (Machine, Setup, Send FX, Mixer, Copy/Clear/Paste, Save/Reload, Mute Mode, Fill/Setup).',
        howToUse:
          'Regla de oro antes de experimentar en directo: FUNC + YES guarda el patrón temporal; FUNC + NO lo restaura al instante.',
        pos: { x: 6.5, y: 48.5, w: 8.5, h: 6.2 },
      },
      {
        id: 'dt-left-col',
        label: 'KB (Setup) · TRK (Mute Mode) · PTN (Bank) · SONG (Edit)',
        section: 'Workflow y Directo',
        kind: 'button',
        summary: 'Modo teclado, selección de pista/Mutes, cambio de patrón/banco y Song Mode.',
        whatItDoes:
          'KB activa el teclado cromático en los botones 1–16; TRK selecciona pistas (y FUNC + TRK abre Mute Mode); PTN cambia patrones (FUNC + PTN = Bank); SONG encadena patrones.',
        howToUse:
          'Mantén TRK pulsado y gira cualquier encoder A–H para aplicar CONTROL ALL a todas las pistas de audio a la vez.',
        pos: { x: 6.5, y: 55.8, w: 8.5, h: 30.5 },
      },
      {
        id: 'dt-utils',
        label: 'PERFORM · SAVE PROJ · SAMPLES · TAP TEMPO',
        section: 'Workflow y Directo',
        kind: 'button',
        summary: 'Perform Kit, ajustes/guardar proyecto, muestreo directo (Samples) y Tap Tempo.',
        whatItDoes:
          'Perform permite retorcer el kit en directo sin sobrescribir el patrón; la rueda dentada abre Settings (y FUNC = Save Proj); Samples abre el sampler/browser; el metrónomo ajusta BPM y Tap Tempo.',
        howToUse:
          'Activa Perform Kit antes de un directo para improvisar con filtros y envíos sin riesgo de perder tu kit.',
        pos: { x: 18.5, y: 48.5, w: 28.5, h: 7.2 },
      },
      {
        id: 'dt-transport',
        label: '● REC (Copy) · ▶ PLAY (Clear) · ■ STOP (Paste)',
        section: 'Secuenciador 128p y P-Locks',
        kind: 'button',
        summary: 'Grid Recording, Live Recording, reproducción y Copy / Clear / Paste con FUNC.',
        whatItDoes:
          'REC = edición paso a paso; REC + PLAY = grabación en vivo (incluyendo movimiento de perillas). Con FUNC: REC copia, PLAY borra y STOP pega pasos, páginas o patrones.',
        howToUse:
          'Usa FUNC + REC / FUNC + STOP para copiar una página de 16 pasos o un sonido completo a otra pista en un segundo.',
        pos: { x: 18.5, y: 56.2, w: 28.5, h: 7.2 },
      },
      {
        id: 'dt-yes-no-arrows',
        label: 'YES (Save) · NO (Reload) · FLECHAS (Trig Mode / μTime)',
        section: 'Secuenciador 128p y P-Locks',
        kind: 'button',
        summary: 'Confirmar/Guardar, Cancelar/Reload, Trig Modes (▲/▼) y Microtiming (◄/►).',
        whatItDoes:
          'YES/NO confirman y con FUNC guardan/restauran el patrón temporal. Flechas ▲/▼ cambian octava o Trig Mode (FUNC + ▲/▼: Velocity, Retrig, Preset Pool, Slices). Flechas ◄/► desplazan Microtiming (μTime).',
        howToUse:
          'Mantén un paso pulsado y pulsa ◄ o ► para mover ese golpe unos milisegundos fuera de rejilla (Microtiming).',
        pos: { x: 51.5, y: 52.5, w: 28.5, h: 14.0 },
      },
      {
        id: 'dt-page-scale',
        label: 'PAGE (Fill / Setup · 8 LEDs = 128 pasos)',
        section: 'Workflow y Directo',
        kind: 'button',
        summary: 'Navega hasta 8 páginas (128 pasos), dispara Fills y abre Scale Setup.',
        whatItDoes:
          'Cambia entre las 8 páginas de 16 pasos (hasta 128 pasos). Mantener PAGE en reproducción dispara la condición FILL. Con FUNC + PAGE abre el menú Setup de longitudes por pista (polirritmias).',
        howToUse: 'Activa Per Track en FUNC + PAGE para poner una pista de 12 pasos sobre una batería de 16.',
        pos: { x: 83.5, y: 52.5, w: 11.2, h: 14.2 },
      },
      {
        id: 'dt-tracks',
        label: '1–16 · TRACK / MUTE / TRIG KEYS',
        section: 'Secuenciador 128p y P-Locks',
        kind: 'pad',
        summary: '16 botones mecánicos: pistas 1–16 (Audio Estéreo/MIDI), Mutes y pasos con P-Locks.',
        whatItDoes:
          'En Grid Recording encienden/apagan pasos. Con TRK seleccionan pistas; en Mute Mode silencian cada pista. Manteniendo un paso y girando A–H creas un Parameter Lock exclusivo para ese paso.',
        howToUse:
          'Mantén un paso encendido y gira cualquier encoder A–H: el botón parpadea indicando que ese paso tiene un P-Lock activo.',
        pos: { x: 18.5, y: 67.5, w: 75.5, h: 18.5 },
      },
    ],
    shortcuts: [
      { combo: 'FUNC + YES / FUNC + NO', action: 'Save Temp / Reload: guarda el patrón actual y lo restaura al instante tras hacer locuras.' },
      { combo: 'FUNC + SRC / FUNC + FLTR', action: 'Cambia la Machine de audio (Grid, Werp, Stretch…) o el tipo de filtro (Comb, LP4, EQ).' },
      { combo: 'FUNC + MOD / FUNC + FX', action: 'Abre el Mixer de las 16 pistas o los Send FX (Chorus, Delay, Reverb, Compresor).' },
      { combo: 'Mantener TRK + girar encoder', action: 'Control All: modifica ese parámetro en todas las pistas de audio a la vez.' },
      { combo: 'FUNC + TRK (×2)', action: 'Alterna entre Global Mute (verde) y Pattern Mute (morado) en los botones 1–16.' },
      { combo: 'Mantener STEP + ◄ / ►', action: 'Microtiming (μTime): desplaza ese paso ligeramente antes o después del pulso.' },
    ],
    recipes: [
      {
        title: 'Trocear un breakbeat con la máquina GRID',
        goal: 'Reordenar un loop de batería en segundos usando slices y P-Locks.',
        steps: [
          'Carga un loop en una pista y pulsa FUNC + SRC (Machine) → elige GRID (16 slices).',
          'Enciende pasos en Grid Rec (o activa el secuenciador Euclidiano en TRIG).',
          'Pulsa FUNC + ▼ (Trig Mode) → elige SLICE o haz P-Lock del encoder SLICE en distintos pasos.',
          'Pulsa MOD y asigna LFO 1 (RND / HOLD) a Filter Freq o Pan para darle vida estéreo.',
        ],
      },
      {
        title: 'Subidón de directo con Control All + Reload',
        goal: 'Retorcer las 16 pistas en un breakdown y volver limpio al drop.',
        steps: [
          'Pulsa FUNC + YES (Save) para guardar el estado limpio del patrón.',
          'Entra en FLTR o AMP, mantén TRK y sube envíos de Reverb/Delay y barre el Cutoff.',
          'En el golpe 1 del drop pulsa FUNC + NO (Reload): todo regresa clavado al instante.',
        ],
      },
    ],
  },

  {
    id: 'td3-acid',
    imageUrl: '/synths/behringer-td3.png',
    name: 'TD-3-AM (Acid Bass)',
    brand: 'Behringer',
    aka: 'Clon analógico del Roland TB-303 · Edición Amarilla Smiley',
    type: 'Sintetizador Analógico Monofónico · Bajo Ácido',
    accentColor: '#CAB16A',
    panelBg: '#23211E',
    summary:
      'La máquina que definió el Acid House y el Techno. Un único oscilador analógico (Sierra o Cuadrada), un filtro paso bajo resonante de 24 dB/oct con carácter único, distorsión integrada a la derecha y un secuenciador basado en Pitch Mode, Time Mode, Accent y Slide.',
    signalFlow: [
      'VCO (Tune · Saw/Sqr)',
      'VCF 4-Pole (Cutoff + Resonance)',
      'ENVELOPE + DECAY + ACCENT',
      'DISTORTION (Drive · Tone · Level)',
      'VOLUME → OUTPUT',
    ],
    sections: ['VCO y Filtro', 'Envolvente y Carácter', 'Distorsión y Salida', 'Secuenciador 303'],
    controls: [
      {
        id: 'td3-tuning',
        label: 'TUNE',
        section: 'VCO y Filtro',
        kind: 'knob',
        summary: 'Afinación fina del oscilador analógico (±1 octava aprox.).',
        whatItDoes: 'Ajusta la afinación analógica general del sintetizador.',
        howToUse: 'Déjalo centrado (12 en punto) para estar afinado a 440 Hz, o ajústalo de oído contra tu Digitakt o Volca.',
        pos: { x: 7.0, y: 32.2, w: 6.8, h: 8.2 },
      },
      {
        id: 'td3-cutoff',
        label: 'CUTOFF',
        section: 'VCO y Filtro',
        kind: 'knob',
        summary: 'Frecuencia de corte del filtro paso bajo analógico de 24 dB/oct.',
        whatItDoes:
          'El mando que más vas a tocar. Cerrado a la izquierda deja un bajo oscuro y redondo; al abrirlo a la derecha desata el chillido ácido.',
        howToUse: 'En una línea ácida, mantenlo bajo al principio y ve abriéndolo despacio durante 8 o 16 compases.',
        pos: { x: 14.3, y: 32.2, w: 6.8, h: 8.2 },
      },
      {
        id: 'td3-reso',
        label: 'RESONANCE',
        section: 'VCO y Filtro',
        kind: 'knob',
        summary: 'Enfatiza el pico en la frecuencia de corte ("squelch" líquido).',
        whatItDoes:
          'Realimenta la frecuencia donde corta el filtro. Entre el 60% y el 90% aparece el sonido nasal y líquido inconfundible de la 303.',
        howToUse: 'Combina RESONANCE alto + CUTOFF medio-bajo + ENVELOPE alto para conseguir el clásico "wow-wow" ácido.',
        pos: { x: 21.5, y: 32.2, w: 6.8, h: 8.2 },
      },
      {
        id: 'td3-envmod',
        label: 'ENVELOPE (Env Mod)',
        section: 'Envolvente y Carácter',
        kind: 'knob',
        summary: 'Cuánto abre la envolvente el filtro en cada nota.',
        whatItDoes:
          'Controla la intensidad con la que cada golpe empuja el Cutoff hacia arriba antes de caer. Sin ENVELOPE el sonido queda plano.',
        howToUse: 'Súbelo al 60–80% mientras el Cutoff está bajo: cada nota morderá con fuerza y volverá rápido a los graves.',
        pos: { x: 28.8, y: 32.2, w: 6.8, h: 8.2 },
      },
      {
        id: 'td3-decay',
        label: 'DECAY',
        section: 'Envolvente y Carácter',
        kind: 'knob',
        summary: 'Velocidad a la que se cierra el filtro tras cada nota.',
        whatItDoes:
          'Con Decay corto las notas suenan secas y percusivas ("blips"); con Decay largo el barrido del filtro se estira.',
        howToUse: 'Curiosidad del circuito 303: las notas con ACCENT suenan siempre más rápidas y punzantes aunque el Decay esté largo.',
        pos: { x: 36.0, y: 32.2, w: 6.8, h: 8.2 },
      },
      {
        id: 'td3-accent',
        label: 'ACCENT',
        section: 'Envolvente y Carácter',
        kind: 'knob',
        summary: 'Intensidad de los pasos marcados con Accent.',
        whatItDoes:
          'En los pasos donde programaste Accent, sube el volumen e inyecta un pico extra al filtro y la resonancia (el famoso "wow" ácido).',
        howToUse: 'Sin pasos con Accent programados este mando no hace nada. Programa 3 o 4 Accents en tu patrón y súbelo al 75%.',
        proTip: 'El secreto del sonido 303 está en combinar notas con ACCENT + SLIDE en el mismo paso.',
        pos: { x: 43.3, y: 32.2, w: 6.8, h: 8.2 },
      },
      {
        id: 'td3-patchbay',
        label: 'FILTER IN · SYNC IN · CV OUT · GATE OUT · PHONES',
        section: 'Distorsión y Salida',
        kind: 'switch',
        summary: 'Mini-jacks de sincronización analógica (SYNC IN), control CV/Gate, entrada al filtro y auriculares.',
        whatItDoes:
          'FILTER IN permite pasar audio externo por el filtro 303; SYNC IN recibe reloj analógico (p. ej. desde SYNC OUT del Volca Drum); CV/GATE OUT controlan otros sintes analógicos.',
        howToUse: 'Conecta SYNC OUT del Volca Drum a SYNC IN y elige reloj TRIG (2PPQ) para sincronizar sin MIDI.',
        pos: { x: 50.5, y: 32.0, w: 21.2, h: 5.8 },
      },
      {
        id: 'td3-dist',
        label: 'DISTORTION (DRIVE / TONE / LEVEL + OFF/ON)',
        section: 'Distorsión y Salida',
        kind: 'knob',
        summary: 'Overdrive analógico estilo Boss DS-1 integrado en la esquina superior derecha.',
        whatItDoes:
          'Añade saturación cruda después del filtro. Se activa con el interruptor OFF/ON justo debajo (al lado del Smiley) y se moldea con DISTORTION (Drive), TONE y LEVEL.',
        howToUse: 'Actívala para techno ácido y rave; ajusta TONE hacia el centro/izquierda para no perder los graves.',
        pos: { x: 72.0, y: 32.2, w: 22.0, h: 8.2 },
      },
      {
        id: 'td3-tempo',
        label: 'TEMPO',
        section: 'Secuenciador 303',
        kind: 'knob',
        summary: 'Velocidad del secuenciador interno (de SLOW a FAST).',
        whatItDoes: 'Ajusta el BPM cuando el TD-3 trabaja con su reloj interno (INT). Si recibe reloj externo por MIDI/USB/SYNC, manda el reloj externo.',
        howToUse: 'Gíralo libremente en modo INT o usa el botón WRITE/NEXT (TAP) para marcar el tempo a golpes.',
        pos: { x: 6.2, y: 41.2, w: 9.5, h: 10.6 },
      },
      {
        id: 'td3-wave',
        label: 'WAVEFORM (SAW / SQR)',
        section: 'VCO y Filtro',
        kind: 'switch',
        summary: 'Interruptor deslizante entre diente de sierra (izquierda) y cuadrada (derecha).',
        whatItDoes:
          'Elige la forma de onda del VCO. Sawtooth es agresiva y cortante; Square suena más hueca, grave y gomosa.',
        howToUse: 'Empieza en SAW para líneas acid clásicas; cambia a SQR para bajos electro y acid oscuro.',
        pos: { x: 16.2, y: 41.2, w: 9.2, h: 10.6 },
      },
      {
        id: 'td3-group',
        label: 'TRACK / PATTERN GROUP (I–IV)',
        section: 'Secuenciador 303',
        kind: 'switch',
        summary: 'Selector rotativo del banco de patrones (I, II, III, IV) o pista (1–7).',
        whatItDoes: 'Elige en qué grupo (I a IV) guardas o reproduces tus patrones (cada grupo tiene 2 secciones A/B de 8 patrones).',
        howToUse: 'Gíralo a I–IV y luego pulsa uno de los botones 1–8 del teclado inferior para elegir el patrón.',
        pos: { x: 26.0, y: 41.2, w: 14.2, h: 10.6 },
      },
      {
        id: 'td3-mode',
        label: 'MODE (TRACK / PATTERN · WRITE / PLAY)',
        section: 'Secuenciador 303',
        kind: 'switch',
        summary: 'Selector rotativo principal entre escribir o reproducir Patrones y Tracks.',
        whatItDoes:
          'PATTERN WRITE permite programar pasos; PATTERN PLAY reproduce tus patrones en bucle; TRACK WRITE/PLAY encadena varios patrones en una canción.',
        howToUse: 'Ponlo en PATTERN WRITE para crear tu línea y pásalo a PATTERN PLAY para tocar los mandos de filtro en directo.',
        pos: { x: 41.0, y: 41.2, w: 17.5, h: 10.6 },
      },
      {
        id: 'td3-dist-vol',
        label: 'DISTORTION (OFF/ON) · VOLUME',
        section: 'Distorsión y Salida',
        kind: 'knob',
        summary: 'Interruptor de activación de la distorsión y perilla de volumen maestro.',
        whatItDoes: 'El interruptor OFF/ON enciende el circuito de distorsión; VOLUME regula el nivel final de salida y auriculares.',
        howToUse: 'Activa ON en mitad de un drop para multiplicar la agresividad de la línea ácida.',
        pos: { x: 76.0, y: 41.2, w: 18.2, h: 10.6 },
      },
      {
        id: 'td3-start-clear',
        label: 'CLEAR (RAND) · START/STOP',
        section: 'Secuenciador 303',
        kind: 'button',
        summary: 'Borra el patrón actual (CLEAR), genera aleatorios (RAND) y arranca/detiene el secuenciador.',
        whatItDoes:
          'START/STOP inicia o para la reproducción. En PATTERN WRITE, CLEAR borra el patrón; CLEAR + PATTERN genera un patrón aleatorio (RAND).',
        howToUse: 'En PATTERN WRITE pulsa CLEAR para empezar de cero, o prueba el generador aleatorio para inspirarte en 1 segundo.',
        pos: { x: 6.2, y: 53.5, w: 9.0, h: 18.2 },
      },
      {
        id: 'td3-pitch-fn',
        label: 'PITCH MODE · FUNCTION (NORMAL MODE)',
        section: 'Secuenciador 303',
        kind: 'button',
        summary: 'Entra en modo de escritura de notas (PITCH MODE) o vuelve al modo normal (FUNCTION).',
        whatItDoes:
          'El secuenciador 303 separa notas y ritmo: PITCH MODE sirve para introducir las notas en el teclado C–C (con octavas, Accent y Slide); FUNCTION sirve para salir o elegir patrón.',
        howToUse: 'En PATTERN WRITE, pulsa PITCH MODE, toca tus notas en C–C y luego pasa a TIME MODE.',
        pos: { x: 15.8, y: 53.5, w: 10.8, h: 18.2 },
      },
      {
        id: 'td3-keys',
        label: 'TECLADO C–C (PATTERNS 1–8 · SYNC · COPY/PASTE)',
        section: 'Secuenciador 303',
        kind: 'pad',
        summary: 'Teclado de una octava (C a C), selector de patrones 1–8 y ajuste de SYNC (INT/MIDI/USB/TRIG).',
        whatItDoes:
          'En PITCH MODE escribe las notas de tu melodía. En PATTERN PLAY selecciona patrones 1–8. Con SYNC (BACK + WRITE/NEXT) las teclas negras eligen la fuente de reloj (INT, MIDI, USB, TRIG y PPQ).',
        howToUse: 'Pulsa BACK + WRITE/NEXT y toca la tecla MIDI (C#) para sincronizarlo por MIDI con el Digitakt II.',
        pos: { x: 27.2, y: 53.5, w: 39.2, h: 18.2 },
      },
      {
        id: 'td3-time-mod',
        label: 'TIME MODE · DOWN / UP · ACCENT · SLIDE',
        section: 'Secuenciador 303',
        kind: 'pad',
        summary: 'Programación rítmica (Nota, Ligadura, Silencio) y modificadores de octava, Accent y Slide.',
        whatItDoes:
          'TIME MODE define el ritmo de cada paso (Nota, Tie/ligadura o Rest/silencio). En PITCH MODE los botones de abajo añaden DOWN (−1 oct), UP (+1 oct), ACCENT y SLIDE (portamento).',
        howToUse: 'Añade SLIDE en saltos de octava (DOWN/UP) y ACCENT en 3–4 pasos: ahí nace el groove clásico del Acid.',
        pos: { x: 66.8, y: 53.5, w: 18.8, h: 18.2 },
      },
      {
        id: 'td3-back-next',
        label: 'BACK · WRITE/NEXT (SYNC / TAP)',
        section: 'Secuenciador 303',
        kind: 'button',
        summary: 'Navega paso atrás (BACK) / adelante (WRITE/NEXT), entra en SYNC y Tap Tempo.',
        whatItDoes:
          'Permite revisar y editar paso por paso un patrón sin borrarlo entero. Pulsar BACK + WRITE/NEXT a la vez abre el menú SYNC.',
        howToUse: 'En PATTERN WRITE pulsa WRITE/NEXT para avanzar paso a paso escuchando cada nota y añadirle ACCENT o SLIDE.',
        pos: { x: 86.0, y: 53.5, w: 8.6, h: 18.2 },
      },
    ],
    shortcuts: [
      { combo: 'BACK + WRITE/NEXT', action: 'Abre el menú SYNC: elige INT (C), MIDI (C#), USB (D) o TRIG (F) y PPQ.' },
      { combo: 'PATTERN WRITE → CLEAR', action: 'Borra el patrón actual para empezar limpio.' },
      { combo: 'PITCH MODE → Nota + UP/DOWN + ACCENT/SLIDE', action: 'Asigna octava, acento y portamento paso a paso.' },
      { combo: 'PATTERN WRITE + CLEAR + PATTERN (RAND)', action: 'Genera un patrón ácido aleatorio al instante.' },
    ],
    recipes: [
      {
        title: 'Tu primera línea Acid clásica en 60 segundos',
        goal: 'Programar un patrón hipnótico con Accent y Slide que suene a Acid House al instante.',
        steps: [
          'Pon MODE en PATTERN WRITE y pulsa CLEAR.',
          'Pulsa PITCH MODE e introduce 8–16 notas en C–C, alternando algunas con DOWN o UP (+1 octava).',
          'En 3 o 4 notas marca ACCENT, y en 2 saltos de octava marca SLIDE.',
          'Pulsa TIME MODE y alterna Nota, Ligadura (Tie) y Silencio (Rest) para crear huecos con groove.',
          'Pasa MODE a PATTERN PLAY, pulsa START/STOP, pon SAW, CUTOFF al 30%, RESONANCE al 75%, ENVELOPE al 70% y ACCENT al 80%.',
        ],
      },
      {
        title: 'Sincronizar el TD-3-AM con el Digitakt II (v2) o el Volca Drum',
        goal: 'Que el TD-3 arranque y siga el BPM exacto de tu caja de ritmos.',
        steps: [
          'Con Digitakt II: conecta MIDI OUT del Digitakt a MIDI IN del TD-3, pulsa BACK + WRITE/NEXT y selecciona MIDI (tecla C#).',
          'Con Volca Drum: conecta SYNC OUT del Volca a SYNC IN del TD-3, pulsa BACK + WRITE/NEXT y selecciona TRIG (F) + 2PPQ (G#).',
          'Pulsa PLAY en tu máquina maestra y el TD-3 arrancará clavado al tempo.',
        ],
      },
    ],
    labPatch: {
      ...INIT_PATCH,
      osc1Wave: 'sawtooth',
      osc1Octave: -1,
      filterCutoff: 300,
      filterResonance: 12,
      filterEnvAmount: 3800,
      attack: 0.006,
      decay: 0.22,
      sustain: 0.15,
      release: 0.12,
      drive: 0.42,
    },
  },
];
