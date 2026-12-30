# GaragePulse Mobile — Working Agreement

`garageCrm-app` — the Android/iOS client for a multi-tenant garage/workshop
CRM. React Native 0.81 · Expo 54 · TypeScript · React Navigation 7 · Axios ·
AsyncStorage · Jest + React Native Testing Library. Ships to the Play Store via
EAS as `com.dctechs.garagepulse`.

**This is a standalone repository.** The API (`garageCrm-be`) and the web
client (`garageCrm-fe`) live in separate repos and deploy on their own
schedule. Anything shared with them is duplicated by hand — see *Mirrored
files* below.

**Published builds cannot be force-upgraded.** Someone is running last
release's binary against today's API, so backend changes must stay additive
and this app must tolerate fields it does not know about.

---

## Non-negotiables

1. **Run ESLint before pushing.** This repo's `tsconfig` does not set
   `noUnusedLocals`, so `tsc` passes on unused imports while ESLint errors on
   them — and CI runs `npm run lint`. Typecheck plus tests is not sufficient.
2. **Storage keys always come from `utils/constants.ts`**, never inlined.
3. **Never hardcode currency, locale, tax labels or date formats** — they come
   from `useGarage().locale` via `utils/format.ts`.
4. **Never use emoji.** Use `@expo/vector-icons` Ionicons.
5. **Never define a component inside another component's render body** — React
   treats it as a new type every render, so it loses state and input focus on
   every keystroke. Module scope, always.
6. **Install dependencies under Node 20 / npm 10** — a lock file from a newer
   npm fails CI's `npm ci`.
7. **Every action that awaits the API shows something while it waits.** A
   button carries its own `loading` (`PrimaryBtn`, `SheetActions`,
   `isSubmitting`). An action launched from an `Alert` confirm has no button,
   so it runs inside `useGlobalLoader().withLoader(fn, 'Deleting...')` — the
   app-wide overlay in `context/GlobalLoaderContext.tsx`, the same shape as
   the web app's. Seven confirm-launched actions (generate/cancel invoice,
   approve estimation, delete customer/vehicle/staff, toggle staff) sat inert
   between tap and toast before this, and a second tap fired the request
   twice. Branch switching uses the same overlay.
8. **Settings is a directory, not a destination.** A feature gets its own
   screen and a *tile* on Settings that navigates to it (`EditProfile`,
   `ChangePassword`, `Staff`, `ContactVerification`). Never build a complete
   feature — its form, its sheet, its state — inside `SettingsScreen.tsx`.
   See *Settings is a directory* below.

## Everything visual comes from `src/theme.ts`

There are **zero hex literals outside that file**. Colour, spacing, type scale
and fonts are all tokens:

```javascript
import { colors, fonts, spacing, tones, type } from '../theme';
```

The app runs the web client's **Service Counter** system (`DESIGN.md` in
`garageCrm-fe`): square corners, no shadows, one-pixel rules, warm bone grounds
and ink for dark bands. Mobile used to keep a small radius and Android
elevation; that exception ended with the 2026 redesign. Do not bring it back on
one screen.

Five things that bite:

1. **`colors.border` divides; `colors.borderStrong` is a control edge.** An
   input bordered with `border` sits at ~1.2:1 against its ground — invisible.
   Anything operable uses `borderStrong`.
2. **`colors.primary` (blue) is the in-app action; `colors.accent` (orange) is
   the one action that completes a flow**, and the active tab. One `accent` per
   screen, at most. Text on orange is ink, never white: white is 2.8:1.
3. **Import `Text` and `TextInput` from `components/Text`, not `react-native`.**
   React Native has no global font, so the plain ones fall back to the system
   face. ESLint rejects the wrong import.
4. **Money and headings use `fonts.display`.** Outfit has no rupee sign, so an
   amount in the body font shows the symbol from another typeface.
5. **Fonts are compiled into the binary** by the `expo-font` plugin in
   `app.json`. Changing them needs a new native build; a reload is not enough.

## Layering

Screens own data fetching and local state, and define `StyleSheet.create()` at
the bottom of the file. Components take props and never call API services or
navigation hooks. API modules in `src/api/` never touch UI state or toasts.

**Never hand-roll a bottom sheet.** `components/BottomSheet.tsx` is the one
implementation: the dim fades in place while the sheet rises a short way,
it stays mounted through its closing animation, it has a proportional
minimum height, and it carries the modal-scoped Toast. There were eleven
copies before it — with three scrim values, two animation styles and one
sheet that did not animate at all — and the fix made to one reached none of
the others. A new sheet is `<BottomSheet visible onClose title footer>`
with its body as children; `SheetActions` is the cancel/confirm pair. Do not
write `<Modal animationType="slide">` with a `flex-end` overlay again.

## Use the components that exist

