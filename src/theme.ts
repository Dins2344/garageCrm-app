/**
 * The mobile app's design tokens.
 *
 * Before this file existed the app had 908 hardcoded hex literals across 32
 * StyleSheet blocks — consistent values, but no system, so every visual change
 * meant editing 21 screens by hand and dark mode was out of reach.
 *
 * It was built in two steps, deliberately. First the literals were extracted
 * unchanged — a pure refactor, proved value-for-value against a snapshot, so a
 * visual difference at that point would have been a bug rather than a choice.
 * Only then were the values changed, here, in one file. That ordering is what
 * made a 21-screen restyle a single diff you can read.
 *
 * Two layers, on purpose:
 *
 *   palette — raw values with no meaning attached. Named after the Tailwind
 *             ramp they came from. Only values something uses are kept.
 *
 *   colors  — what a thing is *for*. Screens should use these. Reach into
 *             `palette` only for a genuine one-off with no semantic role, and
 *             expect to be asked why.
 *
 * Changing the look means editing `colors`, `tones`, `radius` and `fonts` here.
 * That is the whole point of the file.
 *
 * The look is the web client's **Service Counter** system (`frontend/DESIGN.md`):
 * square, flat, ruled with one-pixel lines, orange kept for commitment. There are
 * no shadows and no elevation; depth is a change of ground or a hairline.
 *
 * Kept in step with the web app's palette by hand — see
 * `.claude/rules/00-shared-contract.md` (Shared Color System). The brand blue
 * and the status colours must match across both clients.
 */

// ─── Raw values ────────────────────────────────────────────────────────────

export const palette = {
  white: '#fff',

  /**
   * The bone ramp, shared with the web client's Service Counter system.
   * Warmer than a grey ramp on purpose: the use scene is a phone held at
   * arm's length in a workshop, often in daylight, and a cool near-white
   * reads as a washed-out screen there where a warm one reads as paper.
   *
   * bone200 is a *divider*; bone400 is a *control edge*. They are not
   * interchangeable — bone200 sits at roughly 1.2:1 on bone50, which is a
   * border nobody can see, and WCAG asks 3:1 for anything operable.
   */
  bone50: '#faf8f4',
  bone100: '#f2eee6',
  bone200: '#e4ded1',
  bone400: '#8a8375',

  /** Ink — the standing dark ground, shared with web. */
  ink900: '#0b0f1a',
  ink800: '#141a28',

  // Neutral ramp (Tailwind gray)
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  gray800: '#1f2937',
  gray900: '#111827',

  // Brand — not from Tailwind; shared with web as primary-600.
  brandDeep: '#2540ed',
  brandTint: '#eff2ff',
  brandTintAlt: '#eef2ff',

  // Status — success
  emerald500: '#10b981',
  teal700: '#0f766e',

  // Status — danger
  red400: '#f87171',
  red700: '#b91c1c',
  red100: '#fee2e2',
  red200: '#fecaca',

  // Status — warning
  amber500: '#f59e0b',
  amber700: '#b45309',
  amber100: '#fef3c7',
  amber200: '#fde68a',

  // Status — info
  blue400: '#60a5fa',
  blue100: '#dbeafe',
  blue200: '#bfdbfe',

  // Signal orange, web's `accent`
  orange500: '#f97316',
} as const;

// ─── Semantic roles ────────────────────────────────────────────────────────

