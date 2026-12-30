import React, { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import {
  View, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, ScrollView, Alert,
  KeyboardTypeOptions, ListRenderItem
} from 'react-native';
import { Text, TextInput } from '../components/Text';
import { useForm, useController, Controller, type Control, type FieldValues, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ControlledPicker } from '../components/FormControls';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet, { SheetActions } from '../components/BottomSheet';
import Toast from 'react-native-toast-message';
import * as Sharing from 'expo-sharing';
import { downloadExport, XLSX_MIME } from '../api/exportService';
import HeaderIconButton from '../components/HeaderIconButton';
import { getVehicles, createVehicle, updateVehicle, deleteVehicle } from '../api/vehicleService';
import { getCustomers } from '../api/customerService';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { useGarage } from '../context/GarageContext';
import { useGlobalLoader } from '../context/GlobalLoaderContext';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import Fab, { FAB_CLEARANCE } from '../components/Fab';
import IconButton from '../components/IconButton';
import SearchBox from '../components/SearchBox';
import ResponsiveScreen from '../components/ResponsiveScreen';
import type { MainTabScreenProps } from '../types/navigation';
import type { Customer, Vehicle, FuelType } from '../types/models';
import { vehicleSchema, type VehicleFormValues, type VehicleFormOutput } from '../utils/validation';
import { getErrorMessage } from '../utils/errors';
import { colors, fonts, tones } from '../theme';

type Props = MainTabScreenProps<'Vehicles'>;

const BLANK: VehicleFormValues = { licensePlate: '', make: '', model: '', year: '', color: '', fuelType: 'petrol', customer: '' };

// ─── Customer Search Picker ────────────────────────────────────────────────────
interface CustomerPickerProps {
  customers: Customer[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
}

function CustomerPicker({ customers, value, onChange, error }: CustomerPickerProps) {
  const [query, setQuery] = useState('');
  const filtered = customers.filter(c =>
    c.name.toLowerCase().includes(query.toLowerCase()) || c.phone.includes(query)
  );
  const selected = customers.find(c => c._id === value);

  return (
    <View>
      <SearchBox containerStyle={s.searchRow} value={query} onChangeText={setQuery} placeholder="Search customer by name or phone..." />
      <ScrollView style={s.customerList} nestedScrollEnabled>
        {filtered.slice(0, 30).map(c => (
          <TouchableOpacity key={c._id} style={[s.customerOption, value === c._id && s.customerSelected]}
            onPress={() => { onChange(c._id); setQuery(''); }}>
            <Text style={[s.customerOptionName, value === c._id && { color: colors.primary }]}>{c.name}</Text>
            <Text style={s.customerOptionPhone}>{c.phone}</Text>
          </TouchableOpacity>
        ))}
        {filtered.length === 0 && <Text style={s.noCustomer}>No customers found</Text>}
      </ScrollView>
      {selected && (
        <View style={s.selectedChip}>
          <Ionicons name="checkmark-circle" size={14} color={colors.success} />
          <Text style={s.selectedChipText}>{selected.name}, {selected.phone}</Text>
          <TouchableOpacity onPress={() => onChange('')}><Ionicons name="close-circle" size={14} color={colors.textFaint} /></TouchableOpacity>
        </View>
      )}
      {error ? <Text style={s.fieldError}>{error}</Text> : null}
    </View>
  );
}

// ─── Add / Edit Modal ─────────────────────────────────────────────────────────
interface VehicleModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (payload: Partial<Vehicle> & { customer: string }) => Promise<void>;
  editing: Vehicle | null;
  customers: Customer[];
}

interface FProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  placeholder?: string;
  keyboard?: KeyboardTypeOptions;
  cap?: 'none' | 'sentences' | 'words' | 'characters';
  /** Applied to every keystroke — the plate is stored upper-case. */
  transform?: (v: string) => string;
}

