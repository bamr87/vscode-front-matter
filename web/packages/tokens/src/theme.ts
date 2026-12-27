// The Mantine theme over the zer0 tokens. Mantine's own variables point at the
// --zer0-* custom properties (tokens.css), so the theme holds no colour value:
// a host that redefines a token restyles every component, and light and dark
// come from the tokens' light-dark() pairs rather than from two palettes here.
import { createTheme, type CSSVariablesResolver } from '@mantine/core';

// A window's ✕ is an icon: without a name a screen reader says only "button".
const CLOSE = { defaultProps: { closeButtonProps: { 'aria-label': 'Close' } } };

const STEPS = {
  first: 'First page',
  previous: 'Previous page',
  next: 'Next page',
  last: 'Last page',
};

export const theme = createTheme({
  primaryColor: 'blue',
  fontFamily: 'var(--zer0-sans)',
  fontFamilyMonospace: 'var(--zer0-mono)',
  headings: { fontFamily: 'var(--zer0-sans)', fontWeight: '650' },
  radius: { sm: 'var(--zer0-radius-sm)', md: 'var(--zer0-radius)' },
  defaultRadius: 'md',
  cursorType: 'pointer',
  components: {
    Paper: { defaultProps: { withBorder: true } },
    Drawer: CLOSE,
    Modal: CLOSE,
    Pagination: {
      defaultProps: {
        getControlProps: (step: keyof typeof STEPS) => ({ 'aria-label': STEPS[step] }),
      },
    },
    Badge: { defaultProps: { radius: 'sm', tt: 'none', fw: 500 } },
  },
});

/** Mantine's colour roles, each read from a token; the same in both schemes. */
export const roles: Record<string, string> = {
  '--mantine-color-body': 'var(--zer0-bg)',
  '--mantine-color-text': 'var(--zer0-text)',
  '--mantine-color-dimmed': 'var(--zer0-text-dim)',
  '--mantine-color-placeholder': 'var(--zer0-text-faint)',
  '--mantine-color-default': 'var(--zer0-bg-raised)',
  '--mantine-color-default-hover': 'var(--zer0-bg-inset)',
  '--mantine-color-default-color': 'var(--zer0-text)',
  '--mantine-color-default-border': 'var(--zer0-border)',
  '--mantine-color-anchor': 'var(--zer0-accent)',
  '--mantine-color-error': 'var(--zer0-err)',
  '--mantine-primary-color-filled': 'var(--zer0-accent-strong)',
  // White on Mantine's own filled red is 3.3:1; two shades darker it passes.
  '--mantine-color-red-filled': 'var(--mantine-color-red-8)',
  '--mantine-color-red-filled-hover': 'var(--mantine-color-red-9)',
};

export const resolver: CSSVariablesResolver = () => ({ variables: {}, light: roles, dark: roles });
