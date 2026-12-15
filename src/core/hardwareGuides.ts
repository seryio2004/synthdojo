import { NEW_HARDWARE_SYNTHS } from './hardwareNewSynths';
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

export type HardwareVariant = {
  id: string;
  code: string;
  name: string;
  tagline: string;
  imageUrl: string;
  rightTopButton: { label: string; summary: string; whatItDoes: string; howToUse: string };
  knobsInfo: { summary: string; whatItDoes: string; howToUse: string };
  matrixInfo: { summary: string; whatItDoes: string; howToUse: string };
  extraShortcut: HardwareShortcut;
};

export type HardwareSynth = {
  id: 'volca-drum' | 'digitakt-v2' | 'td3-acid' | 'pocket-operator' | 'mvave-fm1' | 'arturia-microfreak' | 'korg-minilogue-xd' | 'roland-s1' | 'teenage-op1-field' | 'behringer-crave' | 'novation-circuit-tracks' | 'korg-electribe';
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
  softwareLinks?: { name: string; url: string; description: string; badge?: string }[];
  variants?: HardwareVariant[];
  labPatch?: SynthPatch;
};

export const HARDWARE_SYNTHS: HardwareSynth[] = [
  {
    id: 'volca-drum',
    softwareLinks: [
      { name: 'Synthmata', url: 'https://synthmata.com/volca-drum/', description: 'Editor web MIDI gratuito que funciona en el navegador.', badge: 'Editor MIDI' },
      { name: 'Korg Volca Drum Manual / Support', url: 'https://www.korg.com/us/support/download/product/0/809/', description: 'Manuales, documentos y descargas oficiales de Korg.', badge: 'Oficial' },
    ],
    imageUrl: './synths/volca-drum.png',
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
    softwareLinks: [
      { name: 'Elektron Overbridge', url: 'https://www.elektron.se/explore/overbridge', description: 'Integración con DAW y audio/MIDI por USB.', badge: 'Integración DAW' },
      { name: 'Elektron Transfer', url: 'https://www.elektron.se/support-downloads/digitakt-ii', description: 'Gestión de samples, presets y firmware.', badge: 'Samples y firmware' },
    ],
    imageUrl: './synths/digitakt-ii.png',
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
    softwareLinks: [
      { name: 'Behringer SynthTribe', url: 'https://www.behringer.com/downloads.html', description: 'Editor de patrones y secuenciador, además de actualización de firmware.', badge: 'Editor y firmware' },
    ],
    imageUrl: './synths/behringer-td3.png',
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

  {
    id: 'pocket-operator',
    softwareLinks: [
      { name: 'Teenage Engineering PO Guides', url: 'https://teenage.engineering/guides', description: 'Manuales interactivos y guía de sync/backup de audio.', badge: 'Guías oficiales' },
    ],
    imageUrl: './synths/po/po-33.webp',
    name: 'Pocket Operator',
    brand: 'Teenage Engineering',
    aka: 'Serie completa (PO-12 a PO-35) · Selector de 9 modelos reales',
    type: 'Micro-Sintetizadores / Samplers de Bolsillo · 16 Pasos',
    accentColor: '#F59E0B',
    panelBg: '#171717',
    summary:
      'Toda la familia Pocket Operator comparte el mismo formato PCB ultracompacto con pantalla LCD animada, 2 potenciómetros A/B, matriz de 16 pasos y 16 Punch-in FX en tiempo real. Cambia de modelo arriba para ver su foto real y qué hace cada botón en esa versión.',
    signalFlow: [
      'SOUND (1–16 slots)',
      'KNOB A & B (Parámetros / Filtro)',
      'SEQUENCER (16 pasos + P-Locks)',
      'PUNCH-IN FX (1–16 en vivo)',
      'SYNC IN/OUT → LINE OUT',
    ],
    sections: ['Pantalla y Control', 'Knobs A & B', 'Secuenciador 1–16', 'Directo y FX'],
    variants: [
      {
        id: 'po-33',
        code: 'PO-33',
        name: 'K.O!',
        tagline: 'Micro Sampler · 40s de memoria · Micrófono integrado (8 Melodic + 8 Drum)',
        imageUrl: './synths/po/po-33.webp',
        rightTopButton: {
          label: 'RECORD',
          summary: 'Graba samples con el micrófono integrado o entrada de línea en los slots 1–16.',
          whatItDoes: 'Mantén RECORD + un botón 1–8 (Melodic, escala cromática) o 9–16 (Drum, 16 slices automáticos) para samplear al instante.',
          howToUse: 'Mantén RECORD + slot 9 y canta o mete un breakbeat por Line In: el PO-33 lo trocea automáticamente en 16 pads.',
        },
        knobsInfo: {
          summary: 'Cambian entre PITCH/VOL, FILTER/RESO y TRIM (Start/Length) al pulsar FX.',
          whatItDoes: 'Pulsa FX (sin mantener) para alternar los 3 modos de los knobs A/B: tono/volumen, filtro LP/HP + resonancia y recorte de inicio/duración del sample.',
          howToUse: 'Recorta el punto exacto de cada golpe en modo TRIM y luego barre el filtro en modo FLTR grabando con WRITE.',
        },
        matrixInfo: {
          summary: '1–8 = bancos Melódicos (tocan cromático); 9–16 = kits de Batería (16 slices cada uno).',
          whatItDoes: 'En modo Sound eligen qué banco tocas; en modo Write encienden los 16 pasos del secuenciador; con FX pulsado disparan 16 efectos en directo.',
          howToUse: 'Selecciona un banco Melódico (SOUND + 1) y toca melodías en los 16 botones, o usa bancos 9–16 para choppear baterías.',
        },
        extraShortcut: { combo: 'RECORD + SOUND', action: 'Borra el sonido del banco actual (PO-33 K.O!).' },
      },
      {
        id: 'po-12',
        code: 'PO-12',
        name: 'rhythm',
        tagline: 'Caja de ritmos sintetizada · 16 sonidos de batería + 16 Punch-in FX',
        imageUrl: './synths/po/po-12.webp',
        rightTopButton: {
          label: 'FUNCT (Swing / Accent)',
          summary: 'Añade acentos por paso y controla el groove/swing.',
          whatItDoes: 'Manteniendo este botón o combinándolo con los pasos puedes enfatizar golpes (Accent) y ajustar el swing general.',
          howToUse: 'Marca acentos en el bombo y la caja para dar dinámica inmediata al beat.',
        },
        knobsInfo: {
          summary: 'Knob A = PITCH / TONE · Knob B = DECAY / CHARACTER del sonido de batería.',
          whatItDoes: 'Cada uno de los 16 sonidos (kick, snare, hats, cowbell, blips) tiene dos parámetros esculpibles en vivo y grabables paso a paso.',
          howToUse: 'Mantén WRITE mientras suena el beat y gira Knob A y B para grabar automatizaciones de tono y caída.',
        },
        matrixInfo: {
          summary: '16 sonidos de batería sintetizados (Kick, Snare, Hats, Clap, Tom, Noise, Blips).',
          whatItDoes: 'En modo Sound seleccionan el instrumento; en modo Write programan los 16 pasos; con FX pulsado aplican 16 efectos de directo.',
          howToUse: 'Pulsa SOUND + 1 (Kick), entra en WRITE y enciende 1, 5, 9, 13; luego SOUND + 2 (Snare) en 5 y 13.',
        },
        extraShortcut: { combo: 'BPM + 1–16', action: 'Ajusta el volumen maestro (1–16) en el PO-12.' },
      },
      {
        id: 'po-14',
        code: 'PO-14',
        name: 'sub',
        tagline: 'Sintetizador de bajos profundos · 15 motores de bajo + micro drum kit',
        imageUrl: './synths/po/po-14.webp',
        rightTopButton: {
          label: 'STYLE (Play Styles)',
          summary: 'Dispara 16 estilos de interpretación automáticos (arpegios, octavas, slides).',
          whatItDoes: 'Permite añadir arpegios, saltos de octava y fraseos rítmicos automáticos sobre tu línea de bajo.',
          howToUse: 'Mantén STYLE + cualquier botón 1–16 mientras suena tu patrón para variar la línea de bajo al vuelo.',
        },
        knobsInfo: {
          summary: 'Knob A = FILTER / TIMBRE · Knob B = MODULATION / DECAY del motor de bajo.',
          whatItDoes: 'Controla la apertura del filtro y la agresividad/modulación del oscilador seleccionado (FM, Saw, Sub, Acid).',
          howToUse: 'En modo WRITE, gira Knob A sobre pasos concretos para crear barridos ácidos.',
        },
        matrixInfo: {
          summary: '15 sonidos de bajo sintetizado (1–15) + micro batería en el slot 16.',
          whatItDoes: 'Toca notas de la escala en los 16 botones o selecciona motores de bajo con SOUND + 1–15 (y el kit de batería con SOUND + 16).',
          howToUse: 'Programa primero una base sencilla en el slot 16 (micro drum) y construye el bajo encima.',
        },
        extraShortcut: { combo: 'SOUND + 16', action: 'Accede a la micro caja de ritmos integrada del PO-14 Sub.' },
      },
      {
        id: 'po-16',
        code: 'PO-16',
        name: 'factory',
        tagline: 'Sintetizador melódico de leads · 15 sintes lead + micro drum + arpegiador',
        imageUrl: './synths/po/po-16.webp',
        rightTopButton: {
          label: 'STYLE (Play Styles)',
          summary: 'Arpegiadores, escalas y estilos melódicos en tiempo real.',
          whatItDoes: 'Aplica 16 patrones de interpretación melódica y arpegios sobre tus notas secuenciadas.',
          howToUse: 'Combina STYLE + pasos 1–16 en directo para generar variaciones melódicas instantáneas.',
        },
        knobsInfo: {
          summary: 'Knob A = TIMBRE / FILTER · Knob B = MOD / ENVELOPE del sinte lead.',
          whatItDoes: 'Moldea el brillo, modulación FM/PWM y duración de cada uno de los 15 sintes solistas.',
          howToUse: 'Graba barridos con WRITE pulsado para dar expresión a tus arpegios.',
        },
        matrixInfo: {
          summary: '15 motores de sinte lead (FM, saw, square, formant, bell) + micro drum en 16.',
          whatItDoes: 'Permite tocar melodías y encadenar patrones con distintos timbres solistas.',
          howToUse: 'Usa SOUND + 1–15 para probar timbres mientras el patrón sigue sonando.',
        },
        extraShortcut: { combo: 'STYLE + 1–16', action: 'Aplica estilos de arpegio y acorde en directo (PO-16).' },
      },
      {
        id: 'po-20',
        code: 'PO-20',
        name: 'arcade',
        tagline: 'Sintetizador Chiptune 8-bit · Secuenciador de acordes + 16 sonidos arcade',
        imageUrl: './synths/po/po-20.webp',
        rightTopButton: {
          label: 'CHORD',
          summary: 'Programa progresiones de hasta 128 acordes que armonizan toda la secuencia.',
          whatItDoes: 'El PO-20 tiene un secuenciador de acordes propio que transpone automáticamente los arpegios y drones chiptune.',
          howToUse: 'Mantén CHORD y pulsa varios botones 1–16 en orden (ej. 1, 6, 4, 5) para crear una progresión completa.',
        },
        knobsInfo: {
          summary: 'Knob A = PITCH / PARAMETER · Knob B = FILTER / DECAY chiptune.',
          whatItDoes: 'Ajusta el carácter 8-bit de cada sonido (drones, leads, blips, percusión arcade).',
          howToUse: 'Sube el nivel de drone/acorde con CHORD + Knob B para llenar el fondo armónico.',
        },
        matrixInfo: {
          summary: '16 sonidos 8-bit clásicos (ruido, láser, chiptune lead, bajo, batería arcade).',
          whatItDoes: 'Combina percusión, bajos y arpegios que siguen automáticamente la progresión de CHORD.',
          howToUse: 'Crea un patrón de batería + arpegio y cambia solo los acordes con CHORD para montar un tema entero.',
        },
        extraShortcut: { combo: 'CHORD + 1–16 (encadenados)', action: 'Crea una progresión de acordes automática en el PO-20 Arcade.' },
      },
      {
        id: 'po-24',
        code: 'PO-24',
        name: 'office',
        tagline: 'Percusión noise y hardware vintage (disqueteras, teclados, impresoras)',
        imageUrl: './synths/po/po-24.webp',
        rightTopButton: {
          label: 'SOLO',
          summary: 'Aísla sonidos o activa el modo Solo en directo.',
          whatItDoes: 'Permite destacar pistas concretas durante una interpretación en vivo.',
          howToUse: 'Mantén SOLO + pistas para crear breaks percusivos mínimos.',
        },
        knobsInfo: {
          summary: 'Knob A = PITCH · Knob B = DECAY / DISTORTION noise.',
          whatItDoes: 'Transforma clics de hardware vintage en percusiones industriales y glitches.',
          howToUse: 'Automatiza Knob A y B con WRITE para crear ritmos glitchy.',
        },
        matrixInfo: {
          summary: '16 sonidos muestreados y sintetizados de hardware de oficina vintage.',
          whatItDoes: 'Mezcla clics mecánicos, motores de disquetera y subgraves sintéticos.',
          howToUse: 'Aplica FX (1–16) para convertir clics simples en bucles IDM/industriales.',
        },
        extraShortcut: { combo: 'SOLO + 1–16', action: 'Aísla sonidos en vivo en el PO-24 Office.' },
      },
      {
        id: 'po-28',
        code: 'PO-28',
        name: 'robot',
        tagline: 'Sintetizador 8-bit para solos en vivo · 15 sintes + micro drum + GLIDE',
        imageUrl: './synths/po/po-28.webp',
        rightTopButton: {
          label: 'GLIDE',
          summary: 'Añade portamento/deslizamiento y vibrato al solo en directo.',
          whatItDoes: 'Permite deslizar notas suavemente al tocar melodías en vivo por encima de la secuencia.',
          howToUse: 'Mantén GLIDE mientras tocas en 1–16 para solos estilo NES/GameBoy expresivos.',
        },
        knobsInfo: {
          summary: 'Knob A = FILTER / TIMBRE · Knob B = MOD / ENVELOPE.',
          whatItDoes: 'Controla el brillo y la modulación de los 15 motores de 8 bits.',
          howToUse: 'Abre Knob A en mitad del solo para cortar a través de la mezcla.',
        },
        matrixInfo: {
          summary: '15 motores lead de 8 bits + pista independiente para tocar en vivo sobre el patrón.',
          whatItDoes: 'Puedes secuenciar una base y tocar solos encima en directo sin pisar la secuencia.',
          howToUse: 'Secuencia el bajo/ritmo y usa el sonido live con GLIDE para improvisar encima.',
        },
        extraShortcut: { combo: 'GLIDE + 1–16', action: 'Activa portamento expresivo en tiempo real (PO-28 Robot).' },
      },
      {
        id: 'po-32',
        code: 'PO-32',
        name: 'tonic',
        tagline: 'Sintetizador de batería Microtonic · Transferencia de kits por audio',
        imageUrl: './synths/po/po-32.webp',
        rightTopButton: {
          label: 'ACCENT',
          summary: 'Acentúa pasos concretos y recibe transferencia de datos Microtonic.',
          whatItDoes: 'En modo edición marca golpes fuertes; junto a WRITE + SOUND recibe nuevos kits diseñados en el plugin Sonic Charge Microtonic a través del micrófono.',
          howToUse: 'Marca ACCENT en el patrón y gira Knob B (MORPH) para transformar todo el kit en vivo.',
        },
        knobsInfo: {
          summary: 'Knob A = PITCH · Knob B = MORPH (transforma el sonido entre dos patches).',
          whatItDoes: 'MORPH es la magia del PO-32: cada sonido puede transformarse gradualmente en otro diseño completamente distinto.',
          howToUse: 'Graba barridos de MORPH con WRITE pulsado para que una caja mute en un tom metálico.',
        },
        matrixInfo: {
          summary: '16 canales de síntesis Microtonic (4 voces polifónicas simultáneas).',
          whatItDoes: 'Síntesis pura de percusión de calidad de estudio con kits intercambiables ilimitados.',
          howToUse: 'Experimenta con los 16 Punch-in FX (half-time, reverse, stutter, filter sweeps).',
        },
        extraShortcut: { combo: 'WRITE + SOUND (REC)', action: 'Pone el PO-32 Tonic en modo recepción de kits desde Microtonic.' },
      },
      {
        id: 'po-35',
        code: 'PO-35',
        name: 'speak',
        tagline: 'Sintetizador vocal y sampler · 8 motores vocales + micrófono + micro drum',
        imageUrl: './synths/po/po-35.webp',
        rightTopButton: {
          label: 'RECORD',
          summary: 'Graba tu voz con el micrófono integrado en cualquiera de los 8 slots vocales.',
          whatItDoes: 'Convierte cualquier frase grabada en un instrumento sintetizado con 8 caracteres vocales (Neutral, Autotune, Retro, Noise, Robot, Fifth, Vocoder, Synth).',
          howToUse: 'Mantén RECORD + 1–8 y habla cerca del micro; luego cambia el carácter vocal con SOUND + FX.',
        },
        knobsInfo: {
          summary: 'Knob A = TONE / FORMANT · Knob B = SPEED / PITCH de la voz.',
          whatItDoes: 'Cambia el género/formante y la afinación o velocidad de reproducción de la frase grabada.',
          howToUse: 'Gira Knob A y B con WRITE para crear líneas vocales robóticas y vocoder.',
        },
        matrixInfo: {
          summary: 'Slots 1–8 = frases vocales sintetizadas · Slot 16 = micro drum Microtonic.',
          whatItDoes: 'Permite secuenciar voces, transponerlas y acompañarlas con una batería Microtonic integrada.',
          howToUse: 'Combina un groove en el slot 16 con recortes vocales en 1–8 y Punch-in FX.',
        },
        extraShortcut: { combo: 'RECORD + 1–8', action: 'Graba una nueva frase vocal con el micrófono del PO-35 Speak.' },
      },
    ],
    controls: [
      {
        id: 'po-lcd',
        label: 'PANTALLA LCD ANIMADA',
        section: 'Pantalla y Control',
        kind: 'button',
        summary: 'Muestra animaciones sincronizadas al tempo, BPM, modo Sync, nivel de volumen y parámetro activo.',
        whatItDoes:
          'Cada modelo de Pocket Operator tiene gráficos LCD únicos que bailan al ritmo del secuenciador, además de indicar el modo de sincronización (SY0–SY5), el reloj/alarma y el valor de los knobs A/B.',
        howToUse:
          'Fíjate en la esquina superior derecha al pulsar BPM para ver el tempo exacto o el modo SY (Sync) cuando lo conectas al Volca Drum o TD-3.',
        pos: { x: 33.2, y: 31.2, w: 33.5, h: 15.2 },
      },
      {
        id: 'po-sound',
        label: 'SOUND',
        section: 'Pantalla y Control',
        kind: 'button',
        summary: 'Selecciona qué sonido / instrumento (1–16) vas a tocar o editar.',
        whatItDoes:
          'Mantén SOUND y pulsa cualquier botón del 1 al 16 para cambiar de sonido activo. En el PO-33 elige entre bancos Melódicos (1–8) y Drum Kits (9–16).',
        howToUse:
          'Mantén SOUND + un número 1–16; luego suelta SOUND y toca o secuencia ese sonido.',
        pos: { x: 33.0, y: 48.0, w: 6.8, h: 8.2 },
      },
      {
        id: 'po-pattern',
        label: 'PATTERN',
        section: 'Pantalla y Control',
        kind: 'button',
        summary: 'Cambia entre los 16 patrones y encadena canciones (Pattern Chaining).',
        whatItDoes:
          'Mantén PATTERN y pulsa un botón 1–16 para cargar ese patrón. Si pulsas varios números seguidos sin soltar PATTERN, encadenas una canción completa (hasta 64–128 patrones).',
        howToUse:
          'Para hacer una estructura A-A-B-C: mantén PATTERN y pulsa 1, 1, 2, 3. Para copiar un patrón: WRITE + PATTERN + destino.',
        proTip: 'Encadenar patrones es el truco clave para pasar de un loop de 16 pasos a un tema completo en segundos.',
        pos: { x: 40.0, y: 48.0, w: 6.8, h: 8.2 },
      },
      {
        id: 'po-bpm',
        label: 'BPM / SYNC / VOL',
        section: 'Pantalla y Control',
        kind: 'button',
        summary: 'Cambia tempo (80/120/140 o ajuste fino), volumen (BPM + 1–16) y modo Sync (FUNC/RECORD + BPM).',
        whatItDoes:
          'Pulsar BPM alterna presets (HIP-HOP 80, DISCO 120, TECHNO 140) o se ajusta fino con Knob B. Manteniendo BPM + 1–16 ajustas el volumen de salida.',
        howToUse:
          'Para sincronizarlo con un Volca Drum o TD-3 por mini-jack, cambia el modo Sync (SY0–SY5) hasta SY1 (maestro) o SY2/SY4 (esclavo).',
        pos: { x: 47.0, y: 48.0, w: 6.8, h: 8.2 },
      },
      {
        id: 'po-knobs',
        label: 'KNOBS A & B',
        section: 'Knobs A & B',
        kind: 'knob',
        summary: 'Dos potenciómetros de control de sonido en tiempo real y Parameter Locks.',
        whatItDoes:
          'Modifican los parámetros principales del sonido actual (Pitch, Filter, Decay, Morph o Trim según el modelo). Con WRITE pulsado graban automatizaciones paso a paso.',
        howToUse:
          'Mantén WRITE mientras suena el patrón y gira A y B para grabar movimientos vivos en la secuencia.',
        pos: { x: 53.8, y: 48.0, w: 13.4, h: 8.2 },
      },
      {
        id: 'po-right-top',
        label: 'RECORD / CHORD / ACCENT / STYLE',
        section: 'Directo y FX',
        kind: 'button',
        summary: 'Botón distintivo de cada modelo de Pocket Operator.',
        whatItDoes:
          'Cambia su función según el modelo elegido arriba (RECORD en PO-33/PO-35, CHORD en PO-20, ACCENT en PO-32, STYLE en PO-14/PO-16, GLIDE en PO-28, SOLO en PO-24, FUNCT en PO-12).',
        howToUse: 'Selecciona tu modelo arriba para ver la guía exacta de este botón.',
        pos: { x: 60.2, y: 56.4, w: 7.2, h: 7.6 },
      },
      {
        id: 'po-fx',
        label: 'FX (16 Punch-in FX)',
        section: 'Directo y FX',
        kind: 'button',
        summary: 'Dispara 16 efectos en vivo (stutter, reverse, filtro, tape stop, retrigger).',
        whatItDoes:
          'Mantén FX y pulsa cualquiera de los botones 1–16 durante la reproducción para aplicar efectos instantáneos. El botón 16 suele quitar el efecto activo.',
        howToUse:
          'Si además mantienes WRITE mientras aplicas FX, los efectos quedan grabados dentro del patrón.',
        pos: { x: 60.2, y: 64.2, w: 7.2, h: 7.6 },
      },
      {
        id: 'po-play',
        label: 'PLAY',
        section: 'Secuenciador 1–16',
        kind: 'button',
        summary: 'Arranca y detiene la reproducción del patrón o cadena de patrones.',
        whatItDoes: 'Inicia/para el reloj interno (o queda armado esperando señal si está en modo Sync esclavo).',
        howToUse: 'Pulsa PLAY para reproducir y vuelve a pulsar para parar.',
        pos: { x: 60.2, y: 72.0, w: 7.2, h: 7.6 },
      },
      {
        id: 'po-write',
        label: 'WRITE',
        section: 'Secuenciador 1–16',
        kind: 'button',
        summary: 'Activa el modo de edición de pasos (Step Rec) y grabación de automatizaciones.',
        whatItDoes:
          'Un toque activa/desactiva el modo Step Recording (icono de escritura en LCD) para encender pasos 1–16. Mantener WRITE durante PLAY permite grabar golpes y movimientos de Knobs A/B en vivo.',
        howToUse: 'Pulsa WRITE para programar paso a paso, o mantenlo pulsado en reproducción para grabar P-Locks con los Knobs A y B.',
        pos: { x: 60.2, y: 79.8, w: 7.2, h: 7.6 },
      },
      {
        id: 'po-matrix',
        label: 'MATRIZ 1–16 (Pasos · Notas · FX)',
        section: 'Secuenciador 1–16',
        kind: 'pad',
        summary: '16 botones táctiles: secuenciador de 16 pasos, teclado/pads, selector de sonidos y Punch-in FX.',
        whatItDoes:
          'Cumplen 4 funciones según qué tecla mantengas: sin nada tocan el sonido actual; en WRITE encienden pasos; con SOUND/PATTERN eligen sonido/patrón; con FX disparan los 16 efectos.',
        howToUse: 'En modo WRITE enciende los pasos que quieras; luego sal de WRITE y juega con FX + 1–16 en directo.',
        pos: { x: 33.0, y: 56.4, w: 27.0, h: 31.0 },
      },
    ],
    shortcuts: [
      { combo: 'BPM + 1–16', action: 'Ajusta el volumen maestro del Pocket Operator (nivel 1 al 16).' },
      { combo: 'PATTERN + secuencia de 1–16', action: 'Encadena varios patrones en orden para construir una canción.' },
      { combo: 'WRITE + PATTERN + destino', action: 'Copia el patrón actual a otra ranura (1–16).' },
      { combo: 'Mantener WRITE + girar Knobs A/B', action: 'Graba automatizaciones (Parameter Locks) en tiempo real.' },
      { combo: 'FX + 16', action: 'Limpia / desactiva el efecto Punch-in FX activo.' },
    ],
    recipes: [
      {
        title: 'Sincronizar un Pocket Operator con el Volca Drum o el TD-3',
        goal: 'Conectar tu Pocket Operator al resto de tu mesa por cable mini-jack estéreo de 3.5 mm.',
        steps: [
          'Conecta SYNC OUT del Volca Drum a la entrada izquierda (IN) del Pocket Operator con un cable TRS 3.5 mm.',
          'En el Pocket Operator, cambia el modo Sync (combinación con BPM) hasta ver SY2 en la pantalla LCD.',
          'Pulsa PLAY en el Pocket Operator (quedará esperando) y luego PLAY en el Volca Drum: ambos arrancarán clavados.',
        ],
      },
      {
        title: 'Transición de directo con Punch-in FX + Pattern Chain',
        goal: 'Pasar de un loop básico de 16 pasos a un drop con variación.',
        steps: [
          'Copia el patrón 1 al patrón 2 (WRITE + PATTERN + 2) y quítale el bombo al patrón 2.',
          'Encadena 1 → 1 → 2 → 1 manteniendo PATTERN y pulsando 1, 1, 2, 1.',
          'Cuando entre el patrón 2, mantén FX y combina filtros/stutter en los botones 1–15; suelta en el golpe 1 del drop.',
        ],
      },
    ],
  },
  ...NEW_HARDWARE_SYNTHS,
];
