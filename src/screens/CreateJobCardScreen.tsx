import React, { useState, useEffect, ComponentProps } from 'react';
import { useGarage } from '../context/GarageContext';
import { formatDate as fmtDate } from '../utils/format';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform,
  KeyboardTypeOptions
} from 'react-native';
import { Text, TextInput } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet from '../components/BottomSheet';
import Toast from 'react-native-toast-message';
import { getCustomers, createCustomer } from '../api/customerService';
import { getVehicles, createVehicle } from '../api/vehicleService';
import { getMechanics, getAdvisors } from '../api/userService';
import { createJobCard } from '../api/jobCardService';
import BottomSheetPicker from '../components/BottomSheetPicker';
import CalendarModal from '../components/CalendarModal';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Card from '../components/Card';
import IconButton from '../components/IconButton';
import ScreenHeader from '../components/ScreenHeader';
import SearchBox from '../components/SearchBox';
import Segmented from '../components/Segmented';
import Steps from '../components/Steps';
import ResponsiveScreen from '../components/ResponsiveScreen';
import type { RootStackScreenProps } from '../types/navigation';
import type { Customer, Vehicle, User, FuelType, ServiceType, ComplaintPriority } from '../types/models';
import { customerSchema, vehicleSchema } from '../utils/validation';
import { getErrorMessage } from '../utils/errors';
import { colors, fonts, type Tone, tones } from '../theme';

type Props = RootStackScreenProps<'CreateJobCard'>;
type IconName = ComponentProps<typeof Ionicons>['name'];

// ─── Search + Select Modal ────────────────────────────────────────────────────
interface SearchModalProps<T extends { _id: string }> {
  visible: boolean;
  onClose: () => void;
  title: string;
  items: T[];
  onSelect: (item: T) => void;
  renderItem: (item: T) => React.ReactNode;
  searchKeys: (keyof T)[];
}

function SearchModal<T extends { _id: string }>({ visible, onClose, title, items, onSelect, renderItem, searchKeys }: SearchModalProps<T>) {
  const [q, setQ] = useState('');
  const filtered = items.filter(i => searchKeys.some(k => String(i[k] || '').toLowerCase().includes(q.toLowerCase())));
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} maxHeight="80%" bodyStyle={ms.list}>
      <SearchBox containerStyle={ms.searchRow} value={q} onChangeText={setQ} placeholder="Search..." autoFocus />
      {filtered.slice(0, 50).map(item => (
        <TouchableOpacity key={item._id} style={ms.option} onPress={() => { onSelect(item); onClose(); setQ(''); }}>
          {renderItem(item)}
        </TouchableOpacity>
      ))}
      {filtered.length === 0 && <Text style={ms.empty}>No results found</Text>}
    </BottomSheet>
  );
}

const ms = StyleSheet.create({
  searchRow: { marginBottom: 8 },
  list: { padding: 20, paddingBottom: 32 },
  option: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 32, fontSize: 14 },
});

// ─── Shared form field ────────────────────────────────────────────────────────
interface FProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboard?: KeyboardTypeOptions;
  cap?: 'none' | 'sentences' | 'words' | 'characters';
  required?: boolean;
}

function F({ label, value, onChange, placeholder, keyboard, cap, required }: FProps) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}{required ? ' *' : ''}</Text>
      <TextInput style={s.input} value={value} onChangeText={onChange} placeholder={placeholder}
        placeholderTextColor={colors.textFaint} keyboardType={keyboard || 'default'}
        autoCapitalize={cap || 'sentences'} />
    </View>
  );
}

// ─── Selected card display ────────────────────────────────────────────────────
interface SelectedCardProps {
  icon: IconName;
  title: string;
  subtitle?: string;
  onClear: () => void;
}

function SelectedCard({ icon, title, subtitle, onClear }: SelectedCardProps) {
  return (
    <View style={s.selectedCard}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={s.selectedTitle}>{title}</Text>
        {subtitle ? <Text style={s.selectedSub}>{subtitle}</Text> : null}
      </View>
      <IconButton icon="close" label={`Clear ${title}`} onPress={onClear} />
    </View>
  );
}

