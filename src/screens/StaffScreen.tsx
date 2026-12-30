import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, ListRenderItem
} from 'react-native';
import { Text, TextInput } from '../components/Text';
import BottomSheet, { SheetActions } from '../components/BottomSheet';
import { useForm, useController, type Control, type FieldValues, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ControlledPicker } from '../components/FormControls';
import Toast from 'react-native-toast-message';
import { useAuth } from '../context/AuthContext';
import { useGarage } from '../context/GarageContext';
import { useGlobalLoader } from '../context/GlobalLoaderContext';
import { getUsers, createUser, updateUser, deleteUser } from '../api/userService';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Chip, { ChipRow } from '../components/Chip';
import EmptyState from '../components/EmptyState';
import Fab, { FAB_CLEARANCE } from '../components/Fab';
import SearchBox from '../components/SearchBox';
import ResponsiveScreen from '../components/ResponsiveScreen';
import type { RootStackScreenProps } from '../types/navigation';
import type { User, Role } from '../types/models';
import { staffSchema, type StaffFormValues } from '../utils/validation';
import { getErrorMessage } from '../utils/errors';
import { colors, fonts, radius } from '../theme';

type Props = RootStackScreenProps<'Staff'>;

const ROLE_LABEL: Record<Role, string> = {
  owner: 'Owner', admin: 'Admin', service_advisor: 'Service Advisor', mechanic: 'Mechanic', receptionist: 'Receptionist',
};

const BLANK_FORM: StaffFormValues = { name: '', email: '', phone: '', password: '', role: 'mechanic' };

interface FieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences';
  secureTextEntry?: boolean;
}

// Two things about this component are load-bearing:
//
// 1. It is at module scope, not inside StaffModal. A component defined in
//    another component's render body gets a new type identity every re-render,
//    so React unmounts and remounts its TextInput on every keystroke — losing
//    all but the first character typed.
// 2. It binds through `useController`, not `register`. A TextInput has no DOM
//    ref and emits no native change event, so `register` typechecks here and
//    then never sees a keystroke.
function Field<T extends FieldValues>({ control, name, label, placeholder, keyboardType, autoCapitalize, secureTextEntry }: FieldProps<T>) {
  const { field, fieldState } = useController({ control, name });
  const invalid = !!fieldState.error;
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={[styles.input, invalid && styles.inputError]}
        value={field.value == null ? '' : String(field.value)}
        onChangeText={field.onChange}
        onBlur={field.onBlur}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType={keyboardType || 'default'}
        autoCapitalize={autoCapitalize || 'sentences'}
        secureTextEntry={secureTextEntry}
      />
      {invalid ? <Text style={styles.fieldError}>{fieldState.error?.message}</Text> : null}
    </View>
  );
}

interface StaffModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (payload: Partial<User> & { password?: string }) => Promise<void>;
  editingUser: User | null;
  canSetAdmin: boolean;
}

