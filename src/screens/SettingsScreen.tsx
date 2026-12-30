import React, { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform
} from 'react-native';
import { Text } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { useAuth } from '../context/AuthContext';
import { useGlobalLoader } from '../context/GlobalLoaderContext';
import { useGarage } from '../context/GarageContext';
import { getGarage, updateGarage, getBranchStaff } from '../api/garageService';
import Button from '../components/Button';
import Card from '../components/Card';
import IconButton from '../components/IconButton';
import IdentityPanel, { InkTag } from '../components/IdentityPanel';
import InfoRow from '../components/InfoRow';
import NavRow from '../components/NavRow';
import ResponsiveScreen from '../components/ResponsiveScreen';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ControlledField, ControlledPicker, PrimaryBtn } from '../components/FormControls';
import { SkeletonRows } from '../components/Skeleton';
import BottomSheet, { SheetActions } from '../components/BottomSheet';
import { useCountries } from '../hooks/useCountries';
import { DEFAULT_LOCALE, timezoneChoicesFor } from '../utils/locale';
import type { RootStackScreenProps } from '../types/navigation';
import type { Garage, Role, User, ResolvedLocale } from '../types/models';
import {
  branchSchema, garageSettingsSchema,
  type BranchFormValues, type GarageSettingsFormValues, type GarageSettingsFormOutput,
} from '../utils/validation';
import { getErrorMessage } from '../utils/errors';
import { colors, fonts } from '../theme';

type Props = RootStackScreenProps<'Settings'>;

interface AddBranchModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (data: { name: string; phone: string }) => Promise<void>;
}

