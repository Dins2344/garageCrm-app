import React, { useState, useEffect } from 'react';
import { useGarage } from '../context/GarageContext';
import { useGlobalLoader } from '../context/GlobalLoaderContext';
import { formatMoney, formatNumber, formatDate } from '../utils/format';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert, StatusBar } from 'react-native';
import { Text } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { getInvoice, updateInvoicePayment, deleteInvoice, getInvoicePdfUrl } from '../api/invoiceService';
import { getChangeRequests, raiseChangeRequest } from '../api/changeRequestService';
import { useAuth } from '../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TOKEN_KEY, ACTIVE_GARAGE_KEY } from '../utils/constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import BottomSheetPicker from '../components/BottomSheetPicker';
import BottomSheet, { SheetActions } from '../components/BottomSheet';
import RequestReasonSheet from '../components/RequestReasonSheet';
import Button from '../components/Button';
import Card from '../components/Card';
import InfoRow from '../components/InfoRow';
import Notice from '../components/Notice';
import ScreenHeader from '../components/ScreenHeader';
import SummaryPanel from '../components/SummaryPanel';
import ResponsiveScreen from '../components/ResponsiveScreen';
import type { RootStackScreenProps } from '../types/navigation';
import type { Invoice, PaymentMethod } from '../types/models';
import { getErrorMessage } from '../utils/errors';
import { colors, fonts } from '../theme';

type Props = RootStackScreenProps<'InvoiceViewer'>;