export const colors = {
  // Grounds
  /** The page field behind everything. */
  background: palette.bone100,
  /** A card, sheet or raised panel sitting on the background. */
  surface: palette.bone50,
  /** A recessed row, chip or input well. */
  surfaceMuted: palette.bone100,
  /** A slightly deeper recess — selected rows, progress tracks. */
  surfaceSunken: palette.bone200,

  // Text
  textPrimary: palette.gray900,
  textStrong: palette.gray800,
  textSecondary: palette.gray700,
  textMuted: palette.gray600,
  /** Placeholders and captions. The lightest grey that still clears 4.5:1 on `surface`. */
  textFaint: palette.gray500,
  textOnPrimary: palette.white,

  // Lines
  /** Decorative hairline between rows. Contrast is not load-bearing here. */
  border: palette.bone200,
  /** The edge of something operable — input, outlined button, picker.
   *  Must clear 3:1 against its ground; bone200 does not. */
  borderStrong: palette.bone400,
  divider: palette.bone200,

  // Brand
  /** In-app actions and links: the web client's button blue. */
  primary: palette.brandDeep,
  /** Wash behind a selected/active item. */
  primarySoft: palette.brandTint,
  primarySoftAlt: palette.brandTintAlt,
  onPrimary: palette.white,

  // Status. The solid values are dark enough to be read as text on their own
  // `Soft` ground, which web's 500-weights are not.
  success: '#047857',
  successSoft: '#d1fae5',
  warning: palette.amber700,
  warningSoft: palette.amber100,
  danger: '#dc2626',
  dangerSoft: palette.red100,
  /** One step darker than web's, which reads at 4.2:1 on its own `infoSoft`. */
  info: '#1d4ed8',
  infoSoft: palette.blue100,

  /** Signal orange — the single action that completes a flow, and the active
   *  tab. Rationed: at most one action per screen, or it stops meaning "this
   *  is the one". */
  accent: palette.orange500,
  onAccent: palette.ink900,

  // Ink — the standing dark band: tab bar, identity panels, toasts.
  ink: palette.ink900,
  inkRaised: palette.ink800,
  onInk: palette.white,
  /** Secondary text on ink is white at an alpha, never grey. */
  onInkMuted: 'rgba(255,255,255,0.7)',
  inkRule: 'rgba(255,255,255,0.15)',
  inkPanel: 'rgba(255,255,255,0.08)',

  /** The dim behind a modal or bottom sheet. */
  scrim: 'rgba(11,15,26,0.7)',
} as const;

/**
 * Text, ground and edge for a status label. `components/Badge.tsx` maps each
 * status value to one of these; both clients must agree on which.
 */
export const tones = {
  info: { fg: colors.info, bg: colors.infoSoft, edge: palette.blue200 },
  success: { fg: colors.success, bg: colors.successSoft, edge: '#a7f3d0' },
  warning: { fg: colors.warning, bg: colors.warningSoft, edge: palette.amber200 },
  danger: { fg: palette.red700, bg: colors.dangerSoft, edge: palette.red200 },
  purple: { fg: '#6d28d9', bg: '#ede9fe', edge: '#ddd6fe' },
  teal: { fg: palette.teal700, bg: '#ccfbf1', edge: '#99f6e4' },
  neutral: { fg: colors.textSecondary, bg: colors.surfaceMuted, edge: colors.border },
} as const;

export type Tone = keyof typeof tones;

// ─── Shape ─────────────────────────────────────────────────────────────────

/**
 * Zero, everywhere, as on web. The scale stays so the look can be changed in
 * one place. `full` is for things that are circles by function: avatars, status
 * dots, step markers, spinners.
 */
export const radius = {
  none: 0,
  xs: 0,
  sm: 0,
  md: 0,
  lg: 0,
  xl: 0,
  xxl: 0,
  pill: 0,
  full: 999,
} as const;

// ─── Type ──────────────────────────────────────────────────────────────────

/**
 * `body` is everything a person reads; `display` is headings and figures.
 * Both are compiled into the binary by the `expo-font` plugin in `app.json`, so
 * there is no loading state, and a font change needs a new native build.
 * Outfit has no rupee sign and Archivo does, so money belongs in `display`.
 */
export const fonts = {
  body: 'Outfit',
  display: 'Archivo',
} as const;

export const type = {
  micro: 10,
  caption: 11,
  small: 12,
  label: 13,
  body: 14,
  bodyLarge: 15,
  subtitle: 16,
  title: 18,
  heading: 20,
  display: 24,
} as const;

// ─── Spacing ───────────────────────────────────────────────────────────────

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export default { palette, colors, tones, radius, fonts, type, spacing };
