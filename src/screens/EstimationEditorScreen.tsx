import React, { useState, useEffect } from 'react';
import { useGarage } from '../context/GarageContext';
import { formatMoney } from '../utils/format';
import {
  View, StyleSheet, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, Alert
} from 'react-native';
import { Text, TextInput } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { getJobCard, saveJobCardEstimation } from '../api/jobCardService';
import { getGarage } from '../api/garageService';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import ScreenHeader from '../components/ScreenHeader';
import SummaryPanel from '../components/SummaryPanel';
import ResponsiveScreen from '../components/ResponsiveScreen';
import type { RootStackScreenProps } from '../types/navigation';
import type { JobCard } from '../types/models';
import { estimationSchema, describeEstimationIssue } from '../utils/validation';
import { getErrorMessage } from '../utils/errors';
import { colors, fonts, tones } from '../theme';

type Props = RootStackScreenProps<'EstimationEditor'>;

interface PartDraft {
  partName: string;
  quantity: string;
  unitPrice: string;
}

interface LaborDraft {
  description: string;
  hours: string;
  ratePerHour: string;
}

export default function EstimationEditorScreen({ route, navigation }: Props) {
  const { locale, activeGarage } = useGarage();
  const money = (n?: number) => formatMoney(n, locale);
  const { id } = route.params;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [jobCard, setJobCard] = useState<JobCard | null>(null);

  const [parts, setParts] = useState<PartDraft[]>([]);
  const [labor, setLabor] = useState<LaborDraft[]>([]);
  const [discount, setDiscount] = useState('0');
  const [taxRate, setTaxRate] = useState('0');
  // The first thing wrong with the estimation, shown next to Save.
  const [estimationError, setEstimationError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      const jcRes = await getJobCard(id);
      const jc = jcRes.data;
      setJobCard(jc);

      // The estimation subdocument's taxRate always defaults to 18 in the
      // schema, so it can't distinguish "never filled in" from "actually
      // 18" — treat an estimation with no parts/labor yet as new and seed
      // its tax rate from the garage's configured default instead.
      //
      // The last-resort value is 0, never 18: on a garage in a country with a
      // different rate (or none), quietly seeding India's rate puts a wrong
      // tax line on a quote the customer is about to approve.
      const isNewEstimation = !jc.estimation?.parts?.length && !jc.estimation?.labor?.length;
      let defaultTaxRate = activeGarage?.settings?.taxRate ?? 0;
      if (isNewEstimation) {
        try {
          const garageRes = await getGarage();
          defaultTaxRate = garageRes.data.settings?.taxRate ?? defaultTaxRate;
        } catch { /* keep whatever the garage context already gave us */ }
      }

      // Populate from existing estimation
      if (jc.estimation) {
        setParts((jc.estimation.parts || []).map(p => ({
          partName: p.partName || '',
          quantity: String(p.quantity || 1),
          unitPrice: String(p.unitPrice || 0),
        })));
        setLabor((jc.estimation.labor || []).map(l => ({
          description: l.description || '',
          hours: String(l.hours || 1),
          ratePerHour: String(l.ratePerHour || 500),
        })));
        setDiscount(String(jc.estimation.discount || 0));
        setTaxRate(String(isNewEstimation ? defaultTaxRate : (jc.estimation.taxRate ?? defaultTaxRate)));
      }
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to load job card' });
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Parts handlers ──
  const addPart = () => {
    setParts([...parts, { partName: '', quantity: '1', unitPrice: '0' }]);
  };

  const updatePart = (index: number, field: keyof PartDraft, value: string) => {
    const updated = [...parts];
    updated[index] = { ...updated[index], [field]: value };
    setParts(updated);
  };

  const removePart = (index: number) => {
    Alert.alert('Remove Part', 'Delete this part from the estimation?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => setParts(parts.filter((_, i) => i !== index)) }
    ]);
  };

  // ── Labor handlers ──
  const addLabor = () => {
    // Seeded from the garage's configured rate, not a hardcoded ₹500.
    setLabor([...labor, { description: '', hours: '1', ratePerHour: String(activeGarage?.settings?.laborRatePerHour ?? 0) }]);
  };

  const updateLabor = (index: number, field: keyof LaborDraft, value: string) => {
    const updated = [...labor];
    updated[index] = { ...updated[index], [field]: value };
    setLabor(updated);
  };

  const removeLabor = (index: number) => {
    Alert.alert('Remove Labor', 'Delete this labor item?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => setLabor(labor.filter((_, i) => i !== index)) }
    ]);
  };

  // ── Totals calculation ──
  // Mirrors backend/usecases/jobCardUsecase.ts, which is the source of truth —
  // this is only a live preview. The 2dp rounding matters: without it a
  // fractional total previews as one value and saves as another a cent away,
  // which gets reported as a bug. Keep all three in step (web's equivalent is
  // JobCardDetail.tsx's calculateTotals).
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const partsTotal = parts.reduce((sum, p) => sum + (parseFloat(p.quantity) || 0) * (parseFloat(p.unitPrice) || 0), 0);
  const laborTotal = labor.reduce((sum, l) => sum + (parseFloat(l.hours) || 0) * (parseFloat(l.ratePerHour) || 0), 0);
  const subtotal = partsTotal + laborTotal;
  const disc = parseFloat(discount) || 0;
  const tax = parseFloat(taxRate) || 0;
  const taxAmount = round2(((subtotal - disc) * tax) / 100);
  const grandTotal = round2(subtotal - disc + ((subtotal - disc) * tax) / 100);

  // ── Save ──
  const handleSave = async () => {
    const payload = {
      parts: parts.map(p => ({
        partName: p.partName,
        quantity: parseFloat(p.quantity) || 0,
        unitPrice: parseFloat(p.unitPrice) || 0,
        // No inventoryItem — manual entry mode
      })),
      labor: labor.map(l => ({
        description: l.description,
        hours: parseFloat(l.hours) || 0,
        ratePerHour: parseFloat(l.ratePerHour) || 0,
      })),
      discount: disc,
      taxRate: tax,
    };

    // Validated against the same schema the web editor uses, on the payload
    // rather than the drafts — the numbers here are already coerced. The
    // message names the offending row ("Part 2: ..."), which a toast could not
    // usefully do because it disappears before the user scrolls to it.
    const parsed = estimationSchema.safeParse(payload);
    if (!parsed.success) {
      setEstimationError(describeEstimationIssue(parsed.error.issues[0]));
      return;
    }
    setEstimationError(null);

    setSaving(true);
    try {
      await saveJobCardEstimation(id, payload);
      Toast.show({ type: 'success', text1: 'Estimation saved!' });
      navigation.goBack();
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to save estimation') });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ResponsiveScreen>
        <View style={s.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </ResponsiveScreen>
    );
  }

  const fmt = (n: number) => money(n);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ResponsiveScreen>
      <View style={s.container}>
        <ScreenHeader
          title="Edit Estimation"
          subtitle={jobCard?.jobCardNumber}
          backIcon="close"
          onBack={() => navigation.goBack()}
          action={<Button label="Save" size="sm" onPress={handleSave} loading={saving} />}
        />

        <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent} keyboardShouldPersistTaps="handled">

          {/* ── PARTS SECTION ── */}
          <View style={s.sectionHeader}>
            <Ionicons name="cube-outline" size={18} color={colors.primary} />
            <Text style={s.sectionTitle}>Parts</Text>
            <Button label="Add Part" icon="add" variant="secondary" size="sm" onPress={addPart} />
          </View>

          {parts.length === 0 && (
            <View style={s.itemCard}><EmptyState icon="cube-outline" title="No parts added yet" /></View>
          )}

          {parts.map((part, i) => (
            <View key={i} style={s.itemCard}>
              {/* Manual part name entry */}
              <View style={s.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Part Name</Text>
                  <TextInput
                    style={s.input}
                    value={part.partName}
                    onChangeText={v => updatePart(i, 'partName', v)}
                    placeholder="e.g. Engine Oil Filter, Brake Pad..."
                    placeholderTextColor={colors.textFaint}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              <View style={s.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Qty</Text>
                  <TextInput
                    style={s.input}
                    value={part.quantity}
                    onChangeText={v => updatePart(i, 'quantity', v)}
                    keyboardType="numeric"
                    placeholder="1"
                    placeholderTextColor={colors.textFaint}
                  />
                </View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Unit Price ({locale.currency})</Text>
                  <TextInput
                    style={s.input}
                    value={part.unitPrice}
                    onChangeText={v => updatePart(i, 'unitPrice', v)}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={colors.textFaint}
                  />
                </View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                  <Text style={s.fieldLabel}>Total</Text>
                  <View style={s.totalBox}>
                    <Text style={s.totalText} numberOfLines={1} adjustsFontSizeToFit>{fmt((parseFloat(part.quantity) || 0) * (parseFloat(part.unitPrice) || 0))}</Text>
                  </View>
                </View>
              </View>

              <View style={s.removeRow}>
                <Button label="Remove" icon="trash-outline" variant="ghost" size="sm" onPress={() => removePart(i)} />
              </View>
            </View>
          ))}

          {/* ── LABOR SECTION ── */}
          <View style={[s.sectionHeader, { marginTop: 24 }]}>
            <Ionicons name="construct-outline" size={18} color={colors.primary} />
            <Text style={s.sectionTitle}>Labor</Text>
            <Button label="Add Labor" icon="add" variant="secondary" size="sm" onPress={addLabor} />
          </View>

          {labor.length === 0 && (
            <View style={s.itemCard}><EmptyState icon="construct-outline" title="No labor items added yet" /></View>
          )}

          {labor.map((l, i) => (
            <View key={i} style={s.itemCard}>
              <View style={s.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Description</Text>
                  <TextInput
                    style={s.input}
                    value={l.description}
                    onChangeText={v => updateLabor(i, 'description', v)}
                    placeholder="Labor description"
                    placeholderTextColor={colors.textFaint}
                  />
                </View>
              </View>

              <View style={s.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Hours</Text>
                  <TextInput
                    style={s.input}
                    value={l.hours}
                    onChangeText={v => updateLabor(i, 'hours', v)}
                    keyboardType="numeric"
                    placeholder="1"
                    placeholderTextColor={colors.textFaint}
                  />
                </View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Rate/Hr ({locale.currency})</Text>
                  <TextInput
                    style={s.input}
                    value={l.ratePerHour}
                    onChangeText={v => updateLabor(i, 'ratePerHour', v)}
                    keyboardType="numeric"
                    placeholder="500"
                    placeholderTextColor={colors.textFaint}
                  />
                </View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                  <Text style={s.fieldLabel}>Total</Text>
                  <View style={s.totalBox}>
                    <Text style={s.totalText} numberOfLines={1} adjustsFontSizeToFit>{fmt((parseFloat(l.hours) || 0) * (parseFloat(l.ratePerHour) || 0))}</Text>
                  </View>
                </View>
              </View>

              <View style={s.removeRow}>
                <Button label="Remove" icon="trash-outline" variant="ghost" size="sm" onPress={() => removeLabor(i)} />
              </View>
            </View>
          ))}

          {/* ── DISCOUNT & TAX ── */}
          <View style={[s.sectionHeader, { marginTop: 24 }]}>
            <Ionicons name="calculator-outline" size={18} color={colors.primary} />
            <Text style={s.sectionTitle}>Discount & Tax</Text>
          </View>

          <View style={s.itemCard}>
            <View style={s.fieldRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.fieldLabel}>Discount ({locale.currency})</Text>
                <TextInput
                  style={s.input}
                  value={discount}
                  onChangeText={setDiscount}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textFaint}
                />
              </View>
              <View style={{ width: 10 }} />
              <View style={{ flex: 1 }}>
                <Text style={s.fieldLabel}>Tax Rate (%)</Text>
                <TextInput
                  style={s.input}
                  value={taxRate}
                  onChangeText={setTaxRate}
                  keyboardType="numeric"
                  placeholder="18"
                  placeholderTextColor={colors.textFaint}
                />
              </View>
            </View>
          </View>

          {/* ── LIVE TOTALS ── */}
          <View style={s.summary}>
            <SummaryPanel
              rows={[
                { label: 'Parts Total', value: fmt(partsTotal) },
                { label: 'Labor Total', value: fmt(laborTotal) },
                { label: 'Subtotal', value: fmt(subtotal) },
                ...(disc > 0 ? [{ label: 'Discount', value: `-${fmt(disc)}`, tone: 'success' as const }] : []),
                { label: `${locale.taxLabel} (${tax}%)`, value: fmt(taxAmount) },
              ]}
              totalLabel="Grand Total"
              total={fmt(grandTotal)}
            />
          </View>

          {/* Save button at bottom */}
          {estimationError ? <Text style={s.estimationError}>{estimationError}</Text> : null}
          <Button label="Save Estimation" icon="checkmark" onPress={handleSave} loading={saving} style={s.save} />

        </ScrollView>
      </View>
      </ResponsiveScreen>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },


  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },

  // Section headers
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, marginBottom: 12 },
  sectionTitle: { flex: 1, fontFamily: fonts.display, fontSize: 18, fontWeight: '700', letterSpacing: -0.2, color: colors.textPrimary },

  removeRow: { alignItems: 'flex-end' },
  summary: { marginTop: 24 },
  save: { marginTop: 16 },

  // Item cards
  itemCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 10 },
  fieldRow: { flexDirection: 'row', marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  input: { height: 48, paddingHorizontal: 12, fontSize: 15, color: colors.textPrimary, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  totalBox: { height: 48, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border },
  totalText: { fontFamily: fonts.display, fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  estimationError: { fontSize: 14, color: tones.danger.fg, marginTop: 16, textAlign: 'center' },
});