// Defined at module scope, not inside VehicleModal — a component defined
// inside another component's render body gets a new type identity on every
// re-render, which makes React unmount+remount its TextInput on every
// keystroke (losing all but the first typed character). See CONTRIBUTING.md
// Performance Conventions.
function F<T extends FieldValues>({ control, name, label, placeholder, keyboard, cap, transform }: FProps<T>) {
  const { field, fieldState } = useController({ control, name });
  const invalid = !!fieldState.error;
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={[s.input, invalid && s.inputError]}
        value={field.value == null ? '' : String(field.value)}
        onChangeText={v => field.onChange(transform ? transform(v) : v)}
        onBlur={field.onBlur} placeholder={placeholder}
        placeholderTextColor={colors.textFaint} keyboardType={keyboard || 'default'}
        autoCapitalize={cap || 'sentences'} />
      {invalid ? <Text style={s.fieldError}>{fieldState.error?.message}</Text> : null}
    </View>
  );
}

function VehicleModal({ visible, onClose, onSave, editing, customers }: VehicleModalProps) {
  // Three generics because `year` is a `z.coerce` field: the form holds the
  // string the input produces, the handler receives the coerced number.
  const {
    control, handleSubmit, reset,
    formState: { isSubmitting },
  } = useForm<VehicleFormValues, unknown, VehicleFormOutput>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: BLANK,
  });

  useEffect(() => {
    if (visible) {
      reset(editing ? {
        licensePlate: editing.licensePlate || '',
        make: editing.make || '',
        model: editing.model || '',
        year: editing.year ? String(editing.year) : '',
        color: editing.color || '',
        fuelType: editing.fuelType || 'petrol',
        customer: (typeof editing.customer === 'object' ? editing.customer?._id : editing.customer) || '',
      } : BLANK);
    }
  }, [visible, editing, reset]);

  const handleSave = async (values: VehicleFormOutput) => {
    try {
      const payload: Partial<Vehicle> & { customer: string; year?: number } = {
        licensePlate: values.licensePlate.toUpperCase(),
        make: values.make,
        model: values.model,
        color: values.color || '',
        fuelType: (values.fuelType || 'petrol') as FuelType,
        customer: values.customer,
        // '' means "not given" — send undefined rather than 0.
        year: values.year === '' || values.year === undefined ? undefined : Number(values.year),
      };
      await onSave(payload);
      onClose();
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to save vehicle') });
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={editing ? 'Edit Vehicle' : 'Add Vehicle'}
      maxHeight="92%"
      footer={
        <SheetActions
          onCancel={onClose}
          onConfirm={handleSubmit(handleSave)}
          confirmLabel={editing ? 'Update' : 'Add Vehicle'}
          loading={isSubmitting}
        />
      }
    >

      <Text style={s.sectionLabel}>Owner</Text>
      <Controller
        control={control}
        name="customer"
        render={({ field, fieldState }) => (
          <CustomerPicker customers={customers} value={field.value} onChange={field.onChange} error={fieldState.error?.message} />
        )}
      />

      <View style={s.divider} />

      <F control={control} name="licensePlate" label="License Plate *" placeholder="KA01AB1234"
        cap="characters" transform={v => v.toUpperCase()} />

      <View style={s.row}>
        <View style={{ flex: 1 }}><F control={control} name="make" label="Make *" placeholder="Honda, Maruti..." /></View>
        <View style={{ width: 12 }} />
        <View style={{ flex: 1 }}><F control={control} name="model" label="Model *" placeholder="City, Swift..." /></View>
      </View>

      <View style={s.row}>
        <View style={{ flex: 1 }}><F control={control} name="year" label="Year" placeholder="2024" keyboard="numeric" cap="none" /></View>
        <View style={{ width: 12 }} />
        <View style={{ flex: 1 }}><F control={control} name="color" label="Color" placeholder="White, Black..." /></View>
      </View>

      <ControlledPicker
        control={control}
        name="fuelType"
        label="Fuel Type"
        options={[
          { value: 'petrol', label: 'Petrol', color: colors.danger },
          { value: 'diesel', label: 'Diesel', color: colors.info },
          { value: 'cng', label: 'CNG', color: colors.warning },
          { value: 'electric', label: 'Electric', color: colors.success },
          { value: 'hybrid', label: 'Hybrid', color: tones.purple.fg },
        ]}
      />
    </BottomSheet>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function VehiclesScreen({ navigation }: Props) {
  const { hasRole } = useAuth();
  const { activeGarageId } = useGarage();
  const { withLoader } = useGlobalLoader();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  // One request per pause in typing, not per keystroke.
  const debouncedSearch = useDebounce(search);
  const [page, setPage] = useState(1);
  // Same guard as InvoicesScreen: onEndReached fires repeatedly while a page
  // loads, so a load-more in flight blocks the next and the page only advances
  // once its rows are in. A page-1 reset always wins and supersedes any
  // load-more still in flight.
  const inFlight = useRef(false);
  const hasMore = useRef(true);
  const reqSeq = useRef(0);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);

  const canManage = hasRole('owner', 'admin', 'service_advisor', 'receptionist');
  const canDelete = hasRole('owner', 'admin');

  const canExport = hasRole('owner', 'admin');

  // The loader covers only the download; the share sheet is the OS's own UI.
  const handleExport = useCallback(async () => {
    try {
      const uri = await withLoader(() => downloadExport('vehicles'), 'Exporting...');
      await Sharing.shareAsync(uri, { mimeType: XLSX_MIME, dialogTitle: 'Export vehicles' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to export vehicles' });
    }
  }, [withLoader]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: canExport
        ? () => <HeaderIconButton icon="download-outline" label="Export to Excel" onPress={handleExport} />
        : undefined,
    });
  }, [navigation, canExport, handleExport]);

  const fetchVehicles = useCallback(async (currentPage = 1, refresh = false) => {
    if (currentPage > 1 && inFlight.current) return;
    const seq = ++reqSeq.current;
    inFlight.current = true;
    if (refresh) setRefreshing(true);
    try {
      const { data } = await getVehicles({ search: debouncedSearch, page: currentPage, limit: 15 });
      if (seq !== reqSeq.current) return;
      hasMore.current = data.length === 15;
      setPage(currentPage);
      setVehicles(prev => currentPage === 1 ? data : [...prev, ...data]);
    } catch { Toast.show({ type: 'error', text1: 'Failed to load vehicles' }); }
    finally { if (seq === reqSeq.current) inFlight.current = false; setLoading(false); setRefreshing(false); }
  }, [debouncedSearch]);

  useEffect(() => { setPage(1); setLoading(true); fetchVehicles(1); }, [fetchVehicles, activeGarageId]);

  useEffect(() => {
    getCustomers({ limit: 500 }).then(r => setCustomers(r.data || [])).catch(() => {});
  }, [activeGarageId]);

  const handleSave = async (payload: Partial<Vehicle> & { customer: string }) => {
    if (editing) {
      await updateVehicle(editing._id, payload);
      Toast.show({ type: 'success', text1: 'Vehicle updated!' });
    } else {
      await createVehicle(payload);
      Toast.show({ type: 'success', text1: 'Vehicle added!' });
    }
    fetchVehicles(1);
  };

  const handleDelete = (v: Vehicle) => {
    Alert.alert('Delete Vehicle', `Delete ${v.licensePlate}? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: () => withLoader(async () => {
          try { await deleteVehicle(v._id); Toast.show({ type: 'success', text1: 'Vehicle deleted' }); await fetchVehicles(1); }
          catch (e) { Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to delete') }); }
        }, 'Deleting...')
      }
    ]);
  };

  // Wrapped in useCallback so FlatList doesn't get a new renderItem identity
  // on every keystroke in the search box — see CONTRIBUTING.md Performance Conventions.
  const renderItem: ListRenderItem<Vehicle> = useCallback(({ item: v }) => {
    const fuel = (v.fuelType?.toLowerCase() || 'petrol') as FuelType;
    const owner = typeof v.customer === 'object' ? v.customer : null;
    return (
      <TouchableOpacity style={s.card} activeOpacity={0.8}
        onPress={() => navigation.navigate('VehicleDetail', { id: v._id })}>
        <View style={s.cardTop}>
          <Ionicons name="car-sport-outline" size={24} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={s.plate}>{v.licensePlate}</Text>
            <Text style={s.makeModel}>{v.make} {v.model}{v.year ? ` (${v.year})` : ''}</Text>
          </View>
          <Badge label={fuel} />
        </View>
        <View style={s.cardFooter}>
          <View style={s.metaRow}>
            <Ionicons name="person-outline" size={13} color={colors.textFaint} />
            <Text style={s.metaText}>{owner?.name || 'No owner'}</Text>
          </View>
          {v.color && <View style={s.metaRow}><Ionicons name="color-palette-outline" size={13} color={colors.textFaint} /><Text style={s.metaText}>{v.color}</Text></View>}
          {canManage && (
            <View style={s.actionGroup}>
              <IconButton icon="pencil-outline" label="Edit vehicle" onPress={() => { setEditing(v); setModalVisible(true); }} />
              {canDelete && (
                <IconButton icon="trash-outline" label="Delete vehicle" tone="danger" onPress={() => handleDelete(v)} />
              )}
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, canManage, canDelete]);

  const keyExtractor = useCallback((item: Vehicle) => item._id, []);

  return (
    <ResponsiveScreen>
    <View style={s.container}>
      <SearchBox containerStyle={s.searchBox} placeholder="Search plate, make, model or customer..." value={search} onChangeText={setSearch} />

      {loading ? (
        <View style={s.loading}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList data={vehicles} keyExtractor={keyExtractor} renderItem={renderItem}
          contentContainerStyle={s.list} refreshing={refreshing}
          onRefresh={() => { setPage(1); fetchVehicles(1, true); }}
          onEndReached={() => { if (hasMore.current && !inFlight.current) fetchVehicles(page + 1); }}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            <EmptyState icon="car-outline" title="No Vehicles Found" message={search ? 'Try a different search' : 'Add your first vehicle'} />
          }
        />
      )}

      {canManage && (
        <Fab label="Add vehicle" onPress={() => { setEditing(null); setModalVisible(true); }} testID="add-vehicle-fab" />
      )}

      <VehicleModal visible={modalVisible} onClose={() => setModalVisible(false)}
        onSave={handleSave} editing={editing} customers={customers} />
    </View>
    </ResponsiveScreen>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  searchBox: { margin: 16, marginBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: FAB_CLEARANCE },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  plate: { fontFamily: fonts.display, fontSize: 17, fontWeight: '700', letterSpacing: 0.3, color: colors.textPrimary },
  makeModel: { fontSize: 14, color: colors.textMuted, marginTop: 1 },
  divider: { height: 1, backgroundColor: colors.border, marginTop: 8, marginBottom: 16 },
  cardFooter: { 
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, minHeight: 48, paddingLeft: 14, paddingRight: 6,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, color: colors.textMuted },
  actionGroup: { flexDirection: 'row', gap: 6, marginLeft: 'auto' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  // Modal
  sectionLabel: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  field: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  input: { height: 48, paddingHorizontal: 14, fontSize: 15, color: colors.textPrimary, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  inputError: { borderColor: colors.danger },
  fieldError: { fontSize: 13, color: colors.danger, marginTop: 5 },

  row: { flexDirection: 'row' },
  // Customer picker
  searchRow: { marginBottom: 8 },
  customerList: { maxHeight: 176, borderWidth: 1, borderColor: colors.border, marginBottom: 8 },
  customerOption: { paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  customerSelected: { backgroundColor: colors.surfaceMuted },
  customerOptionName: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  customerOptionPhone: { fontSize: 13, color: colors.textMuted },
  noCustomer: { padding: 12, textAlign: 'center', color: colors.textFaint, fontSize: 13 },
  selectedChip: { 
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8,
    backgroundColor: tones.success.bg, borderWidth: 1, borderColor: tones.success.edge,
  },
  selectedChipText: { flex: 1, fontSize: 14, fontWeight: '500', color: tones.success.fg },
});