| Need | Use |
| --- | --- |
| Any text or text input | `Text`, `TextInput` from `components/Text` |
| Any button with a label | `Button` (`accent`, `primary`, `success`, `secondary`, `ghost`, `danger`; has `loading`) |
| Icon-only button in a row | `IconButton` |
| The add button on a list | `Fab` (pad the list with `FAB_CLEARANCE`) |
| Panel with an optional header | `Card` |
| Status or category label | `Badge` (`status` picks the tone; `statusTone` is the only status-to-colour map) |
| Filter options above a list | `Chip` in a `ChipRow` |
| Two or three exclusive views | `Segmented` |
| Search field | `SearchBox` |
| Empty list or panel | `EmptyState` |
| Coloured message panel | `Notice` |
| Label and value line | `InfoRow` |
| Row that opens a screen | `NavRow` inside `<Card noPadding>` |
| Totals block | `SummaryPanel` |
| Wizard progress | `Steps` |
| Dark identity band on a detail screen | `IdentityPanel` (+ `InkTag`) |
| Header on a screen with `headerShown: false` | `ScreenHeader` |
| A wait with no button to spin | `useGlobalLoader().withLoader(fn, label)` |
| Anything that slides up from the bottom | `BottomSheet` (+ `SheetActions` for a cancel/confirm footer) |
| Dropdown / option list | `BottomSheetPicker` (supports `searchable`) |
| Labelled text input | `Field` from `FormControls` |
| Form submit button | `PrimaryBtn` from `FormControls` |
| Screen wrapper / max width | `ResponsiveScreen` |
| Job status progression | `StatusStepper` |
| Feature tour / swipeable slides | `FeatureCarousel` (content in `tourSlides.ts`) |
| Toast styling | `toastConfig` |

Use it → extend it with a prop → only then build new.

## Storage keys — two categories, and picking wrong is silent

```javascript
import { TOKEN_KEY, SESSION_STORAGE_KEYS } from '../utils/constants';
await AsyncStorage.getItem(TOKEN_KEY);
await AsyncStorage.multiRemove([...SESSION_STORAGE_KEYS]);   // logout, and the 401 handler
```

They were inlined 18 times once, which is how the "More on the web" banner key
got left out of logout — the banner never reappeared, and on a shared garage
device one person's dismissal hid it from everyone after them. A storage key
must never live in a component file.

Every key goes in exactly one of two lists, and which one is a product decision:

- **`SESSION_STORAGE_KEYS`** — cleared on sign-out, by both
  `AuthContext.logout()` and the 401 handler in `api/apiInterceptor.ts`.
  **This is the default.**
- **`DEVICE_STORAGE_KEYS`** — never cleared. The two walkthrough flags, the
  update snooze and the push token (`PUSH_TOKEN_KEY` — kept across sign-outs so
  an idle auto-logout does not stop pushes; only the Log Out button unregisters
  it). They are device-scoped because `IdleTimer` signs people out
  after `IDLE_TIMEOUT_MS` (30 minutes) of inactivity; a workshop phone does that
  several times a day, so a session-scoped "already seen" flag would replay the
  first-run tour constantly.

**The test: would the next person to sign in on a shared workshop phone be
harmed by inheriting this value?** A dismissed banner fails that test. "This
phone already played its intro" passes it. If you are unsure, it is a SESSION
key. `TOUR_SEEN_USERS_KEY` holds a list of user ids precisely so "once per
person" survives while the storage itself stays install-scoped.

`ALL_STORAGE_KEYS` was deleted rather than redefined as the union of the two —
a plausible name sitting beside the correct one is how the banner bug comes
back. Both directions are pinned by tests in `AuthContext.test.tsx`.

## The update gate can hide the whole app

`UpdateGate` in `App.tsx` wraps `AuthProvider` — further out than
`WalkthroughGate` — and asks `GET /meta/app-update` whether this build should
update, and whether it must.

**Everything about it is shaped by one fact: a server-driven block cannot be
undone remotely, because the devices it blocked are the ones that would need to
receive the fix.** So:

- **The blocking path is a conjunction of explicit positive checks; every other
  path lets the user through.** A rejection, timeout, non-2xx, 429, malformed
  body, or `updateRequired` arriving as the string `"true"` all resolve to
  `clear`.
- **The gate never withholds the app for longer than `UPDATE_GATE_HOLD_MS`.**
  `WalkthroughGate` may hold indefinitely because it waits on AsyncStorage,
  which cannot hang on a network. This waits on a network, and an unbounded
  hold is a permanent brick on exactly the connections nobody tests on.
