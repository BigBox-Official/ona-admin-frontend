import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

// PrimeNG's Aura, re-coloured from Ona's tokens: primary from clay, surfaces from the warm neutrals.
// Form fields, content and text point at the CSS variables in styles/_tokens.scss, so light, dark and "system"
// all follow the same tokens as the rest of the portal (dark is the `ona-dark` class on <html>, see ThemeService).

const clay = {
  50: '#FBF1EA', 100: '#F6E6DC', 200: '#EBCDBA', 300: '#E0A98A', 400: '#E2805A', 500: '#B4532A',
  600: '#9A4421', 700: '#7E361A', 800: '#632B16', 900: '#4C2312', 950: '#2E150A',
};

const lightSurface = {
  0: '#FFFFFF', 50: '#FBF7F0', 100: '#F7F1E6', 200: '#EFE7D9', 300: '#E3D7C3', 400: '#CDBDA3',
  500: '#998872', 600: '#6E6358', 700: '#4E4438', 800: '#3A3229', 900: '#2B241E', 950: '#1F1B16',
};

const darkSurface = {
  0: '#F3ECE2', 50: '#E3D7C3', 100: '#CDBDA3', 200: '#B8AB9B', 300: '#9C907F', 400: '#7A6C5C',
  500: '#5E5446', 600: '#4E4438', 700: '#3A3229', 800: '#2B241E', 900: '#221D18', 950: '#17130F',
};

const fromTokens = {
  formField: {
    background: 'var(--field)', disabledBackground: 'var(--sunken)', filledBackground: 'var(--field)',
    filledHoverBackground: 'var(--field)', filledFocusBackground: 'var(--field)',
    borderColor: 'var(--field-border)', hoverBorderColor: 'var(--text)', focusBorderColor: 'var(--accent)',
    color: 'var(--text)', disabledColor: 'var(--muted)', placeholderColor: 'var(--muted)',
    floatLabelColor: 'var(--muted)', iconColor: 'var(--muted)',
  },
  text: { color: 'var(--text)', hoverColor: 'var(--text)', mutedColor: 'var(--muted)', hoverMutedColor: 'var(--text)' },
  content: { background: 'var(--surface)', hoverBackground: 'var(--row-hover)', borderColor: 'var(--line)', color: 'var(--text)', hoverColor: 'var(--text)' },
  overlay: {
    select: { background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--text)' },
    popover: { background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--text)' },
    modal: { background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--text)' },
  },
  mask: { background: 'var(--scrim)', color: 'var(--text)' },
};

export const OnaPreset = definePreset(Aura, {
  semantic: {
    primary: clay,
    colorScheme: {
      light: {
        surface: lightSurface,
        primary: { color: '{primary.500}', contrastColor: '#FFFFFF', hoverColor: '{primary.600}', activeColor: '{primary.700}' },
        highlight: { background: '{primary.50}', focusBackground: '{primary.100}', color: '{primary.700}', focusColor: '{primary.800}' },
        ...fromTokens,
      },
      dark: {
        surface: darkSurface,
        primary: { color: '{primary.400}', contrastColor: '#17130F', hoverColor: '{primary.300}', activeColor: '{primary.200}' },
        highlight: { background: '#3E271B', focusBackground: '#2E1E16', color: '#F2A986', focusColor: '#F2A986' },
        ...fromTokens,
      },
    },
  },
});
