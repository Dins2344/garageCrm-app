import React, { useState, useEffect, ComponentProps } from 'react';
import {
  View, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, StatusBar,
  KeyboardTypeOptions, Image
} from 'react-native';
import { Text, TextInput } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet, { SheetActions } from '../components/BottomSheet';
import { useForm, useController, useWatch, type Control, type FieldValues, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../context/AuthContext';
import Toast from 'react-native-toast-message';
import { getErrorMessage } from '../utils/errors';
import { forgotPassword } from '../api/authService';
import Button from '../components/Button';
import Notice from '../components/Notice';
import Steps from '../components/Steps';
import ResponsiveScreen from '../components/ResponsiveScreen';
import { ControlledPicker } from '../components/FormControls';
import {
  loginSchema, registerSchema, forgotPasswordSchema,
  type LoginFormValues, type RegisterFormValues, type ForgotPasswordFormValues,
} from '../utils/validation';
import { useCountries } from '../hooks/useCountries';
import { DEFAULT_LOCALE, timezoneChoicesFor } from '../utils/locale';
import type { RootStackScreenProps } from '../types/navigation';
import { colors, fonts } from '../theme';

type Props = RootStackScreenProps<'Login'>;
type IconName = ComponentProps<typeof Ionicons>['name'];

// ─── Logo ──────────────────────────────────────────────────────────────────────
function Logo({ size = 52 }: { size?: number }) {
  return (
    <View style={[styles.logoWrap, { width: size, height: size }]}>
      <Image
        // Metro needs a static require() to resolve local image assets —
        // there's no ambient `*.png` module declaration here for an ES import.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        source={require('../../assets/transFavi.png')}
        style={{ width: size * 0.78, height: size * 0.78 }}
        resizeMode="contain"
      />
    </View>
  );
}

// ─── Input Field ───────────────────────────────────────────────────────────────
interface FieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  secureTextEntry?: boolean;
  icon: IconName;
  /**
   * Becomes the Android `resource-id` on the underlying view (verified against
   * a uiautomator dump — React Native surfaces `testID` there verbatim, with no
   * package prefix). Play Console's pre-launch report identifies the sign-in
   * fields by resource id and has no other way to reach them, so without this
   * Robo cannot log in and every report only ever crawls the login screen.
   */
  testID?: string;
}

// Bound with `useController`, not `register`: a TextInput has no DOM ref and
// emits no native change event, so `register` typechecks and then never sees a
// keystroke. See ControlledField in components/FormControls.tsx.
function Field<T extends FieldValues>({ control, name, label, placeholder, keyboardType, autoCapitalize, secureTextEntry, icon, testID }: FieldProps<T>) {
  const [show, setShow] = useState(false);
  const { field, fieldState } = useController({ control, name });
  const isPwd = secureTextEntry !== undefined;
  const invalid = !!fieldState.error;
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputRow, invalid && styles.inputRowError]}>
        <Ionicons name={icon} size={18} color={colors.textFaint} style={{ marginRight: 10 }} />
        <TextInput
          accessibilityLabel={label}
          testID={testID}
          style={styles.inputField}
          value={field.value == null ? '' : String(field.value)}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          keyboardType={keyboardType || 'default'}
          autoCapitalize={autoCapitalize || 'sentences'}
          secureTextEntry={isPwd ? !show : false}
          autoCorrect={false}
        />
        {isPwd && (
          <TouchableOpacity
            onPress={() => setShow(s => !s)}
            style={{ padding: 4 }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={show ? 'Hide password' : 'Show password'}
          >
            <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textFaint} />
          </TouchableOpacity>
        )}
      </View>
      {invalid ? <Text style={styles.fieldError}>{fieldState.error?.message}</Text> : null}
    </View>
  );
}

// ─── Forgot Password Modal ─────────────────────────────────────────────────────
interface ForgotPasswordModalProps {
  visible: boolean;
  onClose: () => void;
}

// Defined at module scope — see AddBranchModal in SettingsScreen.tsx for why:
// a component defined inside another component's render body loses focus/text
// on every keystroke because React treats it as a brand-new type each render.
type ForgotPasswordStep = 'confirm' | 'not-owner' | 'email';

