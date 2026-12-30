<!-- Detailed reference for this repository, split by topic and read on demand.
     The always-on rules live in CLAUDE.md at the repo root. -->

## Styling Rules

### StyleSheet at Bottom of File

All styles MUST use `StyleSheet.create()` defined at the bottom of the component file.

```javascript
// Correct — styles at bottom
export default function DashboardScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Dashboard</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: type.display,
    fontWeight: '800',
    color: colors.textPrimary,
  },
});

// Wrong — inline styles, and hex literals
<View style={{ flex: 1, padding: 16, backgroundColor: '#f9fafb' }}>
```

### Colours come from `src/theme.ts` — never a hex literal

```javascript
import { colors, fonts, spacing, type } from '../theme';

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  title: { fontFamily: fonts.display, fontSize: type.title, fontWeight: '700', color: colors.textPrimary },
});
```

There are **zero** hex literals left outside `theme.ts`; keep it that way. Use
`colors.*` (what a thing is *for*) and reach into `palette.*` only for a
genuine one-off.

Two pairs that are easy to get wrong:

- **`colors.border` is a divider. `colors.borderStrong` is a control edge.**
  An input or outlined button bordered with `border` sits at about 1.2:1
  against its ground — invisible. Anything operable uses `borderStrong`.
- **`colors.primary` (blue) is the in-app primary action. `colors.accent`
  (orange) is the one action that completes a flow.** At most one `accent` per
  screen or it stops meaning anything.

### Square, flat, ruled

- **No corner radius.** Every `radius` token is 0 except `radius.full`, which is
  only for things that are circles by function: avatars, status dots, step
  markers.
- **No shadows and no `elevation`.** Depth is a one-pixel `colors.border` rule or
  a change of ground (`background`, `surface`, `surfaceMuted`, `ink`).
- **Status colours come from `tones`**, through `Badge` or `Notice`. Never pair a
  foreground and a soft ground by hand; the pairs in `tones` clear 4.5:1.
- **Icons sit straight on the ground**, in `colors.primary`. No tinted tile
  behind them.

Do not restate a card, button, badge or search box in a screen's StyleSheet. The
shared component list is in `CLAUDE.md`, under "Use the components that exist".

### Spacing Standards

| Usage              | Value   |
| ------------------ | ------- |
| Screen padding     | `spacing.lg` (16) |
| Card padding       | `spacing.lg` (16) |
| Gap between cards  | `spacing.lg` (16) |
| Gap between list rows | 10 |
| Element spacing    | `spacing.sm`–`md` |
| Input and button height | 48 (`Button size="sm"` is 36 with a larger hit area) |

### Typography Standards

| Element            | Font    | Size              | Weight   | Colour                 |
| ------------------ | ------- | ----------------- | -------- | ---------------------- |
| Screen or card title | display | `type.title`    | `700`    | `colors.textPrimary`   |
| Large heading      | display | `type.display`    | `800`    | `colors.textPrimary`   |
| Figures and money  | display | `type.subtitle`+  | `700`-`800` | `colors.textPrimary` |
| Body text          | body    | `type.bodyLarge`  | `400`    | `colors.textSecondary` |
| Field label        | body    | `type.body`       | `600`    | `colors.textSecondary` |
| Caption            | body    | `type.label`      | `400`    | `colors.textMuted`     |
| Placeholder        | body    | `type.bodyLarge`  | `400`    | `colors.textFaint`, on `surface` only |

---