interface ComplaintDraft {
  description: string;
  priority: ComplaintPriority;
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function CreateJobCardScreen({ navigation }: Props) {
  const { locale } = useGarage();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Data lists
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [mechanics, setMechanics] = useState<User[]>([]);
  const [advisors, setAdvisors] = useState<User[]>([]);

  // Search modals
  const [showCustModal, setShowCustModal] = useState(false);
  const [showVehModal, setShowVehModal] = useState(false);

  // Customer
  const [custTab, setCustTab] = useState(0); // 0=existing, 1=new
  const [selCustomer, setSelCustomer] = useState<Customer | null>(null);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustPlace, setNewCustPlace] = useState('');
  const [newCustCity, setNewCustCity] = useState('');

  // Vehicle
  const [vehTab, setVehTab] = useState(0); // 0=existing, 1=new
  const [selVehicle, setSelVehicle] = useState<Vehicle | null>(null);
  const [newPlate, setNewPlate] = useState('');
  const [newMake, setNewMake] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newYear, setNewYear] = useState('');
  const [newFuel, setNewFuel] = useState<FuelType>('petrol');

  // Work details
  const [serviceType, setServiceType] = useState<ServiceType>('service');
  const [advisorId, setAdvisorId] = useState('');
  const [mechanicId, setMechanicId] = useState('');
  // Multiple complaints — same shape as the web app
  const [complaints, setComplaints] = useState<ComplaintDraft[]>([{ description: '', priority: 'medium' }]);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [odometerAtIntake, setOdometerAtIntake] = useState('');
  // The first thing wrong with the current step, or null. Cleared whenever a
  // step is passed, so a stale message never sits under a fixed form.
  const [stepError, setStepError] = useState<string | null>(null);
  const [internalNotes, setInternalNotes] = useState('');

  useEffect(() => {
    getCustomers({ limit: 500 }).then(r => setCustomers(r.data || [])).catch(() => {});
    getVehicles({ limit: 500 }).then(r => setVehicles(r.data || [])).catch(() => {});
    getMechanics().then(setMechanics).catch(() => {});
    getAdvisors().then(setAdvisors).catch(() => {});
  }, []);

  // When customer changes in existing mode, filter vehicles by that customer
  const customerVehicles = selCustomer
    ? vehicles.filter(v => (typeof v.customer === 'object' ? v.customer?._id : v.customer) === selCustomer._id)
    : vehicles;
  // ── Complaint helpers ──
  const addComplaint = () =>
    setComplaints(prev => [...prev, { description: '', priority: 'medium' }]);

  const removeComplaint = (index: number) =>
    setComplaints(prev => prev.filter((_, i) => i !== index));

  const updateComplaint = (index: number, field: keyof ComplaintDraft, value: string) =>
    setComplaints(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });

  const PRIORITY_OPTIONS: { value: ComplaintPriority; label: string; tone: Tone }[] = [
    { value: 'low',    label: 'Low',    tone: 'success' },
    { value: 'medium', label: 'Medium', tone: 'warning' },
    { value: 'high',   label: 'High',   tone: 'danger' },
    { value: 'urgent', label: 'Urgent', tone: 'purple' },
  ];

  // ── Step validation ──
  //
  // This is a wizard, not a single form: each step gates a button rather than
  // submitting, so instead of react-hook-form it runs the same zod schemas
  // through `safeParse`. The rules stay in `utils/validation.ts` with every
  // other form and are not re-written by hand here.
  //
  // Each gate returns *why* it failed. The message renders above the button
  // rather than as a toast: a toast about a field is gone before the user has
  // scrolled back to it.

  const step1Problem = (): string | null => {
    if (custTab === 0) {
      if (!selCustomer) return 'Select a customer';
    } else {
      const r = customerSchema(locale).safeParse({
        name: newCustName, phone: newCustPhone, email: newCustEmail, notes: '',
        address: { street: newCustPlace, city: newCustCity, state: '', pincode: '' },
      });
      if (!r.success) return r.error.issues[0].message;
    }
    if (vehTab === 0) {
      if (!selVehicle) return 'Select a vehicle';
    } else {
      // `customer` is resolved at submit time, so satisfy it here.
      const r = vehicleSchema.safeParse({
        licensePlate: newPlate, make: newMake, model: newModel,
        year: newYear, color: '', fuelType: newFuel, customer: 'pending',
      });
      if (!r.success) return r.error.issues[0].message;
    }
    return null;
  };

  const step2Problem = (): string | null => {
    if (!advisorId) return 'Assign a service advisor';
    if (!odometerAtIntake.trim()) return 'Enter the odometer reading at intake';
    if (!/^\d+$/.test(odometerAtIntake.trim())) return 'Odometer must be a whole number';
    if (!complaints.some(c => c.description.trim())) return 'Add at least one complaint';
    return null;
  };

  const handleNext = () => {
    const problem = step1Problem();
    if (problem) { setStepError(problem); return; }
    setStepError(null);
    setStep(2);
  };

  const handleSubmit = async () => {
    const problem = step2Problem();
    if (problem) { setStepError(problem); return; }
    setStepError(null);
    const validComplaints = complaints.filter(c => c.description.trim());

    setLoading(true);
    try {
      let customerId: string, vehicleId: string;

      if (custTab === 0) {
        customerId = selCustomer!._id;
      } else {
        const { data } = await createCustomer({
          name: newCustName.trim(), phone: newCustPhone.trim(), email: newCustEmail.trim(),
          address: { street: newCustPlace.trim(), city: newCustCity.trim() }
        });
        customerId = data._id;
      }

      if (vehTab === 0) {
        vehicleId = selVehicle!._id;
      } else {
        const vp: Partial<Vehicle> & { customer: string } = {
          licensePlate: newPlate.trim().toUpperCase(), make: newMake.trim(), model: newModel.trim(),
          customer: customerId, fuelType: newFuel,
          year: newYear ? parseInt(newYear, 10) : undefined,
        };
        const { data } = await createVehicle(vp);
        vehicleId = data._id;
      }

      await createJobCard({
        serviceType,
        vehicle: vehicleId,
        customer: customerId,
        assignedAdvisor: advisorId || undefined,
        assignedMechanic: mechanicId || undefined,
        complaints: validComplaints,
        odometerAtIntake: odometerAtIntake ? parseInt(odometerAtIntake, 10) : undefined,
        expectedDeliveryDate: expectedDeliveryDate ? expectedDeliveryDate.toISOString() : undefined,
        internalNotes: internalNotes.trim() || undefined,
      });

      Toast.show({ type: 'success', text1: 'Job Card Created!' });
      navigation.goBack();
    } catch (e) {
      // Split across text1/text2 — the toast renders text1 on a single line,
      // which would truncate longer server messages (e.g. the "vehicle already
      // has an open job card (JC-…)" one, hiding the job card number).
      Toast.show({
        type: 'error',
        text1: 'Could not create job card',
        text2: getErrorMessage(e, 'Please try again'),
        visibilityTime: 5000,
      });
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ResponsiveScreen>
      <View style={s.container}>
        <ScreenHeader title="New Job Card" backIcon="close" onBack={() => navigation.goBack()} />
        <View style={s.steps}>
          <Steps labels={['Customer & Vehicle', 'Work Details']} current={step} />
        </View>

        <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent} keyboardShouldPersistTaps="handled">
          {step === 1 ? (
            <>
              {/* ── CUSTOMER ── */}
              <Card title="Customer" icon="person-outline">
                <View style={s.toggle}>
                  <Segmented value={custTab} onChange={t => { setCustTab(t); setSelCustomer(null); }} options={[{ value: 0, label: 'Existing Customer' }, { value: 1, label: 'New Customer' }]} />
                </View>

                {custTab === 0 ? (
                  selCustomer ? (
                    <SelectedCard icon="person" title={selCustomer.name} subtitle={selCustomer.phone} onClear={() => setSelCustomer(null)} />
                  ) : (
                    <TouchableOpacity style={s.selectBtn} onPress={() => setShowCustModal(true)}>
                      <Ionicons name="search" size={18} color={colors.primary} />
                      <Text style={s.selectBtnText}>Search & select customer...</Text>
                    </TouchableOpacity>
                  )
                ) : (
                  <>
                    <F label="Full Name" value={newCustName} onChange={setNewCustName} placeholder="John Doe" required />
                    <F label="Phone" value={newCustPhone} onChange={setNewCustPhone} placeholder="9876543210" keyboard="phone-pad" cap="none" required />
                    <F label="Email" value={newCustEmail} onChange={setNewCustEmail} placeholder="email@example.com (optional)" keyboard="email-address" cap="none" />
                    <F label="Place" value={newCustPlace} onChange={setNewCustPlace} placeholder="Area / locality (optional)" />
                    <F label="City" value={newCustCity} onChange={setNewCustCity} placeholder="City (optional)" />
                  </>
                )}
              </Card>

              {/* ── VEHICLE ── */}
              <Card title="Vehicle" icon="car-outline">
                <View style={s.toggle}>
                  <Segmented value={vehTab} onChange={t => { setVehTab(t); setSelVehicle(null); }} options={[{ value: 0, label: 'Existing Vehicle' }, { value: 1, label: 'New Vehicle' }]} />
                </View>

                {vehTab === 0 ? (
                  selVehicle ? (
                    <SelectedCard icon="car-sport" title={selVehicle.licensePlate} subtitle={`${selVehicle.make} ${selVehicle.model}`} onClear={() => setSelVehicle(null)} />
                  ) : (
                    <TouchableOpacity style={s.selectBtn} onPress={() => setShowVehModal(true)}>
                      <Ionicons name="search" size={18} color={colors.primary} />
                      <Text style={s.selectBtnText}>
                        {selCustomer ? `Search vehicles for ${selCustomer.name}...` : 'Search & select vehicle...'}
                      </Text>
                    </TouchableOpacity>
                  )
                ) : (
                  <>
                    <F label="License Plate" value={newPlate} onChange={v => setNewPlate(v.toUpperCase())} placeholder="KA01AB1234" cap="characters" required />
                    <View style={s.rowFields}>
                      <View style={{ flex: 1 }}><F label="Make" value={newMake} onChange={setNewMake} placeholder="Honda" required /></View>
                      <View style={{ width: 12 }} />
                      <View style={{ flex: 1 }}><F label="Model" value={newModel} onChange={setNewModel} placeholder="City" required /></View>
                    </View>
                    <View style={s.rowFields}>
                      <View style={{ flex: 1 }}><F label="Year" value={newYear} onChange={setNewYear} placeholder="2024" keyboard="numeric" cap="none" /></View>
                      <View style={{ width: 12 }} />
                      <View style={{ flex: 1 }}>
                        <BottomSheetPicker
                          label="Fuel Type"
                          options={[
                            { value: 'petrol', label: 'Petrol' },
                            { value: 'diesel', label: 'Diesel' },
                            { value: 'cng', label: 'CNG' },
                            { value: 'electric', label: 'Electric' },
                            { value: 'hybrid', label: 'Hybrid' },
                          ]}
                          selectedValue={newFuel}
                          onValueChange={v => setNewFuel(v as FuelType)}
                        />
                      </View>
                    </View>
                  </>
                )}
              </Card>

              {stepError ? <Text style={s.stepError}>{stepError}</Text> : null}
              <Button label="Next: Work Details" iconRight="arrow-forward" onPress={handleNext} />
            </>
          ) : (
            <>
              {/* ── WORK DETAILS ── */}
              <Card title="Service Details" icon="construct-outline">

                <BottomSheetPicker
                  label="Service Type"
                  required
                  options={[
                    { value: 'service', label: 'Periodic Service', icon: 'build-outline', color: colors.primary },
                    { value: 'repair',  label: 'General Repair',   icon: 'construct-outline', color: colors.warning },
                    { value: 'accident', label: 'Accident Repair', icon: 'warning-outline', color: colors.danger },
                  ]}
                  selectedValue={serviceType}
                  onValueChange={v => setServiceType(v as ServiceType)}
                />

                <View style={{ height: 14 }} />
                <BottomSheetPicker
                  label="Service Advisor"
                  required
                  searchable
                  placeholder="Select advisor..."
                  options={advisors.map(a => ({ value: a._id, label: a.name, icon: 'person-outline' as const }))}
                  selectedValue={advisorId}
                  onValueChange={setAdvisorId}
                />

                <View style={{ height: 14 }} />
                <BottomSheetPicker
                  label="Assign Mechanic (Optional)"
                  searchable
                  placeholder="Unassigned"
                  options={mechanics.map(m => ({ value: m._id, label: m.name, icon: 'hammer-outline' as const }))}
                  selectedValue={mechanicId}
                  onValueChange={setMechanicId}
                />

                {/* Odometer + Expected Delivery Date */}
                <View style={[s.rowFields, { marginTop: 14 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>Odometer (km) *</Text>
                    <TextInput
                      style={s.input}
                      value={odometerAtIntake}
                      // Digits only, hard-capped at 7 (9,999,999 km is beyond
                      // any real vehicle). Guards against pasted junk, decimal
                      // separators that `numeric` keyboards allow, and runaway
                      // values from repeated re-entry after a failed submit.
                      onChangeText={t => setOdometerAtIntake(t.replace(/[^0-9]/g, '').slice(0, 7))}
                      keyboardType="number-pad"
                      maxLength={7}
                      placeholder="e.g. 42000"
                      placeholderTextColor={colors.textFaint}
                    />
                  </View>
                  <View style={{ width: 12 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>Expected Delivery</Text>
                    <TouchableOpacity
                      style={[s.input, s.dateTrigger]}
                      onPress={() => setShowDatePicker(true)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="calendar-outline" size={16} color={expectedDeliveryDate ? colors.textStrong : colors.textFaint} />
                      <Text style={{ fontSize: 14, color: expectedDeliveryDate ? colors.textStrong : colors.textFaint, flex: 1 }}>
                        {expectedDeliveryDate
                          ? fmtDate(expectedDeliveryDate, locale, { day: '2-digit', month: 'short', year: 'numeric' })
                          : 'Select date'}
                      </Text>
                      {expectedDeliveryDate && (
                        <TouchableOpacity onPress={() => setExpectedDeliveryDate(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <Ionicons name="close-circle" size={16} color={colors.textFaint} />
                        </TouchableOpacity>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>

              {/* ── Custom Date Picker Modal ── */}
              <CalendarModal
                visible={showDatePicker}
                selected={expectedDeliveryDate}
                disable="past"
                onSelect={(d) => { setExpectedDeliveryDate(d); setShowDatePicker(false); }}
                onClose={() => setShowDatePicker(false)}
              />

              {/* ── COMPLAINTS ── */}
              <Card
                title="Customer Complaints *"
                icon="alert-circle-outline"
                action={<Button label="Add" icon="add" variant="secondary" size="sm" onPress={addComplaint} />}
              >

                {complaints.map((c, i) => {
                  const cfg = PRIORITY_OPTIONS.find(p => p.value === c.priority) || PRIORITY_OPTIONS[1];
                  return (
                    <View key={i} style={s.complaintCard}>
                      <View style={s.complaintTop}>
                        <Text style={s.complaintNum}>#{i + 1}</Text>
                        {/* Priority cycle button */}
                        <TouchableOpacity
                          style={s.priorityBtn}
                          onPress={() => {
                            const idx = PRIORITY_OPTIONS.findIndex(p => p.value === c.priority);
                            const next = PRIORITY_OPTIONS[(idx + 1) % PRIORITY_OPTIONS.length];
                            updateComplaint(i, 'priority', next.value);
                          }}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={`Priority: ${cfg.label}. Tap to change`}
                        >
                          <Badge label={cfg.label} tone={cfg.tone} />
                          <Ionicons name="swap-horizontal" size={14} color={colors.textMuted} />
                        </TouchableOpacity>
                        {complaints.length > 1 && (
                          <View style={s.removeComplaint}>
                            <IconButton icon="trash-outline" label={`Remove complaint ${i + 1}`} tone="danger" onPress={() => removeComplaint(i)} />
                          </View>
                        )}
                      </View>
                      <TextInput
                        style={[s.input, s.textArea]}
                        value={c.description}
                        onChangeText={v => updateComplaint(i, 'description', v)}
                        multiline
                        placeholder="Describe the complaint or service needed..."
                        placeholderTextColor={colors.textFaint}
                      />
                    </View>
                  );
                })}
              </Card>

              {/* ── INTERNAL NOTES ── */}
              <Card title="Internal Notes" icon="document-text-outline">
                <TextInput
                  style={[s.input, s.textArea]}
                  value={internalNotes}
                  onChangeText={setInternalNotes}
                  multiline
                  placeholder="Any internal instructions or notes (not visible to customer)..."
                  placeholderTextColor={colors.textFaint}
                />
              </Card>

              {/* Summary */}
              <Card title="Summary">
                <View style={s.summaryRow}>
                  <Ionicons name="person-outline" size={15} color={colors.textMuted} />
                  <Text style={s.summaryText}>{custTab === 0 ? selCustomer?.name : (newCustName || '—')}</Text>
                </View>
                <View style={s.summaryRow}>
                  <Ionicons name="car-outline" size={15} color={colors.textMuted} />
                  <Text style={s.summaryText}>{vehTab === 0 ? `${selVehicle?.licensePlate}, ${selVehicle?.make} ${selVehicle?.model}` : ((newPlate || newMake || newModel) ? `${newPlate}, ${newMake} ${newModel}` : '—')}</Text>
                </View>
              </Card>

              {stepError ? <Text style={s.stepError}>{stepError}</Text> : null}
              <View style={s.btnRow}>
                <Button label="Back" icon="arrow-back" variant="secondary" onPress={() => setStep(1)} />
                <Button label="Create Job Card" icon="checkmark" onPress={handleSubmit} loading={loading} style={s.submit} />
              </View>
            </>
          )}
        </ScrollView>

        {/* Search Modals */}
        <SearchModal<Customer>
          visible={showCustModal}
          onClose={() => setShowCustModal(false)}
          title="Select Customer"
          items={customers}
          searchKeys={['name', 'phone']}
          onSelect={c => { setSelCustomer(c); setSelVehicle(null); }}
          renderItem={c => (
            <>
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textPrimary }}>{c.name}</Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 2 }}>{c.phone}{c.email ? `, ${c.email}` : ''}</Text>
            </>
          )}
        />
        <SearchModal<Vehicle>
          visible={showVehModal}
          onClose={() => setShowVehModal(false)}
          title="Select Vehicle"
          items={customerVehicles}
          searchKeys={['licensePlate', 'make', 'model']}
          onSelect={v => setSelVehicle(v)}
          renderItem={v => (
            <>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.textPrimary, letterSpacing: 0.5 }}>{v.licensePlate}</Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 2 }}>
                {v.make} {v.model}{v.year ? ` (${v.year})` : ''}{typeof v.customer === 'object' && v.customer?.name ? `, ${v.customer.name}` : ''}
              </Text>
            </>
          )}
        />
      </View>
      </ResponsiveScreen>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  steps: { paddingHorizontal: 16, paddingVertical: 14, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },
  toggle: { marginBottom: 16 },
  selectBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong,
  },
  selectBtnText: { flex: 1, fontSize: 15, color: colors.textFaint },
  selectedCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: 4, paddingVertical: 8,
    backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border,
  },
  selectedTitle: { fontFamily: fonts.display, fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  selectedSub: { fontSize: 14, color: colors.textMuted },
  // Form
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  input: {
    height: 48, paddingHorizontal: 14, fontSize: 15, color: colors.textPrimary,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong,
  },
  textArea: { height: 88, paddingTop: 12, textAlignVertical: 'top' },
  rowFields: { flexDirection: 'row' },
  dateTrigger: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepError: { fontSize: 14, color: tones.danger.fg, marginBottom: 12, textAlign: 'center' },
  // Complaints
  complaintCard: { paddingBottom: 14 },
  complaintTop: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, marginBottom: 4 },
  complaintNum: { fontFamily: fonts.display, fontSize: 14, fontWeight: '700', color: colors.textMuted, minWidth: 22 },
  priorityBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  removeComplaint: { marginLeft: 'auto' },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  summaryText: { flex: 1, fontSize: 14, color: colors.textSecondary },
  btnRow: { flexDirection: 'row', gap: 10 },
  submit: { flex: 1 },
});