function ForgotPasswordModal({ visible, onClose }: ForgotPasswordModalProps) {
  const [step, setStep] = useState<ForgotPasswordStep>('confirm');
  const {
    control, handleSubmit: submitForm, reset,
    formState: { isSubmitting: submitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  useEffect(() => {
    if (visible) { setStep('confirm'); reset({ email: '' }); }
  }, [visible, reset]);

  const handleSubmit = async (values: ForgotPasswordFormValues) => {
    try {
      const res = await forgotPassword(values.email);
      Toast.show({ type: 'success', text1: res.message, visibilityTime: 5000 });
      onClose();
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to send reset link') });
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Forgot Password"
      maxHeight="90%"
      // The email step scrolls (keyboard); the two choice steps are a fixed
      // pair of buttons and must not.
      scroll={step === 'email'}
      footer={step === 'email' ? (
        <SheetActions
          onCancel={() => setStep('confirm')}
          cancelLabel="Back"
          onConfirm={submitForm(handleSubmit)}
          confirmLabel="Send Link"
          loading={submitting}
        />
      ) : undefined}
    >
      {/* ── Step 1: confirm role ── */}
      {step === 'confirm' && (
        <>
          <Text style={forgotPwdStyles.helperText}>Are you the owner of your garage account?</Text>
          <Button label="Yes, I'm the owner" onPress={() => setStep('email')} />
          <Button label="No, I'm a staff member" variant="secondary" onPress={() => setStep('not-owner')} style={forgotPwdStyles.second} />
        </>
      )}

      {/* ── Not the owner: no email collected, no request sent ── */}
      {step === 'not-owner' && (
        <>
          <Notice
            tone="warning"
            icon="information-circle-outline"
            message="Staff passwords are managed by the garage. Ask your owner or an admin to reset your password from Settings → Staff."
          />
          <Button label="Back" variant="secondary" onPress={() => setStep('confirm')} style={forgotPwdStyles.second} />
        </>
      )}

      {/* ── Step 2: owner enters email ── */}
      {step === 'email' && (
        <>
          <Text style={forgotPwdStyles.helperText}>
            Enter your account email and we'll send you a link to reset your password.
          </Text>
          <Field control={control} name="email" label="Email Address"
            placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" icon="mail-outline" />
        </>
      )}
    </BottomSheet>
  );
}

const forgotPwdStyles = StyleSheet.create({
  helperText: { fontSize: 15, lineHeight: 22, color: colors.textSecondary, marginBottom: 16 },
  second: { marginTop: 10 },
});

// ─── Features list (shown on register) ────────────────────────────────────────
// Ionicons rather than emoji: emoji render differently on every platform and
// OS version, and at pill size they read as clip art next to the rest of the
// app's icon set.
const FEATURES: { icon: IconName; label: string }[] = [
  { icon: 'clipboard-outline', label: 'Job Card Management' },
  { icon: 'card-outline', label: 'Billing & Invoices' },
  { icon: 'cube-outline', label: 'Inventory Tracking' },
  { icon: 'people-outline', label: 'Staff Management' },
];

// ─── Main Screen ───────────────────────────────────────────────────────────────
export default function LoginScreen(_props: Props) {
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState(1);       // register multi-step: 1 | 2
  const [loading, setLoading] = useState(false);
  const [forgotPwdVisible, setForgotPwdVisible] = useState(false);

  // Two separate forms rather than one with optional halves: the login form
  // must not carry `name`/`garageName` rules that a signing-in user can never
  // satisfy, and switching modes should discard whatever was half-typed.
  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '', garageName: '', email: '', phone: '', password: '',
      // India by default, matching the server: every garage created before the
      // picker existed is Indian, and it stays the common case.
      country: DEFAULT_LOCALE.country, timezone: '',
    },
  });

  // `useWatch`, not the `watch()` from useForm — the React Compiler lint rule
  // rejects `watch()` as unmemoizable (react-hooks/incompatible-library).
  const country = useWatch({ control: registerForm.control, name: 'country' });

  const { countries } = useCountries();
  const selectedCountry = countries.find(c => c.code === country);
  const timezoneOptions = timezoneChoicesFor(country);
  // Only ask for a zone when the country genuinely spans several. The server
  // ignores it otherwise, so hiding the field keeps the form honest.
  const needsTimezone = (selectedCountry?.requiresTimezoneChoice ?? false) && timezoneOptions.length > 0;
  // Until the list loads, offer the default so the picker is never empty and
  // signup is never blocked by a failed reference-data fetch.
  const countryOptions = countries.length
    ? countries.map(c => ({ value: c.code, label: c.name }))
    : [{ value: DEFAULT_LOCALE.country, label: 'India' }];

  const switchMode = (m: 'login' | 'register') => {
    setMode(m);
    setStep(1);
    loginForm.reset();
    registerForm.reset();
  };

  // ── Login ──
  const handleLogin = async (values: LoginFormValues) => {
    setLoading(true);
    try {
      await login(values.email, values.password);
      Toast.show({ type: 'success', text1: 'Welcome back!' });
    } catch (e) {
      // A rejected credential is the server's answer about the request, not a
      // rule this form could have checked — so it stays a toast.
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Login failed') });
    } finally {
      setLoading(false);
    }
  };

  // ── Register step 1 → 2 ──
  //
  // Only step 1's fields are validated here. `trigger` with an explicit list is
  // what keeps `garageName` — which lives on step 2 and is legitimately empty
  // at this point — from blocking the Continue button.
  const handleNextStep = async () => {
    const ok = await registerForm.trigger(['name', 'country', 'phone', 'email', 'password']);
    if (!ok) return;
    // Conditional on the chosen country, so the schema cannot express it: only
    // multi-zone countries ask for a zone at all.
    if (needsTimezone && !registerForm.getValues('timezone')) {
      registerForm.setError('timezone', { message: 'Select your timezone' });
      return;
    }
    setStep(2);
  };

  // ── Register step 2 → submit ──
  const handleRegister = async (values: RegisterFormValues) => {
    setLoading(true);
    try {
      await register({
        name: values.name, email: values.email, phone: values.phone, password: values.password,
        garageName: values.garageName, country: values.country,
        ...(needsTimezone && values.timezone ? { timezone: values.timezone } : {})
      });
      Toast.show({ type: 'success', text1: 'Garage registered!' });
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Registration failed') });
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <ResponsiveScreen backgroundColor={colors.background}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header banner ── */}
        <View style={styles.banner}>
          <View style={styles.brand}>
            <Logo size={44} />
            <Text style={styles.bannerTitle}>GaragePulse</Text>
          </View>
          <Text style={styles.bannerSub}>
            {mode === 'login' ? 'Sign in to manage your workshop' : 'Register your garage & go digital'}
          </Text>
        </View>

        {/* ── Card ── */}
        <View style={styles.card}>

          {/* ──── LOGIN FORM ──── */}
          {mode === 'login' && (
            <>
              <Text style={styles.cardTitle}>Welcome back</Text>
              <Text style={styles.cardSub}>Enter your credentials to continue</Text>

              {/* The three testIDs below are the sign-in contract for Play
                  Console's pre-launch report. Robo identifies the username
                  field, password field and submit button by Android resource
                  id, and React Native surfaces `testID` as exactly that. Rename
                  one and Robo silently stops being able to log in — every
                  report then crawls nothing but this screen. Keep them in step
                  with the values entered under Pre-launch report -> Settings. */}
              <Field control={loginForm.control} name="email" label="Email Address" testID="login-email"
                placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" icon="mail-outline" />
              <Field control={loginForm.control} name="password" label="Password" testID="login-password"
                placeholder="••••••••" secureTextEntry autoCapitalize="none" icon="lock-closed-outline" />

              <TouchableOpacity onPress={() => setForgotPwdVisible(true)} style={styles.forgotPwdRow}>
                <Text style={styles.forgotPwdLink}>Forgot password?</Text>
              </TouchableOpacity>

              <Button label="Sign In" variant="accent" icon="log-in-outline" onPress={loginForm.handleSubmit(handleLogin)} loading={loading} style={styles.submit} testID="login-submit" />

              <View style={styles.switchRow}>
                <Text style={styles.switchText}>Don't have an account? </Text>
                <TouchableOpacity onPress={() => switchMode('register')}>
                  <Text style={styles.switchLink}>Register your garage</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* ──── REGISTER: STEP 1 (Personal + Account) ──── */}
          {mode === 'register' && step === 1 && (
            <>
              <View style={styles.steps}><Steps labels={['Your Info', 'Garage Info']} current={1} /></View>

              <Text style={styles.cardTitle}>Create your account</Text>
              <Text style={styles.cardSub}>We'll set up your garage in the next step</Text>

              <Field control={registerForm.control} name="name" label="Full Name *"
                placeholder="John Doe" icon="person-outline" />
              {/* Country comes before phone on purpose: it decides what a
                  valid phone number looks like, so the placeholder and the
                  check below both follow it. */}
              <ControlledPicker
                control={registerForm.control}
                name="country"
                label="Country"
                required
                searchable
                options={countryOptions}
                // Clear any zone picked for the previous country — 'America/Denver'
                // on a garage that just switched to Australia is worse than none.
                onAfterChange={() => registerForm.setValue('timezone', '')}
              />
              {needsTimezone && (
                <ControlledPicker
                  control={registerForm.control}
                  name="timezone"
                  label="Timezone"
                  required
                  options={timezoneOptions.map(tz => ({ value: tz.value, label: tz.label }))}
                  placeholder="Select your timezone"
                />
              )}
              <Field control={registerForm.control} name="phone" label="Phone Number *"
                placeholder={selectedCountry?.phoneExample ?? DEFAULT_LOCALE.phoneExample}
                keyboardType="phone-pad" autoCapitalize="none" icon="call-outline" />
              <Field control={registerForm.control} name="email" label="Email Address *"
                placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" icon="mail-outline" />
              <Field control={registerForm.control} name="password" label="Password *"
                placeholder="Min. 6 characters" secureTextEntry autoCapitalize="none" icon="lock-closed-outline" />

              <Button label="Continue" iconRight="arrow-forward" onPress={handleNextStep} style={styles.submit} />

              <View style={styles.switchRow}>
                <Text style={styles.switchText}>Already have an account? </Text>
                <TouchableOpacity onPress={() => switchMode('login')}>
                  <Text style={styles.switchLink}>Sign In</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* ──── REGISTER: STEP 2 (Garage Details) ──── */}
          {mode === 'register' && step === 2 && (
            <>
              <View style={styles.steps}><Steps labels={['Your Info', 'Garage Info']} current={2} /></View>

              <Text style={styles.cardTitle}>Name your garage</Text>
              <Text style={styles.cardSub}>This will appear on all your documents</Text>

              <Field control={registerForm.control} name="garageName" label="Garage Name *"
                placeholder="Speed Auto Works" icon="business-outline" />

              {/* Feature pills */}
              <View style={styles.featuresWrap}>
                <Text style={styles.featuresLabel}>You'll get access to:</Text>
                <View style={styles.featureGrid}>
                  {FEATURES.map((f, i) => (
                    <View key={i} style={styles.featurePill}>
                      <Ionicons name={f.icon} size={14} color={colors.primary} />
                      <Text style={styles.featureText}>{f.label}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.stepBtns}>
                <Button label="Back" icon="arrow-back" variant="secondary" onPress={() => setStep(1)} />
                <Button label="Create Garage" variant="accent" onPress={registerForm.handleSubmit(handleRegister)} loading={loading} style={styles.grow} />
              </View>
            </>
          )}
        </View>

        <Text style={styles.footer}>© 2026 GaragePulse. All rights reserved.</Text>
      </ScrollView>
      </ResponsiveScreen>
      <ForgotPasswordModal visible={forgotPwdVisible} onClose={() => setForgotPwdVisible(false)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingBottom: 32 },

  banner: { paddingTop: 64, paddingBottom: 28, paddingHorizontal: 20 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logoWrap: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  bannerTitle: { fontFamily: fonts.display, fontSize: 28, fontWeight: '800', letterSpacing: -0.6, color: colors.textPrimary },
  bannerSub: { fontSize: 15, color: colors.textMuted, marginTop: 10 },

  card: { marginHorizontal: 16, padding: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  cardTitle: { fontFamily: fonts.display, fontSize: 22, fontWeight: '800', letterSpacing: -0.4, color: colors.textPrimary },
  cardSub: { fontSize: 14, lineHeight: 20, color: colors.textMuted, marginTop: 2, marginBottom: 20 },
  steps: { marginBottom: 20 },

  // Form fields
  fieldWrap: { marginBottom: 16 },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', height: 50, paddingHorizontal: 14,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong,
  },
  inputRowError: { borderColor: colors.danger },
  inputField: { flex: 1, fontSize: 15, color: colors.textPrimary },
  fieldError: { fontSize: 13, color: colors.danger, marginTop: 5 },

  forgotPwdRow: { alignSelf: 'flex-end', marginTop: -8, paddingVertical: 8 },
  forgotPwdLink: { fontSize: 14, fontWeight: '600', color: colors.primary },

  submit: { marginTop: 8 },
  grow: { flex: 1 },
  stepBtns: { flexDirection: 'row', gap: 10 },

  switchRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border },
  switchText: { fontSize: 14, color: colors.textMuted },
  switchLink: { fontSize: 14, fontWeight: '700', color: colors.primary, paddingVertical: 8 },

  // Features
  featuresWrap: { marginTop: 4, marginBottom: 20 },
  featuresLabel: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, marginBottom: 8 },
  featureGrid: { borderTopWidth: 1, borderTopColor: colors.border },
  featurePill: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  featureText: { fontSize: 14, color: colors.textSecondary },

  footer: { textAlign: 'center', fontSize: 13, color: colors.textMuted, marginTop: 24, paddingHorizontal: 24 },
});