export default function InvoiceViewerScreen({ route, navigation }: Props) {
  const { locale } = useGarage();
  const { withLoader } = useGlobalLoader();
  const money = (n?: number) => formatMoney(n, locale);
  const { invoiceId } = route.params;
  const { hasRole } = useAuth();
  const isApprover = hasRole('owner', 'admin');
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cancelRequested, setCancelRequested] = useState(false);
  const [cancelSheetOpen, setCancelSheetOpen] = useState(false);

  const fetchInvoice = async () => {
    try {
      const { data } = await getInvoice(invoiceId);
      setInvoice(data);
      if (!isApprover) {
        getChangeRequests({ targetId: invoiceId, status: 'pending', type: 'invoice_cancellation' })
          .then(res => setCancelRequested(res.data.length > 0))
          .catch(() => setCancelRequested(false));
      }
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to load invoice' });
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId]);

  const handleMarkPaid = async () => {
    if (!invoice) return;
    setPaying(true);
    try {
      await updateInvoicePayment(invoiceId, {
        amountPaid: invoice.grandTotal,
        paymentMethod,
      });
      Toast.show({ type: 'success', text1: 'Payment recorded!' });
      setShowPayModal(false);
      fetchInvoice();
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update payment' });
    } finally {
      setPaying(false);
    }
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel Invoice?',
      'Cancelling this invoice will reopen the job card for editing and automatically restore inventory stock levels.',
      [
        { text: 'Keep Invoice', style: 'cancel' },
        {
          text: 'Cancel Invoice', style: 'destructive',
          onPress: () => withLoader(async () => {
            try {
              await deleteInvoice(invoiceId);
              Toast.show({ type: 'success', text1: 'Invoice cancelled & job reopened!' });
              navigation.goBack();
            } catch (e) {
              Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to cancel invoice') });
            }
          }, 'Cancelling invoice...')
        }
      ]
    );
  };

  // Errors are left to the sheet, which shows them and stays open.
  const requestCancel = async (reason: string) => {
    await raiseChangeRequest({ type: 'invoice_cancellation', targetId: invoiceId, payload: { reason } });
    setCancelRequested(true);
    Toast.show({ type: 'success', text1: 'Request sent to the owner' });
  };

  const handleDownload = async () => {
    if (!invoice) return;
    setDownloading(true);
    try {
      const [token, garageId] = await Promise.all([
        AsyncStorage.getItem(TOKEN_KEY),
        AsyncStorage.getItem(ACTIVE_GARAGE_KEY),
      ]);
      const fileUri = FileSystem.documentDirectory + `Invoice-${invoice?.invoiceNumber || 'download'}.pdf`;

      // Downloaded natively straight to disk (with the auth + garage headers
      // attached) rather than fetched through axios as an arraybuffer — RN's
      // JS engine has no `btoa`/`atob` global, so converting the response to
      // base64 manually threw at runtime on every attempt. This bypasses the
      // shared axios interceptor, so both headers are attached manually here.
      await FileSystem.downloadAsync(getInvoicePdfUrl(invoiceId), fileUri, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(garageId ? { 'X-Garage-Id': garageId } : {}),
        },
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/pdf',
          dialogTitle: `Invoice ${invoice?.invoiceNumber}`,
        });
      } else {
        Toast.show({ type: 'success', text1: 'PDF saved', text2: fileUri });
      }
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to download PDF' });
    } finally {
      setDownloading(false);
    }
  };

  const fmt = (n?: number) => money(n);

  const fmtDate = (d?: string | null) =>
    d ? formatDate(d, locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

  if (loading) {
    return (
      <ResponsiveScreen>
        <View style={s.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </ResponsiveScreen>
    );
  }

  if (!invoice) return null;

  const status = {
    paid: { tone: 'success', icon: 'checkmark-circle', title: 'Payment Received' },
    unpaid: { tone: 'warning', icon: 'alert-circle-outline', title: 'Payment Pending' },
    partial: { tone: 'info', icon: 'time-outline', title: 'Partial Payment' },
  } as const;
  const { tone, icon, title } = status[invoice.paymentStatus] ?? status.unpaid;
  const paidLine = invoice.paymentStatus === 'unpaid' ? undefined : [
    `Paid: ${fmt(invoice.amountPaid)}`,
    invoice.paymentMethod ? ` via ${invoice.paymentMethod.replace('_', ' ')}` : '',
    invoice.paidAt ? ` on ${fmtDate(invoice.paidAt)}` : '',
    invoice.paymentStatus === 'partial' ? `\nDue: ${fmt(invoice.grandTotal - invoice.amountPaid)}` : '',
  ].join('');
  const customer = typeof invoice.customer === 'object' ? invoice.customer : null;
  const vehicle = typeof invoice.vehicle === 'object' ? invoice.vehicle : null;
  const jobCard = typeof invoice.jobCard === 'object' ? invoice.jobCard : null;

  return (
    <>
    <ResponsiveScreen backgroundColor={colors.background}>
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <ScreenHeader
        title={invoice.invoiceNumber}
        subtitle="Invoice"
        onBack={() => navigation.goBack()}
        action={
          <TouchableOpacity onPress={handleDownload} disabled={downloading} style={s.downloadBtn} accessibilityRole="button" accessibilityLabel="Download PDF">
            {downloading
              ? <ActivityIndicator size="small" color={colors.primary} />
              : <Ionicons name="download-outline" size={22} color={colors.textPrimary} />}
          </TouchableOpacity>
        }
      />

      <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>

        {/* ── PAYMENT STATUS ── */}
        <Notice tone={tone} icon={icon} title={title} message={paidLine} style={s.status} />

        {/* ── INVOICE META ── */}
        <Card>
          <InfoRow label="Invoice No." value={invoice.invoiceNumber} />
          <InfoRow label="Date" value={fmtDate(invoice.createdAt)} last={!jobCard?.jobCardNumber} />
          {jobCard?.jobCardNumber && <InfoRow label="Job Card" value={jobCard.jobCardNumber} last />}
        </Card>

        {/* ── CUSTOMER & VEHICLE ── */}
        <Card noPadding>
          <View style={s.party}>
            <Text style={s.cardLabel}>Bill to</Text>
            <Text style={s.cardTitle}>{customer?.name || '—'}</Text>
            {/* Icons rather than emoji: this screen is the on-screen twin of
                the invoice PDF, and emoji look out of place on a document. */}
            {customer?.phone && (
              <View style={s.contactRow}>
                <Ionicons name="call-outline" size={12} color={colors.textMuted} />
                <Text style={s.cardSub}>{customer.phone}</Text>
              </View>
            )}
            {customer?.email && (
              <View style={s.contactRow}>
                <Ionicons name="mail-outline" size={12} color={colors.textMuted} />
                <Text style={s.cardSub}>{customer.email}</Text>
              </View>
            )}
            {(customer?.address?.street || customer?.address?.city) && (
              <View style={s.contactRow}>
                <Ionicons name="location-outline" size={12} color={colors.textMuted} />
                <Text style={[s.cardSub, { flex: 1 }]}>
                  {[customer.address?.street, customer.address?.city].filter(Boolean).join(', ')}
                </Text>
              </View>
            )}
          </View>
          <View style={[s.party, s.partyLast]}>
            <Text style={s.cardLabel}>Vehicle</Text>
            <Text style={s.cardTitle}>{vehicle?.licensePlate || '—'}</Text>
            <Text style={s.cardSub}>
              {vehicle?.make} {vehicle?.model}
              {vehicle?.year ? ` (${vehicle.year})` : ''}
            </Text>
            {jobCard?.odometerAtIntake !== undefined && jobCard?.odometerAtIntake !== null && (
              <Text style={s.cardSub}>Kilometers Run: {formatNumber(jobCard.odometerAtIntake, locale)} km</Text>
            )}
          </View>
        </Card>

        {/* ── PARTS ── */}
        {invoice.parts?.length > 0 && (
          <Card title="Parts & Materials">
            {invoice.parts.map((p, i) => (
              <View key={i} style={[s.tableRow, i === invoice.parts.length - 1 && s.tableRowLast]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.itemName}>{p.partName}</Text>
                  <Text style={s.itemDetail}>{p.quantity} × {fmt(p.unitPrice)}</Text>
                </View>
                <Text style={s.itemTotal}>{fmt(p.total)}</Text>
              </View>
            ))}
          </Card>
        )}

        {/* ── LABOR ── */}
        {invoice.labor?.length > 0 && (
          <Card title="Labor Charges">
            {invoice.labor.map((l, i) => (
              <View key={i} style={[s.tableRow, i === invoice.labor.length - 1 && s.tableRowLast]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.itemName}>{l.description}</Text>
                  <Text style={s.itemDetail}>{l.hours}h × {fmt(l.ratePerHour)}/hr</Text>
                </View>
                <Text style={s.itemTotal}>{fmt(l.total)}</Text>
              </View>
            ))}
          </Card>
        )}

        {/* ── TOTALS ── */}
        <SummaryPanel
          rows={[
            { label: 'Subtotal', value: fmt(invoice.subtotal) },
            ...(invoice.discount > 0 ? [{ label: 'Discount', value: `-${fmt(invoice.discount)}`, tone: 'success' as const }] : []),
            // `?? 0`, never `?? 18`: a zero-tax country would otherwise show a fabricated 18% line on a real invoice.
            { label: `${locale.taxLabel} (${invoice.taxRate ?? 0}%)`, value: fmt(invoice.taxAmount) },
          ]}
          totalLabel="Total Amount"
          total={fmt(invoice.grandTotal)}
        />

        {/* ── NOTES ── */}
        {invoice.notes ? (
          <Notice tone="neutral" icon="document-text-outline" title="Notes / remarks" message={invoice.notes} style={s.notes} />
        ) : null}

        {/* ── ACTION BUTTONS ── */}
        <View style={s.actions}>
          {/* Mark as Paid */}
          {invoice.paymentStatus !== 'paid' && hasRole('owner', 'admin', 'service_advisor') && (
            <Button label="Mark as Paid" icon="checkmark-circle-outline" variant="success" onPress={() => setShowPayModal(true)} />
          )}

          {/* Download PDF */}
          <Button label="Download PDF" icon="download-outline" variant="secondary" onPress={handleDownload} loading={downloading} />

          {/* Cancel Invoice */}
          {isApprover && (
            <Button label="Cancel Invoice" icon="trash-outline" variant="secondary" onPress={handleCancel} />
          )}
          {!isApprover && (cancelRequested ? (
            <Notice tone="warning" icon="time-outline" title="Cancellation requested" />
          ) : (
            <Button label="Request Cancellation" icon="trash-outline" variant="secondary" onPress={() => setCancelSheetOpen(true)} />
          ))}
        </View>

        <Text style={s.footer}>Thank you for your business!</Text>
      </ScrollView>
    </View>
    </ResponsiveScreen>

      {/* ── PAYMENT SHEET ── a Modal, so its scrim dims the true full screen
          width on tablets rather than just the capped content column. Was an
          absolutely-positioned View that popped in with no animation at all. */}
      <BottomSheet
        visible={showPayModal}
        onClose={() => setShowPayModal(false)}
        title="Record Payment"
        scroll={false}
        footer={
          <SheetActions
            onCancel={() => setShowPayModal(false)}
            onConfirm={handleMarkPaid}
            confirmLabel="Confirm Payment"
            loading={paying}
            tone="success"
          />
        }
      >
        <Text style={s.payAmount}>Amount: {fmt(invoice.grandTotal)}</Text>

        <BottomSheetPicker
          label="Payment Method"
          options={[
            { value: 'cash', label: 'Cash', icon: 'cash-outline', color: colors.success },
            { value: 'upi', label: 'UPI', icon: 'phone-portrait-outline', color: colors.primary },
            { value: 'card', label: 'Card', icon: 'card-outline', color: colors.info },
            { value: 'bank_transfer', label: 'Bank Transfer', icon: 'business-outline', color: colors.warning },
          ]}
          selectedValue={paymentMethod}
          onValueChange={v => setPaymentMethod(v as PaymentMethod)}
        />
      </BottomSheet>

      <RequestReasonSheet
        visible={cancelSheetOpen}
        title="Request Cancellation"
        description="The owner or an admin will be asked to cancel this invoice. Cancelling reopens the job card."
        onClose={() => setCancelSheetOpen(false)}
        onSubmit={requestCancel}
      />
    </>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  downloadBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  status: { marginBottom: 16 },
  party: { padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  partyLast: { borderBottomWidth: 0 },
  notes: { marginTop: 16 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },


  // Cards
  cardLabel: { fontSize: 13, color: colors.textMuted, marginBottom: 2 },
  cardTitle: { fontFamily: fonts.display, fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 2 },
  cardSub: { fontSize: 14, color: colors.textMuted, marginTop: 1 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },


  // Table
  tableRowLast: { borderBottomWidth: 0 },
  tableRow: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  itemName: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  itemDetail: { fontFamily: fonts.display, fontSize: 12, fontWeight: '400', color: colors.textMuted, marginTop: 1 },
  itemTotal: { fontFamily: fonts.display, fontSize: 14, fontWeight: '700', color: colors.textPrimary },



  // Actions
  actions: { gap: 10, marginTop: 20, marginBottom: 16 },

  footer: { textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border },

  // Payment sheet
  payAmount: { fontFamily: fonts.display, fontSize: 18, fontWeight: '700', color: colors.textPrimary, marginBottom: 16 },
});
