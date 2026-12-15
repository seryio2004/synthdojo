import type { Locale } from './i18n';
import type {
  HardwareControl,
  HardwareRecipe,
  HardwareShortcut,
  HardwareSynth,
  HardwareVariant,
} from './hardwareGuides';

type ControlEn = {
  label: string;
  section: string;
  summary: string;
  whatItDoes: string;
  howToUse: string;
  proTip?: string;
};

type VariantEn = {
  tagline: string;
  rightTopButton: { summary: string; whatItDoes: string; howToUse: string };
  knobsInfo: { summary: string; whatItDoes: string; howToUse: string };
  matrixInfo: { summary: string; whatItDoes: string; howToUse: string };
  extraShortcut: HardwareShortcut;
};

type SynthEn = {
  aka: string;
  type: string;
  summary: string;
  signalFlow: string[];
  sections: string[];
  controls: Record<string, ControlEn>;
  shortcuts: HardwareShortcut[];
  recipes: HardwareRecipe[];
  variants?: Record<string, VariantEn>;
};

const HARDWARE_SYNTHS_EN: Partial<Record<HardwareSynth['id'], SynthEn>> = {
  'volca-drum': {
    aka: 'Digital Percussion Synthesizer (6 Parts)',
    type: 'DSP Percussion · Dual Layer + Waveguide',
    summary:
      'No samples required: it synthesizes every hit in real time across 6 independent parts. Each part has 2 layers (Layer 1 & 2) with an oscillator (SRC), modulator (MOD), and envelope (EG), plus the physical Waveguide resonator on the gold half.',
    signalFlow: [
      'SRC (Wave × 2 layers)',
      'PITCH / MOD (Amount·Rate)',
      'EG (Attack·Release)',
      'BIT / FOLD / DRIVE / GAIN',
      'SEND → WAVEGUIDE (Decay·Body·Tune)',
    ],
    sections: ['Layers & Selection', 'Synthesis (SRC/MOD/EG)', 'Waveguide & Global', 'Sequencer'],
    controls: {
      'vd-oled': {
        label: 'OLED DISPLAY (LAY 1-2 · SRC · MOD · EG)',
        section: 'Layers & Selection',
        summary: 'Displays the active layer, SRC/MOD/EG waveforms, and the Waveguide model.',
        whatItDoes:
          'Shows in real time whether you are editing Layer 1, Layer 2, or LAY 1-2, the selected oscillator/modulation/envelope icon, and the resonator animation (Tube or String).',
        howToUse:
          'Watch it while turning SELECT / PARAM to browse SRC waveforms, MOD types, EG curves, and per-part effects (BIT, FOLD, DRIVE, PAN).',
      },
      'vd-level': {
        label: 'LEVEL / VALUE',
        section: 'Layers & Selection',
        summary: 'Layer volume (or value of the parameter selected with SELECT PARAM).',
        whatItDoes:
          'In normal mode it sets the volume of Layer 1, Layer 2, or both. When you pick a sub-parameter with SELECT PARAM (such as SRC, BIT, FOLD, DRIVE, or PAN), this knob adjusts its value.',
        howToUse:
          'Turn SELECT PARAM to choose the parameter you want to edit, then turn LEVEL / VALUE to dial it in.',
      },
      'vd-mod': {
        label: 'MOD (AMOUNT / RATE)',
        section: 'Synthesis (SRC/MOD/EG)',
        summary: 'Depth (AMOUNT) and speed (RATE) of pitch modulation.',
        whatItDoes:
          'Applies a pitch sweep (pitch envelope) or fast modulation to the oscillator. This is what turns a plain sine wave into a punchy kick drum or metallic FM percussion.',
        howToUse:
          'Raise AMOUNT to add punch to the hit and set RATE to decide whether the pitch drops in an instant (kick) or oscillates (robotic/metallic tones).',
      },
      'vd-select-param': {
        label: 'SELECT / PARAM',
        section: 'Synthesis (SRC/MOD/EG)',
        summary: 'Main encoder to choose SRC (wave), MOD type, EG curve, and FX (BIT/FOLD/DRIVE/PAN).',
        whatItDoes:
          'Scrolls through the synthesis parameters shown on the OLED display: waveform (Sine, Saw, HPF/LPF/BPF Noise), MOD type, EG curve, Bit Reduction, Wavefolder, Drive, and Pan.',
        howToUse:
          'Turn it to move the cursor on the OLED display, then use LEVEL / VALUE to change the selected value or type.',
        proTip: 'Press the encoder to quickly toggle between core parameters and texture effects (BIT/FOLD/DRIVE).',
      },
      'vd-pitch': {
        label: 'PITCH',
        section: 'Synthesis (SRC/MOD/EG)',
        summary: 'Fundamental tuning of the active layer.',
        whatItDoes: 'Sets the base oscillator frequency for the selected layer (Layer 1, 2, or both).',
        howToUse: 'Dial it low for deep kicks or turn it up for hi-hats, rimshots, and sharp clicks.',
      },
      'vd-eg': {
        label: 'EG (ATTACK / RELEASE)',
        section: 'Synthesis (SRC/MOD/EG)',
        summary: 'Amplitude envelope: attack time (ATTACK) and tail (RELEASE).',
        whatItDoes:
          'ATTACK controls how fast the hit enters; RELEASE defines how long it takes to fade out. Short Release yields dry hi-hats and clicks; long Release creates toms and cymbals.',
        howToUse:
          'Keep ATTACK at minimum for snappy percussion and use RELEASE to sculpt how much space the hit occupies in the mix.',
      },
      'vd-send': {
        label: 'SEND (→ Waveguide)',
        section: 'Waveguide & Global',
        summary: 'Amount of the current part sent to the Waveguide resonator.',
        whatItDoes:
          'Determines how much of the selected part feeds the physical resonator (Tube or String). Each of the 6 parts has its own SEND level.',
        howToUse:
          'Leave it at 0 on the kick to keep the low end clean, and turn it up on snares, percussion, or claps for metallic body.',
      },
      'vd-waveguide': {
        label: 'WAVE GUIDE (DECAY / BODY / TUNE)',
        section: 'Waveguide & Global',
        summary: 'Master Tube/String physical resonator with 3 knobs arranged in a triangle.',
        whatItDoes:
          'DECAY controls the resonance length, BODY shapes the harmonic character/damping, and TUNE sets the fundamental pitch of the resonator.',
        howToUse:
          'Turn up SEND on a part, switch between Tube and String with FUNC + step 11 (MODEL), and sweep TUNE while playing to get metallic melodies.',
        proTip: 'Record TUNE movements with REC (Motion) to create hypnotic tuned percussion lines.',
      },
      'vd-global': {
        label: 'SWING / TEMPO / VOLUME',
        section: 'Waveguide & Global',
        summary: 'Groove (SWING), clock speed (TEMPO), and master level (VOLUME).',
        whatItDoes:
          'SWING shifts even-numbered 16th notes for a human feel; TEMPO sets the BPM (with a beat-synced blinking LED); VOLUME controls the master output.',
        howToUse: 'Add a touch of SWING (52% to 60%) on house or breakbeat grooves to loosen up the rhythm.',
      },
      'vd-layer-buttons': {
        label: 'EDIT/STEP · ACT. STEP (SLICE) · LAYER 1/2 (ACCENT)',
        section: 'Layers & Selection',
        summary: 'Switches edit mode, toggles active steps/rolls (SLICE), and selects Layer 1, 2, or 1+2 (ACCENT).',
        whatItDoes:
          'EDIT/STEP toggles between step editing and parameter editing; ACT. STEP skips steps in the bar (and opens SLICE with FUNC); LAYER 1/2 chooses which layer to edit (and opens ACCENT with FUNC).',
        howToUse:
          'Press LAYER 1/2 to sculpt Layer 1 (body) and Layer 2 (transient) separately, or hold FUNC + ACT. STEP to add SLICE rolls.',
      },
      'vd-func-rec': {
        label: 'STEP JUMP · MUTE · PLAY · REC · FUNC',
        section: 'Sequencer',
        summary: 'Performance tools (Step Jump, Mute), Kit/Program save & load, transport, and Shift (FUNC).',
        whatItDoes:
          'PLAY and REC handle playback and live/Motion recording; MUTE silences parts; STEP JUMP jumps to any step; FUNC unlocks LOAD/SAVE KIT, LOAD/SAVE PRG, and the bottom strip functions.',
        howToUse:
          'Press FUNC + MUTE (SAVE KIT) or FUNC + REC (SAVE PRG) to store your sounds and patterns.',
      },
      'vd-parts': {
        label: 'PARTS 1–6 (Left touch strip)',
        section: 'Layers & Selection',
        summary: 'The 6 percussion parts (and steps 1–6 in Step mode).',
        whatItDoes:
          'In normal mode they trigger and select each of the 6 drum parts for editing. In Step mode they represent steps 1 through 6 of the sequencer.',
        howToUse: 'Tap a part from 1 to 6 to select it, shape its sound with the black knobs, and activate its steps.',
      },
      'vd-steps': {
        label: 'STEPS 7–16 · COPY · CHOKE · RANDOMIZE · MODEL · MOTION · CLEAR',
        section: 'Sequencer',
        summary: 'Sequencer steps 7–16 plus advanced utilities while holding FUNC.',
        whatItDoes:
          'While holding FUNC: 7 COPY, 8 CHOKE, 9 RANDOMIZE LAYER, 10 RANDOMIZE PATTERN, 11 MODEL (Tube/String), 12–14 MOTION (On/Off, Clr Part, Clr All), and 15–16 CLEAR (Part, All).',
        howToUse:
          'Hold FUNC and press 9 (LAYER) to generate instant random drum sounds, or 10 (PATTERN) to spark new rhythms.',
      },
    },
    shortcuts: [
      { combo: 'FUNC + 9 (RANDOMIZE LAYER)', action: 'Randomizes the current layer sound for instant inspiration.' },
      { combo: 'FUNC + 10 (RANDOMIZE PATTERN)', action: 'Randomizes the step pattern of the selected part.' },
      { combo: 'FUNC + 11 (MODEL: TUBE / STRING)', action: 'Switches the Waveguide resonator between cylindrical Tube and String.' },
      { combo: 'FUNC + 8 (CHOKE)', action: 'Enables Choke so one part cuts off another (ideal for closed/open Hi-Hats).' },
      { combo: 'FUNC + 12 (MOTION ON/OFF)', action: 'Toggles playback of recorded knob automation (Motion Sequence).' },
      { combo: 'FUNC + ACT. STEP (SLICE) / LAYER 1/2 (ACCENT)', action: 'Edits rolls (Slice) or accented hits (Accent) per step.' },
    ],
    recipes: [
      {
        title: 'Punchy, dry Techno Kick',
        goal: 'Build a deep kick with a crisp transient using both layers.',
        steps: [
          'Select PART 1 and press LAYER 1/2 until only Layer 1 is shown on the OLED display.',
          'Use SELECT PARAM to set SRC = Sine, dial PITCH low, and set EG RELEASE to medium.',
          'Raise MOD AMOUNT and set a fast MOD RATE to create the punchy pitch-drop thump.',
          'Press LAYER 1/2 to switch to Layer 2, set SRC = HPF Noise, very short EG RELEASE, and subtle LEVEL for the click.',
          'Keep SEND at 0 to preserve clean sub-bass and add a touch of DRIVE via SELECT PARAM.',
        ],
      },
      {
        title: 'Industrial metallic percussion with Waveguide',
        goal: 'Extract tuned mechanical textures from a simple pattern.',
        steps: [
          'On PART 4 choose SRC = Saw or BPF Noise and turn up FOLD via SELECT PARAM + LEVEL/VALUE.',
          'Enable a few syncopated steps (e.g. 3, 7, 12, 15) and apply SLICE (FUNC + ACT. STEP) on step 15.',
          'Turn Part 4 SEND up to 70% and dial in DECAY and BODY on the WAVE GUIDE triangle.',
          'Press REC and sweep TUNE in real time to record metallic melodies with Motion Sequence.',
        ],
      },
    ],
  },

  'digitakt-v2': {
    aka: '16-Track Drum Computer & Stereo Sampler · 128 Steps',
    type: 'Stereo Sampler · 16 Tracks · 3 LFOs · Euclidean Sequencer',
    summary:
      'The complete evolution of the Elektron classic: 16 tracks freely configurable as Stereo Audio or MIDI, a sequencer up to 128 steps (8 pages), 5 SRC machines (Oneshot, Werp, Stretch, Repitch, Grid), swappable filters (including Comb and EQ), 3 LFOs per track (under MOD), Chorus, and a Euclidean sequencer.',
    signalFlow: [
      'SRC (Stereo · 5 Machines)',
      'FLTR (Multi/LP4/Comb/EQ + Base-Width)',
      'AMP (ADSR + Overdrive)',
      'MOD (3× LFOs per track)',
      'FX (Chorus + Delay + Reverb + Comp)',
    ],
    sections: ['Parameter Pages', 'Encoders A–H', '128-Step Sequencer & P-Locks', 'Workflow & Live'],
    controls: {
      'dt-vol-data': {
        label: 'MAIN VOLUME · LEVEL/DATA (Preset Pool)',
        section: 'Workflow & Live',
        summary: 'Master volume and main encoder for navigation, track level, and Preset Pool.',
        whatItDoes:
          'Main Volume controls the overall output. Level/Data adjusts the selected track volume, navigates menus, and pressing it opens the Preset Pool to swap sounds on the fly.',
        howToUse:
          'Turn Level/Data for quick track mixing or press FUNC + Level/Data to browse the Preset Pool.',
      },
      'dt-encoders': {
        label: 'ENCODERS A–H',
        section: 'Encoders A–H',
        summary: '8 endless encoders (A–D top, E–H bottom) controlling the active OLED page.',
        whatItDoes:
          'Normal turn = fine adjustment; push + turn = coarse jumps; FUNC + push = reset parameter to its default value.',
        howToUse:
          'Hold a step in Grid Rec and turn any of the 8 encoders A–H to record an instant Parameter Lock.',
      },
      'dt-trig': {
        label: 'TRIG (Quantize)',
        section: 'Parameter Pages',
        summary: 'Note, velocity, length, Trig Conditions, Euclidean sequencer, and (with FUNC) Quantize.',
        whatItDoes:
          'Sets each step’s note, velocity, length, and probability/condition (e.g. 1:4 or 50%). Also hosts the Euclidean Sequencer, and FUNC + TRIG opens the Quantize menu.',
        howToUse:
          'Hold a step and set COND so a fill triggers every 4 loops, or enable Euclidean mode on the TRIG page.',
      },
      'dt-src': {
        label: 'SRC (Machine)',
        section: 'Parameter Pages',
        summary: 'Stereo sample engine with 5 machines: Oneshot, Werp, Stretch, Repitch, and Grid.',
        whatItDoes:
          'Controls the stereo sample (Tune, Start, Length, Loop, Slice). FUNC + SRC opens the Machine selector to switch between Oneshot, Grid (slice chopping), Werp, Stretch, Repitch, or MIDI track.',
        howToUse:
          'Press FUNC + SRC → pick GRID to slice a breakbeat into 16 chops and trigger each hit with P-Locks.',
        proTip: 'Any of the 16 tracks can be set to Stereo Audio or MIDI from FUNC + SRC.',
      },
      'dt-fltr': {
        label: 'FLTR (Setup)',
        section: 'Parameter Pages',
        summary: 'Swappable filter (Multi-Mode, LP4, Comb−/+, EQ) + Base-Width filter.',
        whatItDoes:
          'Main filter with an ADSR envelope plus a Base-Width filter on its second page. FUNC + FLTR (Setup) switches the filter machine between Multi-Mode, LP4, Comb−/+, EQ, and Legacy.',
        howToUse:
          'Press FUNC + FLTR to load Comb+ on a percussion track and pull out tuned metallic resonances.',
      },
      'dt-amp': {
        label: 'AMP (Sequencer)',
        section: 'Parameter Pages',
        summary: 'Amplitude envelope, Overdrive, Pan, and Chorus, Delay, and Reverb sends.',
        whatItDoes:
          'Shapes Attack, Hold, Decay/Release, Overdrive, Pan, and independent sends to Chorus, Delay, and Reverb. FUNC + AMP opens Sequencer settings.',
        howToUse:
          'Use P-Locks on the Delay/Reverb sends to launch a single snare hit into space.',
      },
      'dt-fx': {
        label: 'FX (Send FX)',
        section: 'Parameter Pages',
        summary: 'Per-track effects (Bit, SRR, Overdrive) and global Send FX (Chorus, Delay, Reverb, Comp).',
        whatItDoes:
          'Controls per-track degradation/saturation, while FUNC + FX (Send FX) opens the global Chorus, Delay, Reverb, and stereo Master Compressor with Sidechain.',
        howToUse:
          'Press FUNC + FX to reach the Compressor, set SCS = T1 (your kick), and lower Threshold for club-ready pump.',
      },
      'dt-mod': {
        label: 'MOD (Mixer · 3× LFO)',
        section: 'Parameter Pages',
        summary: '3 assignable LFOs per track and (with FUNC) the 16-track Mixer.',
        whatItDoes:
          'Press MOD repeatedly to cycle through LFO 1, LFO 2, and LFO 3 (an LFO can even modulate another LFO). FUNC + MOD opens the global Mixer and external inputs.',
        howToUse:
          'Assign LFO 1 (RND wave in HOLD mode) to Slice or Sample Start, and LFO 2 to Pan for stereo movement.',
      },
      'dt-func': {
        label: 'FUNC (Orange Shift Key)',
        section: 'Workflow & Live',
        summary: 'Master orange Shift key: accesses every secondary function printed in yellow.',
        whatItDoes:
          'Combined with any button, it triggers its yellow secondary function (Machine, Setup, Send FX, Mixer, Copy/Clear/Paste, Save/Reload, Mute Mode, Fill/Setup).',
        howToUse:
          'Golden rule before live tweaking: FUNC + YES saves the temp pattern; FUNC + NO reloads it instantly.',
      },
      'dt-left-col': {
        label: 'KB (Setup) · TRK (Mute Mode) · PTN (Bank) · SONG (Edit)',
        section: 'Workflow & Live',
        summary: 'Keyboard mode, track selection/Mutes, pattern/bank switching, and Song Mode.',
        whatItDoes:
          'KB activates the chromatic keyboard on keys 1–16; TRK selects tracks (FUNC + TRK opens Mute Mode); PTN switches patterns (FUNC + PTN = Bank); SONG chains patterns together.',
        howToUse:
          'Hold TRK and turn any encoder A–H to apply CONTROL ALL across every audio track at once.',
      },
      'dt-utils': {
        label: 'PERFORM · SAVE PROJ · SAMPLES · TAP TEMPO',
        section: 'Workflow & Live',
        summary: 'Perform Kit, project settings/save, direct sampling (Samples), and Tap Tempo.',
        whatItDoes:
          'Perform lets you mangle the kit live without overwriting the pattern; the gear icon opens Settings (FUNC = Save Proj); Samples opens the sampler/browser; the metronome sets BPM and Tap Tempo.',
        howToUse:
          'Enable Perform Kit before a live set to improvise with filters and sends without risking your saved kit.',
      },
      'dt-transport': {
        label: '● REC (Copy) · ▶ PLAY (Clear) · ■ STOP (Paste)',
        section: '128-Step Sequencer & P-Locks',
        summary: 'Grid Recording, Live Recording, transport, and Copy / Clear / Paste with FUNC.',
        whatItDoes:
          'REC = step-by-step editing; REC + PLAY = live recording (including knob movements). With FUNC: REC copies, PLAY clears, and STOP pastes steps, pages, or patterns.',
        howToUse:
          'Use FUNC + REC / FUNC + STOP to copy a 16-step page or an entire sound to another track in one second.',
      },
      'dt-yes-no-arrows': {
        label: 'YES (Save) · NO (Reload) · ARROWS (Trig Mode / μTime)',
        section: '128-Step Sequencer & P-Locks',
        summary: 'Confirm/Save, Cancel/Reload, Trig Modes (▲/▼), and Microtiming (◄/►).',
        whatItDoes:
          'YES/NO confirm actions and with FUNC save/reload the temp pattern. ▲/▼ arrows shift octaves or Trig Mode (FUNC + ▲/▼: Velocity, Retrig, Preset Pool, Slices). ◄/► arrows nudge Microtiming (μTime).',
        howToUse:
          'Hold a step and press ◄ or ► to nudge that hit a few milliseconds off the grid (Microtiming).',
      },
      'dt-page-scale': {
        label: 'PAGE (Fill / Setup · 8 LEDs = 128 steps)',
        section: 'Workflow & Live',
        summary: 'Navigates up to 8 pages (128 steps), triggers Fills, and opens Scale Setup.',
        whatItDoes:
          'Cycles through up to 8 pages of 16 steps (128 steps total). Holding PAGE during playback triggers the FILL condition. FUNC + PAGE opens Scale Setup for per-track lengths (polyrhythms).',
        howToUse: 'Switch to Per Track in FUNC + PAGE to run a 12-step synth line against a 16-step drum groove.',
      },
      'dt-tracks': {
        label: '1–16 · TRACK / MUTE / TRIG KEYS',
        section: '128-Step Sequencer & P-Locks',
        summary: '16 mechanical keys: tracks 1–16 (Stereo Audio/MIDI), Mutes, and P-Lock steps.',
        whatItDoes:
          'In Grid Recording they toggle steps on/off. With TRK they select tracks; in Mute Mode they mute each track. Holding a step while turning A–H creates a Parameter Lock exclusive to that step.',
        howToUse:
          'Hold an active step and turn any encoder A–H: the key flashes to confirm an active P-Lock on that step.',
      },
    },
    shortcuts: [
      { combo: 'FUNC + YES / FUNC + NO', action: 'Save Temp / Reload: saves the current pattern and restores it instantly after wild live tweaks.' },
      { combo: 'FUNC + SRC / FUNC + FLTR', action: 'Switches the audio Machine (Grid, Werp, Stretch…) or filter type (Comb, LP4, EQ).' },
      { combo: 'FUNC + MOD / FUNC + FX', action: 'Opens the 16-track Mixer or Send FX (Chorus, Delay, Reverb, Compressor).' },
      { combo: 'Hold TRK + turn encoder', action: 'Control All: modifies that parameter across all audio tracks simultaneously.' },
      { combo: 'FUNC + TRK (×2)', action: 'Toggles between Global Mute (green) and Pattern Mute (purple) on keys 1–16.' },
      { combo: 'Hold STEP + ◄ / ►', action: 'Microtiming (μTime): nudges that step slightly ahead of or behind the beat.' },
    ],
    recipes: [
      {
        title: 'Chop a breakbeat with the GRID machine',
        goal: 'Rearrange a drum loop in seconds using slices and P-Locks.',
        steps: [
          'Load a loop onto a track and press FUNC + SRC (Machine) → choose GRID (16 slices).',
          'Place steps in Grid Rec (or enable the Euclidean sequencer under TRIG).',
          'Press FUNC + ▼ (Trig Mode) → pick SLICE, or P-Lock the SLICE encoder on individual steps.',
          'Press MOD and assign LFO 1 (RND / HOLD) to Filter Freq or Pan for stereo life.',
        ],
      },
      {
        title: 'Live build-up with Control All + Reload',
        goal: 'Twist all 16 tracks during a breakdown and snap back cleanly on the drop.',
        steps: [
          'Press FUNC + YES (Save) to store the clean state of your pattern.',
          'Open FLTR or AMP, hold TRK, and push up Reverb/Delay sends while sweeping the Cutoff.',
          'On beat 1 of the drop press FUNC + NO (Reload): everything snaps right back in time.',
        ],
      },
    ],
  },

  'td3-acid': {
    aka: 'Analog Roland TB-303 Clone · Yellow Smiley Edition',
    type: 'Monophonic Analog Synthesizer · Acid Bass',
    summary:
      'The machine that defined Acid House and Techno. A single analog oscillator (Sawtooth or Square), a resonant 24 dB/oct low-pass filter with unmistakable character, built-in distortion on the right, and a sequencer built around Pitch Mode, Time Mode, Accent, and Slide.',
    signalFlow: [
      'VCO (Tune · Saw/Sqr)',
      'VCF 4-Pole (Cutoff + Resonance)',
      'ENVELOPE + DECAY + ACCENT',
      'DISTORTION (Drive · Tone · Level)',
      'VOLUME → OUTPUT',
    ],
    sections: ['VCO & Filter', 'Envelope & Character', 'Distortion & Output', '303 Sequencer'],
    controls: {
      'td3-tuning': {
        label: 'TUNE',
        section: 'VCO & Filter',
        summary: 'Fine tuning of the analog oscillator (approx. ±1 octave).',
        whatItDoes: 'Adjusts the overall analog pitch of the synthesizer.',
        howToUse: 'Leave it centered (12 o’clock) for A=440 Hz tuning, or tune it by ear against your Digitakt or Volca.',
      },
      'td3-cutoff': {
        label: 'CUTOFF',
        section: 'VCO & Filter',
        summary: 'Cutoff frequency of the 24 dB/oct analog low-pass filter.',
        whatItDoes:
          'The knob you will touch the most. Closed to the left gives a dark, round bass; opening it to the right unleashes the acid scream.',
        howToUse: 'Start with it low on an acid line and slowly open it over 8 or 16 bars.',
      },
      'td3-reso': {
        label: 'RESONANCE',
        section: 'VCO & Filter',
        summary: 'Boosts the peak at the cutoff frequency (liquid squelch).',
        whatItDoes:
          'Feeds back the frequency right at the filter cutoff. Between 60% and 90% you get the unmistakable nasal, liquid 303 squelch.',
        howToUse: 'Pair high RESONANCE + low-mid CUTOFF + high ENVELOPE for the classic acid “wow-wow”.',
      },
      'td3-envmod': {
        label: 'ENVELOPE (Env Mod)',
        section: 'Envelope & Character',
        summary: 'How far the envelope opens the filter on each note.',
        whatItDoes:
          'Controls how hard each note pushes the Cutoff upward before falling back down. Without ENVELOPE the sound stays flat.',
        howToUse: 'Turn it up to 60–80% while Cutoff is low: every note will bite sharply and snap back into the lows.',
      },
      'td3-decay': {
        label: 'DECAY',
        section: 'Envelope & Character',
        summary: 'Speed at which the filter closes after each note.',
        whatItDoes:
          'Short Decay yields tight, percussive blips; long Decay stretches out the filter sweep.',
        howToUse: 'Classic 303 circuit quirk: ACCENT notes always have a shorter, snappier decay even when Decay is turned up.',
      },
      'td3-accent': {
        label: 'ACCENT',
        section: 'Envelope & Character',
        summary: 'Intensity of steps programmed with Accent.',
        whatItDoes:
          'On steps marked with Accent, it boosts volume and injects an extra spike into the filter and resonance (the signature acid “wow”).',
        howToUse: 'Without accented steps in your pattern this knob does nothing. Program 3 or 4 Accents and turn it up to 75%.',
        proTip: 'The secret to the 303 sound is combining ACCENT + SLIDE on the same step.',
      },
      'td3-patchbay': {
        label: 'FILTER IN · SYNC IN · CV OUT · GATE OUT · PHONES',
        section: 'Distortion & Output',
        summary: 'Mini-jacks for analog clock sync (SYNC IN), CV/Gate control, external filter input, and headphones.',
        whatItDoes:
          'FILTER IN routes external audio through the 303 filter; SYNC IN receives analog clock (e.g. from Volca Drum SYNC OUT); CV/GATE OUT drive other analog synths.',
        howToUse: 'Patch Volca Drum SYNC OUT into SYNC IN and select TRIG clock (2PPQ) to sync without MIDI.',
      },
      'td3-dist': {
        label: 'DISTORTION (DRIVE / TONE / LEVEL + OFF/ON)',
        section: 'Distortion & Output',
        summary: 'Built-in Boss DS-1-style analog overdrive in the top-right corner.',
        whatItDoes:
          'Adds raw saturation after the filter. Engaged via the OFF/ON switch right below it (next to the Smiley) and shaped with DISTORTION (Drive), TONE, and LEVEL.',
        howToUse: 'Switch it on for acid techno and rave; keep TONE toward center/left so you don’t lose the low end.',
      },
      'td3-tempo': {
        label: 'TEMPO',
        section: '303 Sequencer',
        summary: 'Internal sequencer speed (SLOW to FAST).',
        whatItDoes: 'Sets the BPM when the TD-3 runs on its internal clock (INT). When receiving external clock via MIDI/USB/SYNC, the external clock takes over.',
        howToUse: 'Turn freely in INT mode or use the WRITE/NEXT (TAP) button to tap in the tempo.',
      },
      'td3-wave': {
        label: 'WAVEFORM (SAW / SQR)',
        section: 'VCO & Filter',
        summary: 'Slide switch between sawtooth (left) and square wave (right).',
        whatItDoes:
          'Selects the VCO waveform. Sawtooth is aggressive and cutting; Square sounds hollower, deeper, and rubbery.',
        howToUse: 'Start on SAW for classic acid lines; flip to SQR for electro and dark acid bass.',
      },
      'td3-group': {
        label: 'TRACK / PATTERN GROUP (I–IV)',
        section: '303 Sequencer',
        summary: 'Rotary selector for pattern bank (I, II, III, IV) or track (1–7).',
        whatItDoes: 'Chooses which group (I to IV) you store or play patterns from (each group holds two A/B sections of 8 patterns).',
        howToUse: 'Turn to I–IV, then press one of keys 1–8 on the lower keyboard to pick your pattern.',
      },
      'td3-mode': {
        label: 'MODE (TRACK / PATTERN · WRITE / PLAY)',
        section: '303 Sequencer',
        summary: 'Main rotary switch between writing or playing Patterns and Tracks.',
        whatItDoes:
          'PATTERN WRITE lets you program steps; PATTERN PLAY loops your patterns; TRACK WRITE/PLAY chains multiple patterns into a song.',
        howToUse: 'Set to PATTERN WRITE to build your line, then switch to PATTERN PLAY to tweak the filter knobs live.',
      },
      'td3-dist-vol': {
        label: 'DISTORTION (OFF/ON) · VOLUME',
        section: 'Distortion & Output',
        summary: 'Distortion bypass switch and master output volume knob.',
        whatItDoes: 'The OFF/ON switch engages the distortion circuit; VOLUME sets the final main output and headphone level.',
        howToUse: 'Flip it ON mid-drop to instantly double the aggression of your acid line.',
      },
      'td3-start-clear': {
        label: 'CLEAR (RAND) · START/STOP',
        section: '303 Sequencer',
        summary: 'Clears the current pattern (CLEAR), generates random patterns (RAND), and starts/stops playback.',
        whatItDoes:
          'START/STOP starts or stops the sequencer. In PATTERN WRITE, CLEAR erases the pattern; CLEAR + PATTERN generates a random pattern (RAND).',
        howToUse: 'In PATTERN WRITE press CLEAR to start fresh, or trigger the randomizer for instant acid ideas in 1 second.',
      },
      'td3-pitch-fn': {
        label: 'PITCH MODE · FUNCTION (NORMAL MODE)',
        section: '303 Sequencer',
        summary: 'Enters note-entry mode (PITCH MODE) or returns to normal mode (FUNCTION).',
        whatItDoes:
          'The 303 sequencer separates pitch and rhythm: PITCH MODE enters notes on the C–C keyboard (with octaves, Accent, and Slide); FUNCTION exits or selects patterns.',
        howToUse: 'In PATTERN WRITE, press PITCH MODE, enter your notes on C–C, then move on to TIME MODE.',
      },
      'td3-keys': {
        label: 'KEYBOARD C–C (PATTERNS 1–8 · SYNC · COPY/PASTE)',
        section: '303 Sequencer',
        summary: 'One-octave keyboard (C to C), pattern selector 1–8, and SYNC setup (INT/MIDI/USB/TRIG).',
        whatItDoes:
          'In PITCH MODE enters melody notes. In PATTERN PLAY selects patterns 1–8. In SYNC mode (BACK + WRITE/NEXT) the black keys pick the clock source (INT, MIDI, USB, TRIG, and PPQ).',
        howToUse: 'Press BACK + WRITE/NEXT and hit the MIDI key (C#) to sync over MIDI with the Digitakt II.',
      },
      'td3-time-mod': {
        label: 'TIME MODE · DOWN / UP · ACCENT · SLIDE',
        section: '303 Sequencer',
        summary: 'Rhythm programming (Note, Tie, Rest) plus octave, Accent, and Slide modifiers.',
        whatItDoes:
          'TIME MODE defines each step’s rhythm (Note, Tie, or Rest). In PITCH MODE the lower buttons add DOWN (−1 oct), UP (+1 oct), ACCENT, and SLIDE (portamento).',
        howToUse: 'Put SLIDE on octave jumps (DOWN/UP) and ACCENT on 3–4 steps: that’s where the classic Acid groove comes alive.',
      },
      'td3-back-next': {
        label: 'BACK · WRITE/NEXT (SYNC / TAP)',
        section: '303 Sequencer',
        summary: 'Steps backward (BACK) or forward (WRITE/NEXT), opens SYNC, and Tap Tempo.',
        whatItDoes:
          'Lets you step through and edit a pattern without wiping it. Pressing BACK + WRITE/NEXT together opens the SYNC menu.',
        howToUse: 'In PATTERN WRITE press WRITE/NEXT to audition each step one by one and add ACCENT or SLIDE.',
      },
    },
    shortcuts: [
      { combo: 'BACK + WRITE/NEXT', action: 'Opens the SYNC menu: choose INT (C), MIDI (C#), USB (D), or TRIG (F) and PPQ.' },
      { combo: 'PATTERN WRITE → CLEAR', action: 'Clears the current pattern to start from scratch.' },
      { combo: 'PITCH MODE → Note + UP/DOWN + ACCENT/SLIDE', action: 'Assigns octave, accent, and portamento step by step.' },
      { combo: 'PATTERN WRITE + CLEAR + PATTERN (RAND)', action: 'Generates a random acid pattern on the spot.' },
    ],
    recipes: [
      {
        title: 'Your first classic Acid line in 60 seconds',
        goal: 'Program a hypnotic pattern with Accent and Slide that sounds like Acid House immediately.',
        steps: [
          'Set MODE to PATTERN WRITE and press CLEAR.',
          'Press PITCH MODE and enter 8–16 notes on C–C, flipping a few with DOWN or UP (+1 octave).',
          'Mark ACCENT on 3 or 4 notes, and mark SLIDE on 2 octave jumps.',
          'Press TIME MODE and alternate Note, Tie, and Rest to carve out groovy pockets.',
          'Switch MODE to PATTERN PLAY, hit START/STOP, select SAW, set CUTOFF to 30%, RESONANCE to 75%, ENVELOPE to 70%, and ACCENT to 80%.',
        ],
      },
      {
        title: 'Sync the TD-3-AM with the Digitakt II (v2) or Volca Drum',
        goal: 'Have the TD-3 start and lock tightly to your drum machine’s BPM.',
        steps: [
          'With Digitakt II: connect Digitakt MIDI OUT to TD-3 MIDI IN, press BACK + WRITE/NEXT, and select MIDI (C# key).',
          'With Volca Drum: connect Volca SYNC OUT to TD-3 SYNC IN, press BACK + WRITE/NEXT, and select TRIG (F) + 2PPQ (G#).',
          'Press PLAY on your master machine and the TD-3 will launch locked to the tempo.',
        ],
      },
    ],
  },

  'pocket-operator': {
    aka: 'Full Series (PO-12 to PO-35) · 9 Real Models Selector',
    type: 'Pocket Micro-Synthesizers / Samplers · 16 Steps',
    summary:
      'Every Pocket Operator shares the same ultra-compact bare-PCB layout with an animated LCD display, 2 A/B knobs, a 16-step matrix, and 16 real-time Punch-in FX. Switch models above to view its real photo and see what each button does on that unit.',
    signalFlow: [
      'SOUND (1–16 slots)',
      'KNOB A & B (Parameters / Filter)',
      'SEQUENCER (16 steps + P-Locks)',
      'PUNCH-IN FX (1–16 live)',
      'SYNC IN/OUT → LINE OUT',
    ],
    sections: ['Display & Control', 'Knobs A & B', '1–16 Sequencer', 'Live & FX'],
    variants: {
      'po-33': {
        tagline: 'Micro Sampler · 40s memory · Built-in mic (8 Melodic + 8 Drum)',
        rightTopButton: {
          summary: 'Records samples via the built-in mic or line input into slots 1–16.',
          whatItDoes: 'Hold RECORD + button 1–8 (Melodic, chromatic scale) or 9–16 (Drum, auto-sliced into 16 chops) to sample on the spot.',
          howToUse: 'Hold RECORD + slot 9 and sing or feed a breakbeat via Line In: the PO-33 automatically slices it across 16 pads.',
        },
        knobsInfo: {
          summary: 'Cycles between PITCH/VOL, FILTER/RESO, and TRIM (Start/Length) when pressing FX.',
          whatItDoes: 'Tap FX (without holding) to switch the 3 A/B knob modes: pitch/volume, LP/HP filter + resonance, and sample start/length trim.',
          howToUse: 'Tighten each hit’s start point in TRIM mode, then sweep the filter in FLTR mode while holding WRITE.',
        },
        matrixInfo: {
          summary: '1–8 = Melodic banks (played chromatically); 9–16 = Drum kits (16 slices each).',
          whatItDoes: 'In Sound mode they pick the active bank; in Write mode they toggle the 16 sequencer steps; while holding FX they trigger 16 live effects.',
          howToUse: 'Pick a Melodic bank (SOUND + 1) to play melodies on the 16 keys, or use banks 9–16 to chop drums.',
        },
        extraShortcut: { combo: 'RECORD + SOUND', action: 'Deletes the sound in the current bank (PO-33 K.O!).' },
      },
      'po-12': {
        tagline: 'Synthesized drum machine · 16 drum sounds + 16 Punch-in FX',
        rightTopButton: {
          summary: 'Adds per-step accents and controls groove/swing.',
          whatItDoes: 'Holding this button or combining it with steps lets you emphasize hits (Accent) and adjust global swing.',
          howToUse: 'Place accents on kicks and snares to give your beat immediate dynamics.',
        },
        knobsInfo: {
          summary: 'Knob A = PITCH / TONE · Knob B = DECAY / CHARACTER of the drum sound.',
          whatItDoes: 'Each of the 16 sounds (kick, snare, hats, cowbell, blips) has two live-tweakable parameters recordable per step.',
          howToUse: 'Hold WRITE while the beat plays and turn Knobs A and B to record pitch and decay automation.',
        },
        matrixInfo: {
          summary: '16 synthesized drum sounds (Kick, Snare, Hats, Clap, Tom, Noise, Blips).',
          whatItDoes: 'In Sound mode they select the instrument; in Write mode they program the 16 steps; while holding FX they apply 16 live effects.',
          howToUse: 'Press SOUND + 1 (Kick), enter WRITE, and light steps 1, 5, 9, 13; then SOUND + 2 (Snare) on 5 and 13.',
        },
        extraShortcut: { combo: 'BPM + 1–16', action: 'Sets master volume (1–16) on the PO-12.' },
      },
      'po-14': {
        tagline: 'Deep bass synthesizer · 15 bass engines + micro drum kit',
        rightTopButton: {
          summary: 'Triggers 16 automatic play styles (arpeggios, octaves, slides).',
          whatItDoes: 'Adds automatic arpeggios, octave jumps, and rhythmic phrases on top of your bassline.',
          howToUse: 'Hold STYLE + any button 1–16 while your pattern plays to vary the bassline on the fly.',
        },
        knobsInfo: {
          summary: 'Knob A = FILTER / TIMBRE · Knob B = MODULATION / DECAY of the bass engine.',
          whatItDoes: 'Controls filter openness and oscillator aggression/modulation (FM, Saw, Sub, Acid).',
          howToUse: 'In WRITE mode, turn Knob A on specific steps to create acid sweeps.',
        },
        matrixInfo: {
          summary: '15 synthesized bass sounds (1–15) + micro drum kit in slot 16.',
          whatItDoes: 'Play scale notes across the 16 keys or pick bass engines with SOUND + 1–15 (and the drum kit with SOUND + 16).',
          howToUse: 'Lay down a simple beat in slot 16 (micro drum) first, then build your bassline over it.',
        },
        extraShortcut: { combo: 'SOUND + 16', action: 'Accesses the built-in micro drum machine on the PO-14 Sub.' },
      },
      'po-16': {
        tagline: 'Melodic lead synthesizer · 15 lead synths + micro drum + arpeggiator',
        rightTopButton: {
          summary: 'Real-time arpeggiators, scales, and melodic play styles.',
          whatItDoes: 'Applies 16 melodic performance patterns and arpeggios over your sequenced notes.',
          howToUse: 'Combine STYLE + steps 1–16 live to generate instant melodic variations.',
        },
        knobsInfo: {
          summary: 'Knob A = TIMBRE / FILTER · Knob B = MOD / ENVELOPE of the lead synth.',
          whatItDoes: 'Shapes brightness, FM/PWM modulation, and decay for each of the 15 lead synths.',
          howToUse: 'Record sweeps while holding WRITE to bring your arpeggios to life.',
        },
        matrixInfo: {
          summary: '15 lead synth engines (FM, saw, square, formant, bell) + micro drum on 16.',
          whatItDoes: 'Lets you play melodies and chain patterns with different lead timbres.',
          howToUse: 'Use SOUND + 1–15 to audition timbres while the pattern keeps running.',
        },
        extraShortcut: { combo: 'STYLE + 1–16', action: 'Applies live arpeggio and chord styles (PO-16).' },
      },
      'po-20': {
        tagline: '8-bit Chiptune synthesizer · Chord sequencer + 16 arcade sounds',
        rightTopButton: {
          summary: 'Programs progressions of up to 128 chords that harmonize the whole sequence.',
          whatItDoes: 'The PO-20 features its own chord sequencer that automatically transposes chiptune arpeggios and drones.',
          howToUse: 'Hold CHORD and tap several buttons 1–16 in order (e.g. 1, 6, 4, 5) to build a full progression.',
        },
        knobsInfo: {
          summary: 'Knob A = PITCH / PARAMETER · Knob B = FILTER / DECAY (chiptune).',
          whatItDoes: 'Sculpts the 8-bit character of each sound (drones, leads, blips, arcade percussion).',
          howToUse: 'Raise the drone/chord level with CHORD + Knob B to fill out the harmonic bed.',
        },
        matrixInfo: {
          summary: '16 classic 8-bit sounds (noise, laser, chiptune lead, bass, arcade drums).',
          whatItDoes: 'Combines percussion, bass, and arpeggios that automatically follow your CHORD progression.',
          howToUse: 'Build a drum + arpeggio pattern, then switch chords with CHORD to turn it into a full track.',
        },
        extraShortcut: { combo: 'CHORD + 1–16 (chained)', action: 'Creates an automatic chord progression on the PO-20 Arcade.' },
      },
      'po-24': {
        tagline: 'Noise percussion & vintage hardware (floppy drives, keyboards, printers)',
        rightTopButton: {
          summary: 'Isolates sounds or activates live Solo mode.',
          whatItDoes: 'Lets you spotlight specific tracks during a live performance.',
          howToUse: 'Hold SOLO + tracks to drop into minimal percussive breaks.',
        },
        knobsInfo: {
          summary: 'Knob A = PITCH · Knob B = DECAY / DISTORTION (noise).',
          whatItDoes: 'Turns vintage hardware clicks into industrial percussion and glitches.',
          howToUse: 'Automate Knobs A and B with WRITE to craft glitchy rhythms.',
        },
        matrixInfo: {
          summary: '16 sampled and synthesized vintage office hardware sounds.',
          whatItDoes: 'Blends mechanical clicks, floppy drive motors, and synthetic sub-bass.',
          howToUse: 'Use FX (1–16) to warp simple clicks into IDM/industrial loops.',
        },
        extraShortcut: { combo: 'SOLO + 1–16', action: 'Solos individual sounds live on the PO-24 Office.' },
      },
      'po-28': {
        tagline: '8-bit live solo synthesizer · 15 synths + micro drum + GLIDE',
        rightTopButton: {
          summary: 'Adds portamento/glide and vibrato to live solos.',
          whatItDoes: 'Lets you slide smoothly between notes when playing melodies live over the sequence.',
          howToUse: 'Hold GLIDE while playing 1–16 for expressive NES/GameBoy-style leads.',
        },
        knobsInfo: {
          summary: 'Knob A = FILTER / TIMBRE · Knob B = MOD / ENVELOPE.',
          whatItDoes: 'Controls brightness and modulation across the 15 8-bit synth engines.',
          howToUse: 'Open Knob A mid-solo to cut right through the mix.',
        },
        matrixInfo: {
          summary: '15 8-bit lead engines + dedicated live-play track over the pattern.',
          whatItDoes: 'You can sequence a backing groove and solo live on top without overwriting the sequence.',
          howToUse: 'Sequence the bass/drums and use the live sound with GLIDE to improvise on top.',
        },
        extraShortcut: { combo: 'GLIDE + 1–16', action: 'Engages expressive real-time portamento (PO-28 Robot).' },
      },
      'po-32': {
        tagline: 'Microtonic drum synthesizer · Audio kit transfer',
        rightTopButton: {
          summary: 'Accents specific steps and receives Microtonic audio data transfers.',
          whatItDoes: 'In edit mode marks accented hits; together with WRITE + SOUND it receives brand-new kits designed in the Sonic Charge Microtonic plugin over the microphone.',
          howToUse: 'Add ACCENT to your pattern and sweep Knob B (MORPH) to transform the entire kit live.',
        },
        knobsInfo: {
          summary: 'Knob A = PITCH · Knob B = MORPH (morphs the sound between two patches).',
          whatItDoes: 'MORPH is the magic of the PO-32: every drum sound can smoothly transform into a completely different patch.',
          howToUse: 'Record MORPH sweeps while holding WRITE so a snare mutates into a metallic tom.',
        },
        matrixInfo: {
          summary: '16 Microtonic synthesis channels (4-voice polyphony).',
          whatItDoes: 'Pure studio-grade drum synthesis with unlimited swappable kits.',
          howToUse: 'Play with the 16 Punch-in FX (half-time, reverse, stutter, filter sweeps).',
        },
        extraShortcut: { combo: 'WRITE + SOUND (REC)', action: 'Puts the PO-32 Tonic into kit-receive mode from Microtonic.' },
      },
      'po-35': {
        tagline: 'Vocal synthesizer & sampler · 8 vocal engines + mic + micro drum',
        rightTopButton: {
          summary: 'Records your voice via the built-in mic into any of the 8 vocal slots.',
          whatItDoes: 'Turns any recorded phrase into a synthesized instrument with 8 vocal characters (Neutral, Autotune, Retro, Noise, Robot, Fifth, Vocoder, Synth).',
          howToUse: 'Hold RECORD + 1–8 and speak close to the mic; then change the vocal character with SOUND + FX.',
        },
        knobsInfo: {
          summary: 'Knob A = TONE / FORMANT · Knob B = SPEED / PITCH of the voice.',
          whatItDoes: 'Shifts the formant/character and pitch or playback speed of the recorded phrase.',
          howToUse: 'Turn Knobs A and B with WRITE to create robotic and vocoder vocal lines.',
        },
        matrixInfo: {
          summary: 'Slots 1–8 = synthesized vocal phrases · Slot 16 = Microtonic micro drum.',
          whatItDoes: 'Lets you sequence vocals, transpose them, and back them with a built-in Microtonic drum kit.',
          howToUse: 'Pair a groove in slot 16 with vocal chops in 1–8 and Punch-in FX.',
        },
        extraShortcut: { combo: 'RECORD + 1–8', action: 'Records a new vocal phrase using the PO-35 Speak microphone.' },
      },
    },
    controls: {
      'po-lcd': {
        label: 'ANIMATED LCD DISPLAY',
        section: 'Display & Control',
        summary: 'Shows tempo-synced animations, BPM, Sync mode, volume level, and active parameter.',
        whatItDoes:
          'Each Pocket Operator features unique LCD graphics that dance to the sequencer, while showing Sync mode (SY0–SY5), clock/alarm, and A/B knob values.',
        howToUse:
          'Check the top-right corner when pressing BPM to read the exact tempo or SY (Sync) mode when linking to a Volca Drum or TD-3.',
      },
      'po-sound': {
        label: 'SOUND',
        section: 'Display & Control',
        summary: 'Selects which sound / instrument (1–16) you are playing or editing.',
        whatItDoes:
          'Hold SOUND and press any key from 1 to 16 to switch the active sound. On the PO-33 it picks between Melodic banks (1–8) and Drum Kits (9–16).',
        howToUse:
          'Hold SOUND + a number 1–16, release SOUND, and play or sequence that sound.',
      },
      'po-pattern': {
        label: 'PATTERN',
        section: 'Display & Control',
        summary: 'Switches between the 16 patterns and chains songs (Pattern Chaining).',
        whatItDoes:
          'Hold PATTERN and press a key 1–16 to load that pattern. Pressing several numbers in a row while holding PATTERN chains a full song (up to 64–128 patterns).',
        howToUse:
          'For an A-A-B-C arrangement: hold PATTERN and press 1, 1, 2, 3. To copy a pattern: WRITE + PATTERN + destination.',
        proTip: 'Pattern chaining is the key trick for turning a 16-step loop into a full track in seconds.',
      },
      'po-bpm': {
        label: 'BPM / SYNC / VOL',
        section: 'Display & Control',
        summary: 'Sets tempo (80/120/140 or fine adjust), volume (BPM + 1–16), and Sync mode (FUNC/RECORD + BPM).',
        whatItDoes:
          'Tapping BPM cycles presets (HIP-HOP 80, DISCO 120, TECHNO 140) or fine-tunes with Knob B. Holding BPM + 1–16 adjusts the output volume.',
        howToUse:
          'To sync with a Volca Drum or TD-3 over mini-jack, cycle Sync mode (SY0–SY5) to SY1 (master) or SY2/SY4 (slave).',
      },
      'po-knobs': {
        label: 'KNOBS A & B',
        section: 'Knobs A & B',
        summary: 'Two knobs for real-time sound sculpting and Parameter Locks.',
        whatItDoes:
          'Adjust the core parameters of the active sound (Pitch, Filter, Decay, Morph, or Trim depending on the model). While holding WRITE they record step-by-step automation.',
        howToUse:
          'Hold WRITE while the pattern plays and turn A and B to record living movements into the sequence.',
      },
      'po-right-top': {
        label: 'RECORD / CHORD / ACCENT / STYLE',
        section: 'Live & FX',
        summary: 'Signature button unique to each Pocket Operator model.',
        whatItDoes:
          'Changes role depending on the model selected above (RECORD on PO-33/PO-35, CHORD on PO-20, ACCENT on PO-32, STYLE on PO-14/PO-16, GLIDE on PO-28, SOLO on PO-24, FUNCT on PO-12).',
        howToUse: 'Pick your model above to view the exact guide for this button.',
      },
      'po-fx': {
        label: 'FX (16 Punch-in FX)',
        section: 'Live & FX',
        summary: 'Triggers 16 live effects (stutter, reverse, filter, tape stop, retrigger).',
        whatItDoes:
          'Hold FX and press any key 1–16 during playback to apply instant effects. Key 16 typically clears the active effect.',
        howToUse:
          'If you also hold WRITE while triggering FX, the effects are recorded directly into the pattern.',
      },
      'po-play': {
        label: 'PLAY',
        section: '1–16 Sequencer',
        summary: 'Starts and stops playback of the pattern or pattern chain.',
        whatItDoes: 'Starts/stops the internal clock (or arms playback waiting for clock when in slave Sync mode).',
        howToUse: 'Press PLAY to start and press again to stop.',
      },
      'po-write': {
        label: 'WRITE',
        section: '1–16 Sequencer',
        summary: 'Toggles step editing (Step Rec) and automation recording.',
        whatItDoes:
          'A single tap toggles Step Recording (write icon on LCD) to activate steps 1–16. Holding WRITE during PLAY records live hits and Knob A/B movements.',
        howToUse: 'Tap WRITE to program step by step, or hold it during playback to record P-Locks with Knobs A and B.',
      },
      'po-matrix': {
        label: 'MATRIX 1–16 (Steps · Notes · FX)',
        section: '1–16 Sequencer',
        summary: '16 tactile buttons: 16-step sequencer, keyboard/pads, sound selector, and Punch-in FX.',
        whatItDoes:
          'Serve 4 roles depending on what you hold: alone they play the current sound; in WRITE they toggle steps; with SOUND/PATTERN they pick sounds/patterns; with FX they fire the 16 effects.',
        howToUse: 'Enable your steps in WRITE mode, then exit WRITE and jam live with FX + 1–16.',
      },
    },
    shortcuts: [
      { combo: 'BPM + 1–16', action: 'Adjusts the Pocket Operator master volume (level 1 to 16).' },
      { combo: 'PATTERN + sequence of 1–16', action: 'Chains multiple patterns in order to build a song.' },
      { combo: 'WRITE + PATTERN + destination', action: 'Copies the current pattern into another slot (1–16).' },
      { combo: 'Hold WRITE + turn Knobs A/B', action: 'Records real-time parameter automation (Parameter Locks).' },
      { combo: 'FX + 16', action: 'Clears / bypasses the active Punch-in FX.' },
    ],
    recipes: [
      {
        title: 'Sync a Pocket Operator with the Volca Drum or TD-3',
        goal: 'Link your Pocket Operator to the rest of your rig using a 3.5 mm stereo mini-jack cable.',
        steps: [
          'Connect Volca Drum SYNC OUT to the Pocket Operator left input (IN) with a 3.5 mm TRS cable.',
          'On the Pocket Operator, cycle Sync mode (button combo with BPM) until SY2 appears on the LCD.',
          'Press PLAY on the Pocket Operator (it will wait armed), then press PLAY on the Volca Drum: both launch tightly synced.',
        ],
      },
      {
        title: 'Live transition with Punch-in FX + Pattern Chain',
        goal: 'Turn a basic 16-step loop into a drop with a variation.',
        steps: [
          'Copy pattern 1 to pattern 2 (WRITE + PATTERN + 2) and remove the kick from pattern 2.',
          'Chain 1 → 1 → 2 → 1 by holding PATTERN and pressing 1, 1, 2, 1.',
          'When pattern 2 kicks in, hold FX and combine filter/stutter keys 1–15; release right on beat 1 of the drop.',
        ],
      },
    ],
  },
};