// Defined at module scope — see the identical note on StaffScreen's `Field`:
// a component defined inside another component's render body loses focus/text
// on every keystroke because React treats it as a brand-new type each render.
function AddBranchModal({ visible, onClose, onSave }: AddBranchModalProps) {
  // The phone placeholder has to follow the garage's country — a UK owner
  // adding a branch was being shown an Indian 10-digit example.
  const { locale } = useGarage();
  const {
    control, handleSubmit, reset,
    formState: { isSubmitting },
  } = useForm<BranchFormValues>({
    resolver: zodResolver(branchSchema),
    defaultValues: { name: '', phone: '' },
  });

  useEffect(() => {
    if (visible) reset({ name: '', phone: '' });
  }, [visible, reset]);

  const handleSave = async (values: BranchFormValues) => {
    try {
      await onSave({ name: values.name, phone: values.phone });
      onClose();
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to add branch') });
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Add Branch"
      maxHeight="90%"
      footer={
        <SheetActions onCancel={onClose} onConfirm={handleSubmit(handleSave)} confirmLabel="Add Branch" loading={isSubmitting} />
      }
    >
      <ControlledField control={control} name="name" label="Branch Name" required placeholder="e.g. Downtown Branch" />
      <ControlledField control={control} name="phone" label="Phone" required placeholder={locale.phoneExample} keyboardType="phone-pad" autoCapitalize="none" />
    </BottomSheet>
  );
}


interface DeleteBranchModalProps {
  visible: boolean;
  branch: Garage | null;
  otherBranches: Garage[];
  onClose: () => void;
  onConfirm: (payload?: { staffAction?: 'delete' | 'reassign'; reassignToGarageId?: string }) => Promise<void>;
}

// Defined at module scope — see the identical note on AddBranchModal above.
function DeleteBranchModal({ visible, branch, otherBranches, onClose, onConfirm }: DeleteBranchModalProps) {
  const [checking, setChecking] = useState(true);
  const [staff, setStaff] = useState<User[]>([]);
  const [staffChoice, setStaffChoice] = useState<'delete' | 'reassign'>('reassign');
  const [reassignTarget, setReassignTarget] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!visible || !branch) return;
    setChecking(true);
    setStaff([]);
    setStaffChoice('reassign');
    setReassignTarget(otherBranches[0]?._id || '');
    getBranchStaff(branch._id)
      .then(res => setStaff(res.data))
      .catch(() => setStaff([]))
      .finally(() => setChecking(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, branch]);

  if (!branch) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      if (staff.length === 0) {
        await onConfirm();
      } else if (staffChoice === 'delete') {
        await onConfirm({ staffAction: 'delete' });
      } else {
        if (!reassignTarget) { Toast.show({ type: 'error', text1: 'Please choose a branch to reassign staff to' }); setDeleting(false); return; }
        await onConfirm({ staffAction: 'reassign', reassignToGarageId: reassignTarget });
      }
      onClose();
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to delete branch') });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={`Delete "${branch.name}"?`}
      maxHeight="90%"
      footer={
        <SheetActions
          onCancel={onClose}
          onConfirm={handleConfirm}
          confirmLabel="Delete Branch"
          loading={deleting}
          disabled={checking}
          tone="danger"
        />
      }
    >
      {checking ? (
        <ActivityIndicator color={colors.primary} style={{ paddingVertical: 20 }} />
      ) : staff.length === 0 ? (
        <Text style={deleteBranchStyles.warningText}>
          This will permanently delete this branch and all of its customers, vehicles, job cards,
          invoices, inventory, and reminders. This cannot be undone.
        </Text>
      ) : (
        <>
          <Text style={deleteBranchStyles.warningText}>
            This branch has {staff.length} staff member{staff.length > 1 ? 's' : ''} assigned
            ({staff.map(s => s.name).join(', ')}). What should happen to them?
          </Text>
          <TouchableOpacity
            style={deleteBranchStyles.choiceRow}
            activeOpacity={0.7}
            onPress={() => setStaffChoice('reassign')}
          >
            <Ionicons name={staffChoice === 'reassign' ? 'radio-button-on' : 'radio-button-off'} size={20} color={staffChoice === 'reassign' ? colors.primary : colors.textFaint} />
            <Text style={deleteBranchStyles.choiceText}>Reassign them to another branch</Text>
          </TouchableOpacity>
          {staffChoice === 'reassign' && (
            <View style={deleteBranchStyles.targetList}>
              {otherBranches.map(g => (
                <TouchableOpacity
                  key={g._id}
                  style={deleteBranchStyles.targetRow}
                  activeOpacity={0.7}
                  onPress={() => setReassignTarget(g._id)}
                >
                  <Ionicons name={reassignTarget === g._id ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={reassignTarget === g._id ? colors.primary : colors.textFaint} />
                  <Text style={deleteBranchStyles.targetText}>{g.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <TouchableOpacity
            style={deleteBranchStyles.choiceRow}
            activeOpacity={0.7}
            onPress={() => setStaffChoice('delete')}
          >
            <Ionicons name={staffChoice === 'delete' ? 'radio-button-on' : 'radio-button-off'} size={20} color={staffChoice === 'delete' ? colors.primary : colors.textFaint} />
            <Text style={deleteBranchStyles.choiceText}>Delete their accounts too</Text>
          </TouchableOpacity>
          <Text style={deleteBranchStyles.footnote}>
            The branch itself and all of its customers, vehicles, job cards, invoices, inventory,
            and reminders will be permanently deleted either way.
          </Text>
        </>
      )}
    </BottomSheet>
  );
}

const deleteBranchStyles = StyleSheet.create({
  warningText: { fontSize: 14, lineHeight: 21, color: colors.textSecondary, marginBottom: 16 },
  choiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderTopWidth: 1, borderTopColor: colors.border },
  choiceText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  targetList: { paddingLeft: 30, gap: 4, marginBottom: 4 },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  targetText: { fontSize: 14, color: colors.textSecondary },
  footnote: { fontSize: 13, lineHeight: 19, color: colors.textMuted, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function SettingsScreen({ navigation }: Props) {
  const { user, signOut, hasRole } = useAuth();
  const { withLoader } = useGlobalLoader();
  const { garages, activeGarageId, garagesLoading, switchGarage, addBranch, removeBranch, refreshGarage } = useGarage();
  const [deleteBranchTarget, setDeleteBranchTarget] = useState<Garage | null>(null);
  const canEditGarage = hasRole('owner', 'admin');
  const isOwner = hasRole('owner');
  const contactsVerified = !!user?.emailVerifiedAt && !!user?.phoneVerifiedAt;
  const [addBranchVisible, setAddBranchVisible] = useState(false);

  // Garage state
  const [garage, setGarage] = useState<Garage | null>(null);
  const [garageLoading, setGarageLoading] = useState(true);
  const [editingGarage, setEditingGarage] = useState(false);
  const { countries } = useCountries();

  /**
   * The postal-code and tax-id rules follow the country **being edited**, not
   * the saved one — otherwise switching to the UK still validates the postcode
   * against India's digits-only rule and `SW1A 1AA` is unenterable.
   *
   * That looks circular — the resolver needs the locale, the locale needs the
   * form's country, the form does not exist yet — but it is not: the resolver
   * is handed the values it is validating, and the country is one of them. So
   * the locale is derived from the payload rather than from render state, with
   * no ref and no second source of truth.
   */
  const localeForCountry = (code: string): ResolvedLocale => {
    const c = countries.find(x => x.code === code);
    return c
      ? {
        ...DEFAULT_LOCALE,
        country: c.code, currency: c.currency,
        taxLabel: c.taxLabel, taxIdLabel: c.taxIdLabel,
        postalLabel: c.postalLabel, postalInputMode: c.postalInputMode,
        phoneExample: c.phoneExample,
      }
      : DEFAULT_LOCALE;
  };

  const {
    control: garageControl,
    handleSubmit: handleGarageSubmit,
    reset: resetGarageForm,
    setValue: setGarageValue,
    formState: { isSubmitting: savingGarage },
  } = useForm<GarageSettingsFormValues, unknown, GarageSettingsFormOutput>({
    // `useForm` re-reads its props every render, so this closure always sees
    // the latest `countries`.
    resolver: (values, ctx, opts) => {
      const code = String((values as { country?: unknown }).country ?? DEFAULT_LOCALE.country);
      return zodResolver(garageSettingsSchema(localeForCountry(code)))(values, ctx, opts);
    },
    defaultValues: {
      name: '', phone: '', email: '', gstNumber: '',
      country: DEFAULT_LOCALE.country,
      settings: { taxRate: '18', laborRatePerHour: '500', timezone: '' },
      address: { street: '', city: '', state: '', pincode: '' },
    },
  });
  // `useWatch`, not the `watch()` returned by useForm: the React Compiler lint
  // rule rejects `watch()` as unmemoizable (react-hooks/incompatible-library).
  // `useWatch` is a real hook and subscribes to the same field.
  const garageCountry = useWatch({ control: garageControl, name: 'country' });

  // Labels follow the country being EDITED, not the saved one, so switching
  // the picker to United Kingdom relabels "GSTIN" to "VAT No." immediately —
  // the owner sees what they're choosing before they commit to it.
  const selectedCountry = countries.find(c => c.code === garageCountry);
  const timezoneOptions = timezoneChoicesFor(garageCountry);
  const needsTimezone = (selectedCountry?.requiresTimezoneChoice ?? false) && timezoneOptions.length > 0;
  const countryOptions = countries.length
    ? countries.map(c => ({ value: c.code, label: c.name }))
    : [{ value: garageCountry, label: garageCountry }];
  // Falls back to the saved locale, then India, so nothing renders blank while
  // the country list is still loading.
  const labels = {
    tax: selectedCountry?.taxLabel ?? garage?.locale?.taxLabel ?? DEFAULT_LOCALE.taxLabel,
    taxId: selectedCountry?.taxIdLabel ?? garage?.locale?.taxIdLabel ?? DEFAULT_LOCALE.taxIdLabel,
    postal: selectedCountry?.postalLabel ?? garage?.locale?.postalLabel ?? DEFAULT_LOCALE.postalLabel,
    postalInputMode: selectedCountry?.postalInputMode ?? garage?.locale?.postalInputMode ?? DEFAULT_LOCALE.postalInputMode,
    currency: selectedCountry?.currency ?? garage?.locale?.currency ?? DEFAULT_LOCALE.currency,
    phoneExample: selectedCountry?.phoneExample ?? garage?.locale?.phoneExample ?? DEFAULT_LOCALE.phoneExample,
  };

  const populateGarageForm = (g: Garage) => {
    resetGarageForm({
      name: g.name || '',
      phone: g.phone || '',
      email: g.email || '',
      gstNumber: g.gstNumber || '',
      // Garages created before country support have no `country` key at all;
      // the server resolves them to India, so the form must show the same.
      country: g.country || g.locale?.country || DEFAULT_LOCALE.country,
      settings: {
        taxRate: String(g.settings?.taxRate ?? 18),
        laborRatePerHour: String(g.settings?.laborRatePerHour ?? 500),
        timezone: g.settings?.timezone || '',
      },
      address: {
        street: g.address?.street || '',
        city: g.address?.city || '',
        state: g.address?.state || '',
        pincode: g.address?.pincode || '',
      },
    });
  };

  const fetchGarage = async () => {
    try {
      const { data } = await getGarage();
      setGarage(data);
      populateGarageForm(data);
    } catch { /* non-critical */ }
    finally { setGarageLoading(false); }
  };

  useEffect(() => {
    fetchGarage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGarageId]);

  const handleSaveGarage = async (values: GarageSettingsFormOutput) => {
    try {
      const { data } = await updateGarage({
        name: values.name,
        phone: values.phone,
        email: values.email || '',
        gstNumber: values.gstNumber || '',
        country: values.country,
        address: {
          street: values.address.street || '',
          city: values.address.city || '',
          state: values.address.state || '',
          pincode: values.address.pincode || '',
        },
        // Send only the settings this form actually edits. The API merges
        // partial `settings` (dotted-path $set), so omitted keys are preserved.
        // Resending them was also silently destructive: `serviceReminderDays`
        // fell back to 7 here while the real default is 180.
        settings: {
          taxRate: values.settings.taxRate,
          laborRatePerHour: values.settings.laborRatePerHour,
          // '' clears the override so the country table applies. Only
          // multi-zone countries ever set it.
          timezone: needsTimezone ? (values.settings.timezone || '') : '',
        },
      });
      setGarage(data);
      setEditingGarage(false);
      // The whole app formats money and dates from context locale, so a
      // country change has to propagate beyond this screen.
      await refreshGarage().catch(() => {});
      Toast.show({ type: 'success', text1: 'Garage info updated!' });
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to update garage') });
    }
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => withLoader(signOut, 'Signing out...') }
    ]);
  };

  const ROLE_LABEL: Record<Role, string> = { owner: 'Owner', admin: 'Admin', service_advisor: 'Service Advisor', mechanic: 'Mechanic', receptionist: 'Receptionist' };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ResponsiveScreen>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* Profile Hero */}
        <IdentityPanel
          initial={user?.name?.charAt(0)?.toUpperCase() || '?'}
          title={user?.name ?? ''}
          subtitle={user?.email}
          tags={
            <>
              <InkTag label={(user?.role && ROLE_LABEL[user.role]) || user?.role || ''} />
              <InkTag label={garage?.name || '...'} accent />
            </>
          }
        />

        {/* ── GARAGE INFORMATION ── */}
        <Card
          title="Garage Information"
          icon="business-outline"
          action={canEditGarage ? (
            <Button
              label={editingGarage ? 'Cancel' : 'Edit'}
              icon={editingGarage ? 'close-outline' : 'pencil-outline'}
              variant="secondary"
              size="sm"
              onPress={() => {
              if (editingGarage && garage) { populateGarageForm(garage); }
              setEditingGarage(e => !e);
              }}
            />
          ) : null}
        >
          {garageLoading ? (
            // Eight rows, the shape of the info list below, so nothing jumps
            // when the garage arrives.
            <SkeletonRows rows={8} testID="garage-info-skeleton" />
          ) : editingGarage ? (
            <>
              <ControlledField control={garageControl} name="name" label="Garage Name" required placeholder="Your garage name" />
              <ControlledField control={garageControl} name="phone" label="Phone" required placeholder={labels.phoneExample} keyboardType="phone-pad" autoCapitalize="none" />
              <ControlledField control={garageControl} name="email" label="Email" placeholder="Garage email address" keyboardType="email-address" autoCapitalize="none" />
              <ControlledPicker
                control={garageControl}
                name="country"
                label="Country"
                searchable
                options={countryOptions}
                // Clear any zone picked for the previous country — a US zone on
                // a garage that just moved to Australia is worse than none.
                onAfterChange={() => setGarageValue('settings.timezone', '')}
              />
              {needsTimezone && (
                <ControlledPicker
                  control={garageControl}
                  name="settings.timezone"
                  label="Timezone"
                  options={timezoneOptions.map(tz => ({ value: tz.value, label: tz.label }))}
                  placeholder="Select a timezone"
                />
              )}
              <ControlledField control={garageControl} name="gstNumber" label={labels.taxId} placeholder={`Your ${labels.taxId}`} autoCapitalize="characters" />
              <View style={styles.row}>
                <View style={{ flex: 1 }}><ControlledField control={garageControl} name="settings.taxRate" label={`${labels.tax} Rate (%)`} placeholder="0" keyboardType="numeric" autoCapitalize="none" /></View>
                <View style={{ width: 12 }} />
                <View style={{ flex: 1 }}><ControlledField control={garageControl} name="settings.laborRatePerHour" label={`Labor Rate (${labels.currency}/hr)`} placeholder="0" keyboardType="numeric" autoCapitalize="none" /></View>
              </View>
              <Text style={styles.subLabel}>Address</Text>
              <ControlledField control={garageControl} name="address.street" label="Street" placeholder="Street / Area" />
              <View style={styles.row}>
                <View style={{ flex: 1 }}><ControlledField control={garageControl} name="address.city" label="City" placeholder="City" /></View>
                <View style={{ width: 12 }} />
                <View style={{ flex: 1 }}><ControlledField control={garageControl} name="address.state" label="State" placeholder="State" /></View>
              </View>
              {/* keyboardType follows the country: a numeric keypad makes UK
                  "SW1A 1AA" and Canadian "K1A 0B1" literally unenterable. */}
              <ControlledField
                control={garageControl}
                name="address.pincode"
                label={labels.postal}
                placeholder={labels.postal}
                keyboardType={labels.postalInputMode === 'numeric' ? 'numeric' : 'default'}
                autoCapitalize="characters"
              />
              <PrimaryBtn label="Save Garage Info" icon="save-outline" onPress={handleGarageSubmit(handleSaveGarage)} loading={savingGarage} />
            </>
          ) : (
            <>
              <InfoRow label="Garage Name" value={garage?.name} />
              <InfoRow label="Phone" value={garage?.phone} />
              <InfoRow label="Email" value={garage?.email} />
              <InfoRow label="Country" value={selectedCountry?.name ?? garage?.locale?.country} />
              <InfoRow label={labels.taxId} value={garage?.gstNumber} />
              <InfoRow label={`${labels.tax} Rate`} value={`${garage?.settings?.taxRate ?? 0}%`} />
              <InfoRow label="Labor Rate" value={`${labels.currency} ${garage?.settings?.laborRatePerHour ?? 0}/hr`} />
              <InfoRow label="Address" value={[garage?.address?.street, garage?.address?.city, garage?.address?.state, garage?.address?.pincode].filter(Boolean).join(', ')} last />
            </>
          )}
        </Card>

        {/* ── MY BRANCHES (owners only) ── */}
        {isOwner && (
          <Card title="My Branches" icon="git-branch-outline">
            {garagesLoading ? (
              <ActivityIndicator color={colors.primary} style={{ paddingVertical: 20 }} />
            ) : garages.map(g => (
              <View key={g._id} style={styles.branchRow}>
                <TouchableOpacity
                  style={styles.branchRowLeft}
                  activeOpacity={0.7}
                  onPress={() => switchGarage(g._id)}
                >
                  <Ionicons
                    name={g._id === activeGarageId ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={g._id === activeGarageId ? colors.primary : colors.textFaint}
                  />
                  <Text style={styles.branchRowText}>{g.name}</Text>
                  {g._id === activeGarageId && <Text style={styles.branchActiveLabel}>Active</Text>}
                </TouchableOpacity>
                {garages.length > 1 && (
                  <IconButton icon="trash-outline" label={`Delete ${g.name}`} tone="danger" onPress={() => setDeleteBranchTarget(g)} />
                )}
              </View>
            ))}
            <Button label="Add Branch" icon="add" variant="secondary" onPress={() => setAddBranchVisible(true)} style={styles.addBranch} />
          </Card>
        )}

        {/* Tiles only. Each feature lives on its own screen: see "Settings is a
            directory" in CLAUDE.md. */}
        <Card noPadding>
          <NavRow icon="people-outline" title="Staff Management" subtitle="Add, edit and manage your team" onPress={() => navigation.navigate('Staff')} />
          {isOwner && (
            <NavRow
              icon={contactsVerified ? 'shield-checkmark' : 'shield-checkmark-outline'}
              tone={contactsVerified ? 'success' : 'default'}
              title="Contact Verification"
              subtitle={contactsVerified ? 'Email and phone verified' : 'Verify your email and phone number'}
              onPress={() => navigation.navigate('ContactVerification')}
              testID="verification-tile"
            />
          )}
          {/* The catalog lives on PlansScreen; purchasing is not offered anywhere in the app. */}
          {canEditGarage && (
            <NavRow icon="card-outline" title="Plans" subtitle="Free plan - paid plans coming soon" onPress={() => navigation.navigate('Plans')} testID="plans-tile" />
          )}
          <NavRow icon="person-outline" title="Edit My Profile" subtitle="Update your name and phone number" onPress={() => navigation.navigate('EditProfile')} />
          <NavRow icon="lock-closed-outline" title="Change Password" subtitle="Update your account password" onPress={() => navigation.navigate('ChangePassword')} />
          <NavRow
            icon="trash-outline"
            tone="danger"
            title="Delete Account"
            subtitle={isOwner ? 'Removes your garage and all its data' : 'Removes your login only'}
            onPress={() => navigation.navigate('DeleteAccount')}
            testID="delete-account-tile"
            last
          />
        </Card>

        {/* Logout */}
        <Button label="Log Out" icon="log-out-outline" variant="secondary" onPress={handleLogout} />

        <View style={{ height: 40 }} />
      </ScrollView>
      </ResponsiveScreen>

      <AddBranchModal
        visible={addBranchVisible}
        onClose={() => setAddBranchVisible(false)}
        onSave={async (data) => {
          await addBranch(data);
          Toast.show({ type: 'success', text1: 'Branch added!' });
        }}
      />
      <DeleteBranchModal
        visible={!!deleteBranchTarget}
        branch={deleteBranchTarget}
        otherBranches={garages.filter(g => g._id !== deleteBranchTarget?._id)}
        onClose={() => setDeleteBranchTarget(null)}
        onConfirm={async (payload) => {
          if (!deleteBranchTarget) return;
          await removeBranch(deleteBranchTarget._id, payload);
          Toast.show({ type: 'success', text1: `Branch "${deleteBranchTarget.name}" deleted` });
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16 },


  // Branches
  branchRow: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  branchRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minHeight: 48 },
  branchRowText: { fontSize: 15, color: colors.textPrimary, fontWeight: '500' },
  branchActiveLabel: { fontSize: 12, fontWeight: '600', color: colors.primary },

  addBranch: { marginTop: 16 },

  // Form
  row: { flexDirection: 'row' },
  subLabel: { fontFamily: fonts.display, fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 12, marginTop: 4 },
});