function StaffModal({ visible, onClose, onSave, editingUser, canSetAdmin }: StaffModalProps) {
  // The phone placeholder has to follow the garage's country — a UK garage
  // adding staff was being shown an Indian 10-digit example.
  const { locale } = useGarage();
  const {
    control, handleSubmit, reset, setError,
    formState: { isSubmitting },
  } = useForm<StaffFormValues>({
    resolver: zodResolver(staffSchema),
    defaultValues: BLANK_FORM,
  });

  useEffect(() => {
    if (visible) {
      reset(editingUser
        ? { name: editingUser.name, email: editingUser.email, phone: editingUser.phone, password: '', role: editingUser.role }
        : BLANK_FORM
      );
    }
  }, [visible, editingUser, reset]);

  const handleSave = async (values: StaffFormValues) => {
    // `staffSchema` allows a blank password so the *edit* form can leave it
    // unchanged. Creating a staff member is the one case where it is required,
    // and that depends on a prop the schema cannot see — so it is checked here
    // and reported on the field, not through a toast.
    if (!editingUser && !values.password) {
      setError('password', { message: 'Password must be at least 6 characters' });
      return;
    }
    try {
      // `role` is a plain string on the schema (the option list is built at
      // the picker, not in validation.ts), so it is narrowed to Role here.
      const payload: Partial<User> & { password?: string } = {
        name: values.name, email: values.email, phone: values.phone, role: values.role as Role,
      };
      if (!editingUser || values.password) payload.password = values.password;
      await onSave(payload);
      onClose();
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to save staff member') });
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={editingUser ? 'Edit Staff Member' : 'Add Staff Member'}
      maxHeight="90%"
      footer={
        <SheetActions
          onCancel={onClose}
          onConfirm={handleSubmit(handleSave)}
          confirmLabel={editingUser ? 'Save Changes' : 'Add Staff'}
          loading={isSubmitting}
        />
      }
    >
      <Field control={control} name="name" label="Full Name *" placeholder="Staff member's name" />
      <Field control={control} name="email" label="Email *" placeholder="email@example.com" keyboardType="email-address" autoCapitalize="none" />
      <Field control={control} name="phone" label="Phone *" placeholder={locale.phoneExample} keyboardType="phone-pad" autoCapitalize="none" />
      <Field
        control={control}
        name="password"
        label={editingUser ? 'New Password (leave blank to keep)' : 'Password *'}
        placeholder="Min. 6 characters"
        secureTextEntry
        autoCapitalize="none"
      />
      <ControlledPicker
        control={control}
        name="role"
        label="Role"
        required
        options={[
          { value: 'mechanic', label: 'Mechanic', icon: 'hammer-outline' },
          { value: 'service_advisor', label: 'Service Advisor', icon: 'clipboard-outline' },
          { value: 'receptionist', label: 'Receptionist', icon: 'desktop-outline' },
          ...(canSetAdmin ? [{ value: 'admin', label: 'Admin', icon: 'shield-outline' as const }] : []),
        ]}
      />
    </BottomSheet>
  );
}

export default function StaffScreen(_props: Props) {
  const { user, hasRole } = useAuth();
  const { activeGarageId } = useGarage();
  const { withLoader } = useGlobalLoader();
  const [staff, setStaff] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const canManage = hasRole('owner', 'admin');
  const canSetAdmin = hasRole('owner');

  const [staffSearch, setStaffSearch] = useState('');
  const [staffRoleFilter, setStaffRoleFilter] = useState('all');

  const ROLE_FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'mechanic', label: 'Mechanic' },
    { key: 'service_advisor', label: 'Advisor' },
    { key: 'receptionist', label: 'Reception' },
    { key: 'admin', label: 'Admin' },
    { key: 'owner', label: 'Owner' },
  ];

  const fetchStaff = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {
      const { data } = await getUsers();
      setStaff(data);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to load staff' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const filteredStaff = useMemo(() => {
    let list = staff;
    if (staffRoleFilter !== 'all') {
      list = list.filter(u => u.role === staffRoleFilter);
    }
    if (staffSearch.trim()) {
      const q = staffSearch.trim().toLowerCase();
      list = list.filter(u =>
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.phone?.includes(q)
      );
    }
    return list;
  }, [staff, staffSearch, staffRoleFilter]);

  useEffect(() => { fetchStaff(); }, [fetchStaff, activeGarageId]);

  const openAdd = () => { setEditingUser(null); setModalVisible(true); };
  const openEdit = (u: User) => { setEditingUser(u); setModalVisible(true); };

  const handleSave = async (payload: Partial<User> & { password?: string }) => {
    if (editingUser) {
      await updateUser(editingUser._id, payload);
      Toast.show({ type: 'success', text1: 'Staff member updated!' });
    } else {
      await createUser(payload as Required<Pick<User, 'name' | 'email' | 'phone' | 'role'>> & { password: string });
      Toast.show({ type: 'success', text1: 'Staff member added!' });
    }
    fetchStaff();
  };

  const handleToggleActive = (u: User) => {
    Alert.alert(
      u.isActive ? 'Deactivate Staff' : 'Activate Staff',
      `${u.isActive ? 'Deactivate' : 'Activate'} ${u.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: u.isActive ? 'Deactivate' : 'Activate',
          style: u.isActive ? 'destructive' : 'default',
          onPress: () => withLoader(async () => {
            try {
              await updateUser(u._id, { isActive: !u.isActive });
              Toast.show({ type: 'success', text1: `${u.name} ${u.isActive ? 'deactivated' : 'activated'}` });
              await fetchStaff();
            } catch (e) { Toast.show({ type: 'error', text1: getErrorMessage(e, 'Update failed') }); }
          })
        }
      ]
    );
  };

  const handleDelete = (u: User) => {
    Alert.alert('Delete Staff', `Permanently delete ${u.name}? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => withLoader(async () => {
          try {
            await deleteUser(u._id);
            Toast.show({ type: 'success', text1: 'Staff member deleted' });
            await fetchStaff();
          } catch (e) { Toast.show({ type: 'error', text1: getErrorMessage(e, 'Delete failed') }); }
        }, 'Deleting...')
      }
    ]);
  };

  // Wrapped in useCallback so FlatList doesn't get a new renderItem identity
  // on every keystroke in the search box — see CONTRIBUTING.md Performance Conventions.
  const renderItem: ListRenderItem<User> = useCallback(({ item }) => {
    const isSelf = item._id === user?._id;
    const isOwner = item.role === 'owner';
    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{item.name?.charAt(0)?.toUpperCase()}</Text>
          </View>
          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.staffName}>{item.name}{isSelf ? ' (You)' : ''}</Text>
            </View>
            <Text style={styles.staffEmail}>{item.email}</Text>
            <Text style={styles.staffPhone}>{item.phone}</Text>
            <View style={styles.badges}>
              <Badge label={ROLE_LABEL[item.role] ?? item.role} />
              <Badge label={item.isActive ? 'Active' : 'Inactive'} tone={item.isActive ? 'success' : 'neutral'} />
            </View>
          </View>
        </View>

        {canManage && !isOwner && !isSelf && (
          <View style={styles.cardActions}>
            <Button label="Edit" icon="pencil-outline" variant="ghost" size="sm" onPress={() => openEdit(item)} />
            <Button
              label={item.isActive ? 'Deactivate' : 'Activate'}
              icon={item.isActive ? 'pause-circle-outline' : 'play-circle-outline'}
              variant="ghost"
              size="sm"
              onPress={() => handleToggleActive(item)}
            />
            {hasRole('owner') && (
              <Button label="Delete" icon="trash-outline" variant="ghost" size="sm" onPress={() => handleDelete(item)} />
            )}
          </View>
        )}
      </View>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, canManage, hasRole]);

  const keyExtractor = useCallback((item: User) => item._id, []);

  return (
    <ResponsiveScreen>
    <View style={styles.container}>
      {loading ? (
        <View style={styles.loading}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList
          data={filteredStaff}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={() => fetchStaff(true)}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View>
              {/* Search bar */}
              <SearchBox containerStyle={styles.searchRow} value={staffSearch} onChangeText={setStaffSearch} placeholder="Search by name, email or phone..." returnKeyType="search" />

              {/* Role filter chips */}
              <View style={styles.chips}>
                <ChipRow>
                  {ROLE_FILTERS.map(f => (
                    <Chip key={f.key} label={f.label} selected={staffRoleFilter === f.key} onPress={() => setStaffRoleFilter(f.key)} />
                  ))}
                </ChipRow>
              </View>

              {/* Count summary */}
              <View style={styles.summary}>
                <Text style={styles.summaryText}>
                  {staffSearch || staffRoleFilter !== 'all'
                    ? `${filteredStaff.length} of ${staff.length} staff shown`
                    : `${staff.length} staff, ${staff.filter(s => s.isActive).length} active`
                  }
                </Text>
                {(staffSearch || staffRoleFilter !== 'all') && (
                  <TouchableOpacity onPress={() => { setStaffSearch(''); setStaffRoleFilter('all'); }}>
                    <Text style={styles.clearText}>Clear</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View>
              <EmptyState
                icon={staff.length === 0 ? 'people-outline' : 'search-outline'}
                title={staff.length === 0 ? 'No staff members yet' : 'No staff match your search'}
              />
              {(staffSearch || staffRoleFilter !== 'all') && (
                <Button label="Clear filters" variant="secondary" onPress={() => { setStaffSearch(''); setStaffRoleFilter('all'); }} />
              )}
            </View>
          }
        />
      )}

      {canManage && (
        <Fab label="Add staff member" onPress={openAdd} testID="add-staff-fab" />
      )}

      <StaffModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSave={handleSave}
        editingUser={editingUser}
        canSetAdmin={canSetAdmin}
      />
    </View>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16, paddingBottom: FAB_CLEARANCE },
  searchRow: { marginBottom: 12 },

  // Lets the chips scroll to the screen edge from inside the padded list.
  chips: { marginHorizontal: -16 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },

  // Summary row
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  summaryText: { fontSize: 13, color: colors.textMuted },
  clearText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  cardTop: { flexDirection: 'row', gap: 12, padding: 14 },
  avatar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.surfaceSunken },
  avatarText: { fontFamily: fonts.display, fontSize: 18, fontWeight: '700', color: colors.textSecondary },
  cardInfo: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  staffName: { fontFamily: fonts.display, fontSize: 16, fontWeight: 'bold' },
  staffEmail: { fontSize: 14, color: colors.textMuted },
  staffPhone: { fontSize: 14, color: colors.textMuted },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: 4, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border },
  // Modal
  fieldWrap: { marginBottom: 16 },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  input: { height: 48, paddingHorizontal: 14, fontSize: 15, color: colors.textPrimary, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  inputError: { borderColor: colors.danger },
  fieldError: { fontSize: 13, color: colors.danger, marginTop: 5 },

});