export function localizeHardwareSynth(synth: HardwareSynth, locale: Locale): HardwareSynth {
  if (locale === 'es') {
    return synth;
  }

  const en = HARDWARE_SYNTHS_EN[synth.id];
  if (!en) {
    return synth;
  }

  const controls: HardwareControl[] = synth.controls.map((ctrl) => {
    const tr = en.controls[ctrl.id];
    if (!tr) return ctrl;
    return {
      ...ctrl,
      label: tr.label,
      section: tr.section,
      summary: tr.summary,
      whatItDoes: tr.whatItDoes,
      howToUse: tr.howToUse,
      ...(tr.proTip !== undefined ? { proTip: tr.proTip } : {}),
    };
  });

  const variants: HardwareVariant[] | undefined = synth.variants?.map((variant) => {
    const tr = en.variants?.[variant.id];
    if (!tr) return variant;
    return {
      ...variant,
      tagline: tr.tagline,
      rightTopButton: {
        ...variant.rightTopButton,
        ...tr.rightTopButton,
      },
      knobsInfo: {
        ...tr.knobsInfo,
      },
      matrixInfo: {
        ...tr.matrixInfo,
      },
      extraShortcut: {
        ...tr.extraShortcut,
      },
    };
  });

  return {
    ...synth,
    aka: en.aka,
    type: en.type,
    summary: en.summary,
    signalFlow: en.signalFlow,
    sections: en.sections,
    controls,
    shortcuts: en.shortcuts,
    recipes: en.recipes,
    ...(variants !== undefined ? { variants } : {}),
  };
}
