import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

// Extend the maintained package; this is not an ejected source fork.
export const academicTheme = defineTheme({
  name: 'academic',
  extends: neutralTheme,
  localTokens: {
    '--embedgym-content-width': '75rem',
    '--embedgym-signal': '#b85b22',
    '--embedgym-verified': '#0f8a5f',
    '--embedgym-code-height': '28rem',
    '--embedgym-part-height': '4.5rem',
    '--embedgym-part-width': '8rem',
    '--embedgym-board-height': '10rem',
    // Chart semantics (validated with the dataviz palette checker):
    // feedback levels are one ordinal blue ramp; baselines and failure
    // classes use a slate ramp; pass/verified stays green, stimuli warm.
    '--embedgym-l1': '#86b6ef',
    '--embedgym-l2': '#3f86e0',
    '--embedgym-l3': '#1f56c0',
    '--embedgym-seq-0': '#e3eefc',
    '--embedgym-seq-1': '#b7d3f6',
    '--embedgym-blue-1': '#86b6ef',
    '--embedgym-blue-2': '#5598e7',
    '--embedgym-blue-3': '#2a78d6',
    '--embedgym-blue-4': '#1c5cab',
    '--embedgym-blue-5': '#0d366b',
    '--embedgym-slate-1': '#a7b0be',
    '--embedgym-slate-2': '#8590a2',
    '--embedgym-slate-3': '#646f83',
    '--embedgym-slate-4': '#454f62',
    '--embedgym-fail': '#a7b0be',
    '--embedgym-grid': '#eceff4',
    '--embedgym-track': '#f1f3f7',
    '--embedgym-highlight': '#f3f7fe',
    '--embedgym-card-border': '#e5e8ee',
    '--embedgym-hero-shadow': '0 1px 2px rgba(16, 24, 40, 0.05), 0 24px 48px -24px rgba(31, 86, 192, 0.25)',
    '--embedgym-tile-ring': 'rgba(16, 24, 40, 0.06)',
    '--embedgym-card-shadow': '0 1px 2px rgba(16, 24, 40, 0.04), 0 8px 24px -12px rgba(16, 24, 40, 0.08)',
  },
  tokens: {
    '--color-accent': '#245ec7',
    '--color-text-accent': '#245ec7',
    '--color-accent-muted': '#eaf1ff',
    '--color-background-body': 'white',
    '--color-background-surface': 'white',
    '--color-background-card': 'white',
    '--color-background-popover': 'white',
  },
  typography: {
    body: {family: 'Geist', fallbacks: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'},
    heading: {family: 'Geist', fallbacks: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'},
    code: {family: 'Geist Mono', fallbacks: 'ui-monospace, "SF Mono", Monaco, Consolas, monospace'},
  },
  components: {
    heading: {'type:display-1': {letterSpacing: '-0.045em'}, 'type:display-2': {letterSpacing: '-0.03em'}, 'type:display-3': {letterSpacing: '-0.025em'}},
  },
});
