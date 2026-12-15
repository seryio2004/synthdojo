/**
 * Sistema visual RAW / HONEST — Brutalist Type Poster (designmd.app)
 * - Light (por defecto): --bone #F4F1EA, --ink #111111, --acid #D8FF3E
 * - Dark: invertido brutalista --ink #111111, --bone #F4F1EA, --acid #D8FF3E
 * Los sintetizadores usan chasis físicos skeuomórficos independientes (estilo Stripe Analog Machine).
 */

export type ThemeName = 'light' | 'dark';

export type Palette = {
  bone: string;
  ink: string;
  acid: string;
  bg: string;
  surface: string;
  raised: string;
  sunken: string;
  line: string;
  muted: string;
  accent: string;
  onAccent: string;
  success: string;
  warning: string;
  error: string;
};

export const palettes: Record<ThemeName, Palette> = {
  light: {
    bone: '#F4F1EA',
    ink: '#111111',
    acid: '#D8FF3E',
    bg: '#F4F1EA',
    surface: '#FBF9F4',
    raised: '#FFFFFF',
    sunken: '#EAE5DA',
    line: '#111111',
    muted: '#4A4843',
    accent: '#D8FF3E',
    onAccent: '#111111',
    success: '#166534',
    warning: '#B45309',
    error: '#B91C1C',
  },
  dark: {
    bone: '#F4F1EA',
    ink: '#111111',
    acid: '#D8FF3E',
    bg: '#111111',
    surface: '#181817',
    raised: '#222220',
    sunken: '#0A0A09',
    line: '#F4F1EA',
    muted: '#A6A29A',
    accent: '#D8FF3E',
    onAccent: '#111111',
    success: '#86EFAC',
    warning: '#FCD34D',
    error: '#FCA5A5',
  },
};
