/**
 * Mind-Muscle Sync design tokens.
 * One source of truth for color, type, spacing and shape.
 * Do NOT use Duolingo-like greens. Brain = teal, Muscle = coral, gold = rewards/bonuses.
 * Bamboo (Phase 5a) is the one green: a soft bamboo green the user picked, with navy text on it.
 * Gems (Phase 5b) are violet, with white text.
 */

export const colors = {
  // Brand
  primary: '#4F46E5', // indigo — main actions
  primaryDark: '#3730A3', // button "base" / pressed edge
  primarySoft: '#E0E7FF',

  muscle: '#FF6B57', // coral — Muscle Mode
  muscleDark: '#D9483A',
  muscleSoft: '#FFE4DF',

  brain: '#14B8A6', // teal — Brain Mode
  brainDark: '#0F8F82',
  brainSoft: '#CCFBF1',

  spark: '#F5B700', // gold — rewards / bonuses
  sparkDark: '#C99400',
  sparkSoft: '#FFF4CC',

  bamboo: '#6BBF59', // bamboo green — Bamboo currency (navy text on it, not white)
  bambooDark: '#3F8A33', // edge, and text/icons on bambooSoft
  bambooSoft: '#E6F4E1',

  gem: '#8B5CF6', // violet — Gems, the premium currency (Phase 5b)
  gemDark: '#6D3FD9',
  gemSoft: '#EDE4FF',

  // Surfaces
  background: '#FAF7F2', // warm cream
  surface: '#FFFFFF',
  surfaceMuted: '#F2EEE7',
  border: '#E7E1D7',
  borderDark: '#D6CEC1',

  // Text (never pure black)
  text: '#1F2340', // deep navy-ink
  textDark: '#0E1029', // edge under navy-ink fills
  textMuted: '#6B6F86',
  textOnColor: '#FFFFFF',

  // Feedback
  success: '#22A06B',
  danger: '#E5484D',
  dangerDark: '#B8333A',
  successSoft: '#DCFCE7',
  dangerSoft: '#FEE2E2',
  warn: '#F59E0B', // amber — "almost out of time"
  warnSoft: '#FEF3C7',

  /** Dimmed backdrop behind bottom sheets. */
  scrim: 'rgba(31, 35, 64, 0.45)',

  // Charts (Stats): grey for "before" / "last week", next to the colored "now"
  chartMuted: '#938FA6',
  /** Bamboo calendar, light to dark: none, 1–14, 15–29, 30–59, 60+. */
  heat: ['#F2EEE7', '#CDE9C4', '#9DD48F', '#6BBF59', '#3F8A33'],

  // Code card (Coding questions)
  codeBg: '#1F2340',
  codeText: '#E0E7FF',
} as const;

export const fonts = {
  regular: 'Nunito_500Medium',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
  /** Code blocks in Coding questions (Android's built-in monospace). */
  mono: 'monospace',
} as const;

export const type = {
  /** The one big number on a screen (Stats, share picture). */
  hero: { fontFamily: fonts.black, fontSize: 48, lineHeight: 56, letterSpacing: -1 },
  display: { fontFamily: fonts.black, fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  title: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32 },
  heading: { fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 28 },
  bodyLg: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 26 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fonts.extrabold, fontSize: 14, lineHeight: 18, letterSpacing: 0.8 },
  caption: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16 },
  /** Chip / badge micro-label (use uppercase). */
  micro: { fontFamily: fonts.black, fontSize: 11, lineHeight: 14, letterSpacing: 0.9 },
} as const;

export type TypeVariant = keyof typeof type;

/** 4px baseline grid. */
export const space = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Extra-rounded "squircle" shapes. */
export const radius = {
  sm: 12,
  md: 20,
  lg: 28,
  xl: 40,
  full: 9999,
} as const;

/** Tactile depth: solid bottom edge instead of blurry shadows. */
export const depth = {
  raised: 5, // bottom edge height at rest
  pressed: 1, // bottom edge height when pressed
  minTap: 52, // minimum touch target height
} as const;

/** The tone sets used by buttons, chips and cards. */
export const tones = {
  primary: { bg: colors.primary, edge: colors.primaryDark, fg: colors.textOnColor },
  brain: { bg: colors.brain, edge: colors.brainDark, fg: colors.textOnColor },
  muscle: { bg: colors.muscle, edge: colors.muscleDark, fg: colors.textOnColor },
  spark: { bg: colors.spark, edge: colors.sparkDark, fg: colors.text },
  bamboo: { bg: colors.bamboo, edge: colors.bambooDark, fg: colors.text },
  gem: { bg: colors.gem, edge: colors.gemDark, fg: colors.textOnColor },
  danger: { bg: colors.danger, edge: colors.dangerDark, fg: colors.textOnColor },
  neutral: { bg: colors.surface, edge: colors.border, fg: colors.primary },
  // White button with red text, for destructive actions that open a confirmation.
  dangerOutline: { bg: colors.surface, edge: colors.dangerSoft, fg: colors.danger },
} as const;

export type Tone = keyof typeof tones;

/**
 * What a limit covers, so "Reels only" and "Whole app" never look alike anywhere:
 * Reels/Shorts = coral + film, whole app = indigo + phone.
 */
export const modeTones = {
  short: { color: colors.muscle, dark: colors.muscleDark, soft: colors.muscleSoft },
  app: { color: colors.primary, dark: colors.primaryDark, soft: colors.primarySoft },
} as const;

export type LimitKind = keyof typeof modeTones;

/** The red panda's own colors (Phase 6c, drawn in code; look approved 2026-12-17). */
export const pandaColors = {
  fur: '#E0773A',
  furDark: '#C65F2A',
  cream: '#FFF1E0',
  brown: '#6B3622',
  line: '#4A2214', // outlines
  eye: '#2E1A12',
  iris: '#7A4528',
  mouth: '#8E3324',
  tongue: '#F08A7E',
  white: '#FFFFFF',
  shadow: '#1F2340',
  // Costumes (Phase 6c), from the app's own colors
  robe: '#FFF8EC',
  indigo: colors.primary,
  indigoDark: colors.primaryDark,
  teal: colors.brain,
  tealDark: colors.brainDark,
  coral: colors.muscle,
  coralDark: colors.muscleDark,
  gold: colors.spark,
  goldDark: colors.sparkDark,
  leaf: colors.bamboo,
  leafDark: colors.bambooDark,
  // Outfits (Phase 6c step 4)
  violet: colors.gem,
  violetDark: colors.gemDark,
  frame: '#7A4A2A', // round glasses
  shade: '#2E1A12', // tinted lenses (see-through, so blinks still show)
} as const;