- **The version comparison is the server's job**, because anything shipped into
  a binary is frozen forever (see `backend/CLAUDE.md` non-negotiable #2). The
  app keeps only two rules, and both can *only* unblock: it ignores a required
  verdict naming the version it is already running, and it ignores a response
  whose echoed `receivedVersion` is not what it sent.
- **A resume while blocked forces a re-check**, ignoring the throttle. That is
  how an admin's rollback reaches a stuck device without a cold start.
- **The Play Store link is a compiled-in constant, never the server's
  `storeUrl`.** It is the escape hatch when a bad policy has blocked the app, so
  it must not come from the document that did the blocking.

`expo-constants` is a **direct** dependency for `APP_VERSION` — it also resolves
transitively under `expo/node_modules`, which Metro finds and `tsc` does not.

**Bump `latestVersion` in the admin console only after the build is live on
Play**, and never set `minSupportedVersion` above a version the store can
actually supply.

## Before a Play release

1. `npx tsc --noEmit && npx eslint . && npm test`
2. Upload to the closed track, then **read the pre-launch report**. It needs
   test-account credentials set in Play Console (Pre-launch report → Settings)
   or Robo never gets past the login screen and the report is worthless.

**The pre-launch sign-in contract.** Robo identifies the login fields by Android
**resource id**, and a React Native screen has none by default — this app's login
screen exposed exactly two, both framework containers. `testID` is what fixes
that: RN surfaces it as the `resource-id` verbatim, with no package prefix
(verified against a `uiautomator dump`, not assumed). `LoginScreen` therefore
carries `login-email`, `login-password` and `login-submit`, and those three
strings are a published contract with Play Console, not free-floating test hooks.
Rename one and Robo silently stops being able to log in.
3. Optionally `npm run test:e2e` — see `.maestro/README.md`.

`npm run test:e2e` drives the installed APK with Maestro. It is **manual only**:
no CI job runs it, and it is deliberately not in the pre-push checklist. An
emulator job costs about ten minutes of private-repo Actions minutes per run and
Play's pre-launch report already crawls every upload on real devices for free.

## Settings is a directory

`SettingsScreen.tsx` is the index of the account: garage information, the
branch list, and a column of **tiles** (`NavRow` in one `Card`) that lead to
features — Staff, Edit Profile, Change Password, Contact Verification. Each of
those features is its own screen on the root stack.

**Never build a complete feature inside Settings.** The Verification card was
built there first — rows, badges, the code-entry sheet, its state — and was
moved out to `ContactVerificationScreen` the same day. The reasons it does not
belong:

- Settings already carries two forms, two modals and a staff list; every
  feature added inline makes it slower to open and harder to test (the
  country tests had to start mocking `authService` because the sheet's import
  reached axios).
- A tile can summarise ("Email and phone verified") without rendering the
  feature; a screen gets a header, a back gesture and a deep-link target.
- The web app's Settings *is* one long page — this is a place the two
  clients deliberately differ, because a phone screen is a tenth of the size.

The pattern, concretely: add the route to `types/navigation.ts` and
`AppNavigator.tsx` with `headerShown: true`, put the feature in
`screens/<Feature>Screen.tsx`, and add a `NavRow` tile on Settings whose
subtitle reflects state where there is state to reflect. `ContactVerification`
is the reference: the tile reads `user.emailVerifiedAt` / `phoneVerifiedAt`
from AuthContext, the screen owns `VerifyCodeSheet` and calls `refreshUser()`
on success — the flags are the server's, never set locally.

While the garage information loads, Settings shows `SkeletonRows` (eight, the
shape of the info list) rather than a spinner, so nothing jumps when the data
arrives. `components/Skeleton.tsx` is the one to reuse for any list-shaped
placeholder.

## Forms — react-hook-form + zod, and `useController` is not optional

Every form is `useForm` + `zodResolver`, and **every rule lives in
`src/utils/validation.ts`** — a mirror of the web client's copy. Do not write a
validation rule in a screen.

**`register()` does not work here.** It binds by attaching a DOM ref and
listening for native `change`/`blur` events, and a `TextInput` has neither.
Spreading `register('name')` onto one typechecks, renders, and then silently
never sees a keystroke — the form validates nothing and submits empty. Every
field binds through `useController` instead:

```jsx
const { control, handleSubmit, formState: { isSubmitting } } =
  useForm<CustomerFormValues>({ resolver: zodResolver(customerSchema(locale)) });

<ControlledField control={control} name="name" label="Full Name" required />
<ControlledPicker control={control} name="role" label="Role" options={...} />
<PrimaryBtn onPress={handleSubmit(onValid)} loading={isSubmitting} ... />
```

`ControlledField` and `ControlledPicker` in `components/FormControls` are the
shared bindings. A screen with its own local `F`/`Field` (Customers, Staff,
Vehicles, Login) does the same `useController` call inline — keep those at
module scope, or the remount-per-keystroke bug returns.

Four settled points:

1. **The schemas mirror the backend's Mongoose validators deliberately.** A
   client rule stricter than the server rejects data the API would accept; a
   looser one hands the user a server error after a round trip. Each odd rule
   names the backend file it came from — the email regex really does reject
   `.info`, because `models/User.ts` does.
2. **Optional means "blank is fine", never "anything goes".** Everything
   optional goes through `optionalOf()`, so an empty field passes but a filled
   one is held to the full rule.
3. **No `Toast.show({ type: 'error', text1: 'Name is required' })`.** A toast
   cannot point at a field and is gone before the user scrolls to it. Errors
   render under the input. A toast is still right for a *server* answer — a
   rejected password, a duplicate email — which no client rule could check.
4. **Where a gate is not a form** — the job-card wizard's Next button, the
   estimation editor's Save — it still runs the schema via `safeParse` and
   shows *why* it is blocked next to the button.

`useWatch`, not the `watch()` returned by `useForm`: this repo's lint
(`react-hooks/incompatible-library`) rejects `watch()` as unmemoizable.

Every form input carries `accessibilityLabel={label}`. RN does not associate a
`<Text>` label with an input, so without it a screen reader announces an
unlabelled edit box — and tests are pushed onto the placeholder, which follows
the garage's country and changes per tenant.

## Locale

`locale` comes from `useGarage()`; format through `src/utils/format.ts`.
Resolution order is active branch → `user.locale` → India, because staff never
load a branch list and `user.locale` is their only source.

## Hermes `Intl` caveat

`utils/format.ts` probes `Intl` once at module load and falls back to
`"INR 1,234.00"` if it is unavailable. Avoid `currencyDisplay: 'narrowSymbol'`,
`notation: 'compact'`, `formatToParts`, `PluralRules` and `RelativeTimeFormat`
— Hermes support is unreliable.

**jest-expo runs on Node's full-ICU V8, not Hermes.** A green test run does not
prove formatting works on a device. Formatting changes need a manual check on a
real Android device and an iOS simulator.

## Mirrored files — kept in step with `garageCrm-fe` by hand

There is no shared package between the two clients. These files are duplicates,
and a change to one without the other is a silent divergence. The other repo is
**`github.com/Dins2344/garageCrm-fe`** — if you only have this one cloned, open a
matching PR there.

| This repo | Web repo |
| --- | --- |
| `src/types/models.ts` | `src/types/models.ts` |
| `src/utils/format.ts` | `src/utils/format.ts` |
| `src/utils/locale.ts` | `src/utils/locale.ts` |
| `src/utils/format.test.ts` | `src/utils/format.test.ts` |
| `src/utils/changeRequests.ts` | `src/utils/changeRequests.ts` |
| `src/utils/changeRequests.test.ts` | `src/utils/changeRequests.test.ts` |
| `src/utils/validation.ts` | `src/utils/validation.ts` |
| `src/utils/validation.test.ts` | `src/utils/validation.test.ts` |
| `src/hooks/useCountries.ts` | `src/hooks/useCountries.ts` |
| `src/utils/constants.ts` (the `garagepulse_*` key strings only) | `src/utils/constants.ts` |
| `.claude/rules/00-shared-*.md` | `.claude/rules/00-shared-*.md` |

Enum string values must also match `types/domain.ts` in `garageCrm-be`.

## Testing notes

- Screens using `useFocusEffect` need it mocked, or a `NavigationContainer`.
  Mock factories are hoisted above imports, so `require()` inside the factory
  and prefix any outer variable with `mock`.
- Mock `GarageContext` with a real `locale` (`DEFAULT_LOCALE`) — the provider
  never yields `undefined`.
- Scope queries with `within(getByTestId(...))` where a label appears in more
  than one section.

## Verifying

```bash
npx tsc --noEmit && npx eslint . && npm test
```

Before pushing dependency changes: `npx -y npm@10 ci --dry-run`.

---

## Reference

| Topic | File |
| --- | --- |
| Project structure, layering, naming | `.claude/rules/01-architecture.md` |
| Styling rules | `.claude/rules/02-styling.md` |
| API services, navigation, screen patterns | `.claude/rules/03-data-and-navigation.md` |
| Auth, style, constants, icons, reuse, anti-patterns | `.claude/rules/04-conventions.md` |
| Platform notes, TypeScript, testing, performance | `.claude/rules/05-platform-and-testing.md` |
| Shared: API contract, colours, enums, universal don'ts | `.claude/rules/00-shared-contract.md` |
| Shared: no emoji | `.claude/rules/00-shared-no-emoji.md` |
| Shared: Node/npm version discipline | `.claude/rules/00-shared-node-and-npm.md` |
| Shared: constants | `.claude/rules/00-shared-constants.md` |
| Shared: component reuse and UI guidelines | `.claude/rules/00-shared-component-reuse.md` |

`00-shared-*` files are duplicated across all three repos. Change one, copy it
to the other two.
