import React, { useState, useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { formatMoney, formatNumber, formatDate as fmtDate } from '../utils/format';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { Text } from '../components/Text';
import { useFocusEffect } from '@react-navigation/native';
import { getJobCard, updateJobCard, approveJobCardEstimation } from '../api/jobCardService';
import { createInvoice } from '../api/invoiceService';
import { getMechanics } from '../api/userService';
import { getChangeRequests, raiseChangeRequest } from '../api/changeRequestService';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import StatusStepper from '../components/StatusStepper';
import BottomSheetPicker from '../components/BottomSheetPicker';
import BottomSheet, { SheetActions } from '../components/BottomSheet';
import RequestReasonSheet from '../components/RequestReasonSheet';
import { ControlledField } from '../components/FormControls';
import {
  odometerCorrectionSchema, odometerRequestSchema, type OdometerCorrectionFormValues, type OdometerCorrectionFormOutput,
} from '../utils/validation';
import { useAuth } from '../context/AuthContext';
import { useGarage } from '../context/GarageContext';
import { useGlobalLoader } from '../context/GlobalLoaderContext';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import NavRow from '../components/NavRow';
import Notice from '../components/Notice';
import ScreenHeader from '../components/ScreenHeader';
import SummaryPanel from '../components/SummaryPanel';
import ResponsiveScreen from '../components/ResponsiveScreen';
import type { RootStackScreenProps } from '../types/navigation';
import type { ComplaintPriority, JobCard, User, AssignedStaff, ChangeRequestType } from '../types/models';
import { getErrorMessage } from '../utils/errors';
import { colors, fonts, radius, type Tone } from '../theme';

type Props = RootStackScreenProps<'JobCardDetail'>;

const PRIORITY_TONE: Record<ComplaintPriority, Tone> = { low: 'success', medium: 'warning', high: 'danger', urgent: 'purple' };

/** Turns 'ready_for_pickup' into 'Ready For Pickup'. */
const humanize = (value?: string | null) =>
  value ? value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '';

interface OdometerSheetProps {
  visible: boolean;
  current: number;
  title: string;
  confirmLabel: string;
  onClose: () => void;
  onSave: (values: OdometerCorrectionFormOutput) => Promise<void>;
  /** The staff request path passes the stricter remarks cap. */
  schema?: typeof odometerCorrectionSchema;
}

/**
 * Owner/admin correction of the recorded reading, or a staff member's request
 * for one. New job cards cannot go below the last visit, so this is how a
 * replaced meter or a mistyped visit gets fixed; the API records the remarks
 * on the timeline.
 */
function OdometerSheet({ visible, current, title, confirmLabel, onClose, onSave, schema = odometerCorrectionSchema }: OdometerSheetProps) {
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } =
    useForm<OdometerCorrectionFormValues, unknown, OdometerCorrectionFormOutput>({
      resolver: zodResolver(schema),
      defaultValues: { odometerAtIntake: '', odometerRemarks: '' },
    });

  useEffect(() => {
    if (visible) reset({ odometerAtIntake: String(current), odometerRemarks: '' });
  }, [visible, current, reset]);

  const handleSave = async (values: OdometerCorrectionFormOutput) => {
    // The API treats an unchanged reading as no change and records nothing.
    if (values.odometerAtIntake === current) {
      setError('odometerAtIntake', { message: 'Enter a different reading' });
      return;
    }
    try {
      await onSave(values);
      onClose();
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to update odometer') });
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      testID="odometer-sheet"
      footer={
        <SheetActions
          onCancel={onClose}
          onConfirm={handleSubmit(handleSave)}
          confirmLabel={confirmLabel}
          loading={isSubmitting}
          testID="odometer-save"
        />
      }
    >
      <ControlledField control={control} name="odometerAtIntake" label="Odometer (km)" keyboardType="number-pad" required testID="odometer-reading" />
      <ControlledField control={control} name="odometerRemarks" label="Remarks" placeholder="Why the reading is being changed" required testID="odometer-remarks" />
    </BottomSheet>
  );
}

export default function JobCardDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { hasRole } = useAuth();
  const { activeGarageId, locale } = useGarage();
  const { withLoader } = useGlobalLoader();
  const [jobCard, setJobCard] = useState<JobCard | null>(null);
  const [mechanics, setMechanics] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [assigningMechanic, setAssigningMechanic] = useState(false);
  const [odometerSheetOpen, setOdometerSheetOpen] = useState(false);
  const [pendingTypes, setPendingTypes] = useState<string[]>([]);
  const [cancelSheetOpen, setCancelSheetOpen] = useState(false);

  const fetchData = async () => {
    try {
      const { data } = await getJobCard(id);
      setJobCard(data);
      // Staff see their own pending requests, so the action becomes a status line.
      if (!hasRole('owner', 'admin')) {
        getChangeRequests({ targetId: id, status: 'pending' })
          .then(res => setPendingTypes(res.data.map(r => r.type)))
          .catch(() => setPendingTypes([]));
      }
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to load details' });
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const fetchMechanics = async () => {
    try {
      setMechanics(await getMechanics());
    } catch {
      // Non-critical: the mechanic name still renders, only reassignment is
      // unavailable. Never block the whole screen on the staff list.
    }
  };

  // Re-fetch whenever this screen comes into focus (e.g. returning from estimation editor)
  useFocusEffect(
    useCallback(() => {
      fetchData();
      fetchMechanics();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, activeGarageId])
  );

  // Errors are left to the sheet, which shows them and stays open.
  const saveOdometer = async (values: OdometerCorrectionFormOutput) => {
    await updateJobCard(id, values);
    // Re-fetch (see assignMechanic) — the timeline gains the correction entry.
    await fetchData();
    Toast.show({ type: 'success', text1: 'Odometer updated' });
  };

  // Errors are left to the sheet, which shows them and stays open.
  const requestChange = async (type: ChangeRequestType, payload: Record<string, unknown>) => {
    await raiseChangeRequest({ type, targetId: id, payload });
    setPendingTypes(prev => [...prev, type]);
    Toast.show({ type: 'success', text1: 'Request sent to the owner' });
  };

  const assignMechanic = async (mechanicId: string) => {
    setAssigningMechanic(true);
    try {
      await updateJobCard(id, { assignedMechanic: mechanicId || null });
      // Re-fetch rather than adopting the PUT's response: that endpoint
      // populates a narrower set of refs than the detail GET (no
      // assignedAdvisor, no statusHistory.changedBy, no invoice), so using it
      // here would blank the advisor and the timeline names on this screen.
      // Same reason the web page re-fetches after assigning.
      await fetchData();
      Toast.show({
        type: 'success',
        text1: mechanicId ? 'Mechanic assigned' : 'Mechanic unassigned',
      });
    } catch (e) {
      Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to assign mechanic') });
    } finally {
      setAssigningMechanic(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (newStatus === 'cancelled') {
      Alert.alert(
        'Cancel Job Card',
        'Are you sure you want to cancel this job card? This action is hard to reverse.',
        [
          { text: 'No, Keep It', style: 'cancel' },
          { text: 'Yes, Cancel', style: 'destructive', onPress: () => doStatusUpdate(newStatus) }
        ]
      );
      return;
    }
    if (newStatus === 'estimation_sent') {
      const hasParts = (jobCard?.estimation?.parts?.length ?? 0) > 0;
      const hasLabor = (jobCard?.estimation?.labor?.length ?? 0) > 0;
      if (!hasParts && !hasLabor) {
        Toast.show({ type: 'error', text1: 'Please add at least one part or labor item.' });
        return;
      }
    }

    if (newStatus === 'delivered' && !jobCard?.invoice) {
      Toast.show({ type: 'error', text1: 'Cannot mark as delivered', text2: 'Please generate an invoice first.' });
      return;
    }

    doStatusUpdate(newStatus);
  };

  const doStatusUpdate = async (newStatus: string) => {
    setUpdating(true);
    try {
      await updateJobCard(id, { status: newStatus as JobCard['status'] });
      Toast.show({ type: 'success', text1: 'Status updated' });
      setJobCard(prev => prev ? { ...prev, status: newStatus as JobCard['status'] } : prev);
    } catch (error) {
      Toast.show({ type: 'error', text1: getErrorMessage(error, 'Failed to update status') });
    } finally {
      setUpdating(false);
    }
  };

  const handleApproveEstimation = () => {
    Alert.alert(
      'Approve Estimation',
      'Approve this estimation on behalf of the customer?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve', onPress: () => withLoader(async () => {
            try {
              await approveJobCardEstimation(id);
              Toast.show({ type: 'success', text1: 'Estimation approved!' });
              await fetchData();
            } catch (e) {
              Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to approve') });
            }
          }, 'Approving...')
        }
      ]
    );
  };

  const handleGenerateInvoice = () => {
    Alert.alert(
      'Generate Invoice?',
      'This will finalize the estimation, update statuses, and notify the customer.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Generate Invoice',
          // Overlay, not a button spinner: the tap that starts this is on an
          // Alert, and the request runs long enough (invoice number under
          // the garage lock, stock deduction, reminder) to invite a second tap.
          onPress: () => withLoader(async () => {
            try {
              const { data } = await createInvoice({ jobCardId: id });
              Toast.show({ type: 'success', text1: `Invoice ${data.invoiceNumber} created!` });
              await fetchData();
            } catch (e) {
              Toast.show({ type: 'error', text1: getErrorMessage(e, 'Failed to create invoice') });
            }
          }, 'Generating invoice...')
        }
      ]
    );
  };

  if (loading) {
    return (
      <ResponsiveScreen>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </ResponsiveScreen>
    );
  }

  const est = jobCard?.estimation;
  const hasEstimation = !!est && est.grandTotal > 0;
  const canEditEstimation = hasRole('owner', 'admin', 'service_advisor') && !jobCard?.invoice;
  const canApprove = hasEstimation && !est?.approvedByCustomer &&
    jobCard?.status !== 'cancelled' && jobCard?.status !== 'delivered' &&
    hasRole('owner', 'admin', 'service_advisor');
  const canGenerateInvoice = est?.approvedByCustomer && !jobCard?.invoice &&
    jobCard?.status !== 'cancelled' && jobCard?.status !== 'delivered' &&
    hasRole('owner', 'admin', 'service_advisor');
  const hasInvoice = !!jobCard?.invoice;
  const invoiceId = jobCard?.invoice
    ? (typeof jobCard.invoice === 'object' ? jobCard.invoice._id : jobCard.invoice)
    : null;
  const customer = typeof jobCard?.customer === 'object' ? jobCard.customer : null;
  const vehicle = typeof jobCard?.vehicle === 'object' ? jobCard.vehicle : null;
  const assignedMechanic = (typeof jobCard?.assignedMechanic === 'object' ? jobCard.assignedMechanic : null) as AssignedStaff | null;
  const assignedAdvisor = (typeof jobCard?.assignedAdvisor === 'object' ? jobCard.assignedAdvisor : null) as AssignedStaff | null;
  // Same roles the web app allows to reassign work.
  const canAssignMechanic = hasRole('owner', 'admin', 'service_advisor');
  // The API refuses every other role.
  const canCorrectOdometer = hasRole('owner', 'admin');
  const isApprover = canCorrectOdometer;
  const isOpen = jobCard?.status !== 'cancelled' && jobCard?.status !== 'delivered';
  const odometer = jobCard?.odometerAtIntake ?? 0;
  const timeline = (jobCard?.statusHistory || []).slice().reverse();

  return (
    <ResponsiveScreen>
    <View style={styles.container}>
      <ScreenHeader title={`Job Card ${jobCard?.jobCardNumber ?? ''}`} onBack={() => navigation.goBack()} />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>

        {/* Status Pipeline */}
        <Card title="Status" icon="git-commit-outline">
          <StatusStepper
            currentStatus={jobCard?.status || 'new'}
            onStatusChange={handleStatusChange}
            updating={updating}
            hasInvoice={hasInvoice}
            canCancel={isApprover}
          />
          {!isApprover && isOpen && (
            pendingTypes.includes('job_card_cancellation') ? (
              <Notice tone="warning" icon="time-outline" title="Cancellation requested · awaiting approval" style={styles.stackedAction} testID="cancel-requested" />
            ) : (
              <Button label="Request Cancellation" icon="close-circle-outline" variant="secondary" onPress={() => setCancelSheetOpen(true)} style={styles.stackedAction} testID="request-cancel" />
            )
          )}
        </Card>

        {/* Customer & Vehicle info */}
        <Card title="Customer & Vehicle" icon="person-outline">
            <View style={styles.infoRow}>
              <Ionicons name="person-outline" size={20} color={colors.primary} />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoTitle}>{customer?.name}</Text>
                <Text style={styles.infoSubtitle}>{customer?.phone}</Text>
                {(customer?.address?.street || customer?.address?.city) && (
                  <Text style={styles.infoSubtitle}>
                    {[customer.address?.street, customer.address?.city].filter(Boolean).join(', ')}
                  </Text>
                )}
              </View>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Ionicons name="car-outline" size={20} color={colors.primary} />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoTitle}>{vehicle?.licensePlate}</Text>
                <Text style={styles.infoSubtitle}>
                  {[vehicle?.make, vehicle?.model].filter(Boolean).join(' ')}
                  {vehicle?.year ? ` (${vehicle.year})` : ''}
                </Text>
              </View>
            </View>
        </Card>

        {/* Service Details + Complaints */}
        <Card title="Service Details" icon="construct-outline">
            {/* Service type, odometer, advisor, delivery date — the same set
                the web detail page shows, so the two don't disagree. */}
            <View style={styles.detailsGrid}>
              {!!jobCard?.serviceType && (
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Service Type</Text>
                  <Text style={styles.detailValue}>{humanize(jobCard.serviceType)}</Text>
                </View>
              )}
              {/* Shown at 0 too for owner/admin, so an unrecorded reading can be filled in. */}
              {(odometer > 0 || canCorrectOdometer || !isApprover) && (
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Odometer</Text>
                  <Text style={styles.detailValue}>{odometer > 0 ? `${formatNumber(odometer, locale)} km` : 'Not recorded'}</Text>
                  {canCorrectOdometer ? (
                    <TouchableOpacity onPress={() => setOdometerSheetOpen(true)} style={styles.odometerEdit} hitSlop={8} accessibilityRole="button" accessibilityLabel="Correct odometer reading" testID="odometer-edit">
                      <Ionicons name="create-outline" size={14} color={colors.primary} />
                      <Text style={styles.odometerEditText}>Correct</Text>
                    </TouchableOpacity>
                  ) : pendingTypes.includes('odometer_correction') ? (
                    <Text style={styles.requestedInline} testID="odometer-requested">Correction requested</Text>
                  ) : (
                    <TouchableOpacity onPress={() => setOdometerSheetOpen(true)} style={styles.odometerEdit} hitSlop={8} accessibilityRole="button" accessibilityLabel="Request odometer correction" testID="odometer-request">
                      <Ionicons name="create-outline" size={14} color={colors.primary} />
                      <Text style={styles.odometerEditText}>Request correction</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Service Advisor</Text>
                <Text style={styles.detailValue}>{assignedAdvisor?.name || 'Unassigned'}</Text>
              </View>
              {jobCard?.expectedDeliveryDate && (
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Expected Delivery</Text>
                  <Text style={styles.detailValue}>
                    {fmtDate(jobCard.expectedDeliveryDate, locale, { day: '2-digit', month: 'short', year: 'numeric' })}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.divider} />

            {/* Mechanic — editable inline for the roles that own scheduling,
                read-only for everyone else (a mechanic shouldn't be able to
                reassign their own job). */}
            {canAssignMechanic ? (
              <View style={styles.mechanicBlock}>
                <BottomSheetPicker
                  label="Assigned Mechanic"
                  placeholder="Unassigned"
                  disabled={assigningMechanic}
                  selectedValue={assignedMechanic?._id || ''}
                  onValueChange={assignMechanic}
                  options={[
                    { value: '', label: 'Unassigned' },
                    ...mechanics.map(m => ({ value: m._id, label: m.name })),
                  ]}
                />
                {assigningMechanic && (
                  <View style={styles.mechanicSaving}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={styles.mechanicSavingText}>Saving…</Text>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Assigned Mechanic</Text>
                <Text style={styles.detailValue}>{assignedMechanic?.name || 'Unassigned'}</Text>
              </View>
            )}

            {/* Complaints */}
            <View style={styles.divider} />
            <Text style={styles.subLabel}>Complaints</Text>
            {jobCard?.complaints?.map((c, idx) => {
              const priority = c.priority || 'medium';
              return (
                <View key={idx} style={styles.complaintRow}>
                  <Badge tone={PRIORITY_TONE[priority]} label={priority} />
                  <Text style={styles.complaintText}>{c.description}</Text>
                </View>
              );
            })}
            {(!jobCard?.complaints || jobCard.complaints.length === 0) && (
              <Text style={styles.emptyText}>No complaints logged</Text>
            )}

            {/* Internal Notes */}
            {jobCard?.internalNotes ? (
              <View style={styles.notesBox}>
                <Text style={styles.notesTitle}>Internal Notes:</Text>
                <Text style={styles.notesText}>{jobCard.internalNotes}</Text>
              </View>
            ) : null}
        </Card>

        {/* ── ESTIMATION ── */}
        <Card
          title="Estimation"
          icon="document-text-outline"
          action={canEditEstimation && (
            <Button label={hasEstimation ? 'Edit' : 'Add'} icon="pencil-outline" variant="secondary" size="sm" onPress={() => navigation.navigate('EstimationEditor', { id })} />
          )}
        >
          {hasEstimation && est ? (
            <View>
              {/* Parts breakdown */}
              {est.parts?.length > 0 && (
                <View style={{ marginBottom: 12 }}>
                  <Text style={styles.estSubheading}>Parts</Text>
                  {est.parts.map((p, i) => (
                    <View key={i} style={styles.estItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.estItemName}>{p.partName}</Text>
                        <Text style={styles.estItemMeta}>{p.quantity} × {formatMoney(p.unitPrice, locale)}</Text>
                      </View>
                      <Text style={styles.estItemTotal}>{formatMoney(p.total, locale)}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Labor breakdown */}
              {est.labor?.length > 0 && (
                <View style={{ marginBottom: 12 }}>
                  <Text style={styles.estSubheading}>Labor</Text>
                  {est.labor.map((l, i) => (
                    <View key={i} style={styles.estItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.estItemName}>{l.description}</Text>
                        <Text style={styles.estItemMeta}>{l.hours}h × {formatMoney(l.ratePerHour, locale)}/hr</Text>
                      </View>
                      <Text style={styles.estItemTotal}>{formatMoney(l.total, locale)}</Text>
                    </View>
                  ))}
                </View>
              )}

              <SummaryPanel
                rows={[
                  { label: 'Subtotal', value: formatMoney(est.subtotal, locale) },
                  ...(est.discount > 0 ? [{ label: 'Discount', value: `−${formatMoney(est.discount, locale)}`, tone: 'success' as const }] : []),
                  { label: `${locale.taxLabel} (${est.taxRate || 0}%)`, value: formatMoney(est.taxAmount, locale) },
                ]}
                totalLabel="Grand Total"
                total={formatMoney(est.grandTotal, locale)}
              />

              {/* Approved badge */}
              {est.approvedByCustomer && (
                <Notice tone="success" icon="checkmark-circle" title="Estimation Approved" style={styles.stackedAction} />
              )}

              {/* Approve button */}
              {canApprove && (
                <Button label="Approve Estimation" icon="checkmark-circle-outline" variant="success" onPress={handleApproveEstimation} style={styles.stackedAction} />
              )}
            </View>
          ) : (
            <View>
              <EmptyState icon="document-text-outline" title="No estimation yet" />
              {canEditEstimation && (
                <Button label="Add Estimation" icon="add" variant="secondary" onPress={() => navigation.navigate('EstimationEditor', { id })} />
              )}
            </View>
          )}
        </Card>

        {/* ── INVOICE ── */}
        <Card title="Invoice" icon="receipt-outline" noPadding={hasInvoice}>
          {hasInvoice ? (
            <NavRow
              icon="receipt-outline"
              title={jobCard?.invoice && typeof jobCard.invoice === 'object' ? jobCard.invoice.invoiceNumber : 'View Invoice'}
              subtitle="Tap to view full invoice details"
              onPress={() => invoiceId && navigation.navigate('InvoiceViewer', { invoiceId })}
              last
            />
          ) : canGenerateInvoice ? (
            <Button label="Generate Invoice" icon="document-text-outline" variant="accent" onPress={handleGenerateInvoice} />
          ) : (
            <EmptyState
              icon="receipt-outline"
              title={!hasEstimation ? 'Add an estimation first' : !est?.approvedByCustomer ? 'Approve the estimation to generate invoice' : 'No invoice yet'}
            />
          )}
        </Card>

        {/* ── TIMELINE ── */}
        {/* Newest first, matching the web detail page. This is the audit trail
            for who moved the job and when — previously mobile-only users had
            no way to see it at all. */}
        {timeline.length > 0 && (
          <Card title="Timeline" icon="time-outline">
            {/* testID so tests can scope to this list — the status names also
                appear in the StatusStepper above. */}
            <View testID="status-timeline">
              {timeline.map((entry, index) => {
                const changedBy = typeof entry.changedBy === 'object' ? entry.changedBy : null;
                const isLatest = index === 0;
                return (
                  <View key={`${entry.changedAt}-${index}`} style={styles.timelineRow}>
                    <View style={styles.timelineRail}>
                      <View style={[styles.timelineDot, isLatest && styles.timelineDotActive]} />
                      {index < timeline.length - 1 && <View style={styles.timelineLine} />}
                    </View>
                    <View style={styles.timelineBody}>
                      <View style={styles.timelineHeader}>
                        <Text style={[styles.timelineStatus, isLatest && styles.timelineStatusActive]}>
                          {humanize(entry.status)}
                        </Text>
                        <Text style={styles.timelineDate}>
                          {fmtDate(entry.changedAt, locale, { day: 'numeric', month: 'short' })}
                        </Text>
                      </View>
                      <Text style={styles.timelineMeta}>
                        {fmtDate(entry.changedAt, locale, { hour: '2-digit', minute: '2-digit' })}
                        {changedBy?.name ? `, ${changedBy.name}` : ''}
                      </Text>
                      {entry.notes ? <Text style={styles.timelineNotes}>{entry.notes}</Text> : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>
        )}

      </ScrollView>

      <OdometerSheet
        visible={odometerSheetOpen}
        current={odometer}
        title={isApprover ? 'Correct Odometer' : 'Request Odometer Correction'}
        confirmLabel={isApprover ? 'Save Reading' : 'Send Request'}
        onClose={() => setOdometerSheetOpen(false)}
        schema={isApprover ? odometerCorrectionSchema : odometerRequestSchema}
        onSave={isApprover
          ? saveOdometer
          : values => requestChange('odometer_correction', { odometerAtIntake: values.odometerAtIntake, remarks: values.odometerRemarks })}
      />
      <RequestReasonSheet
        visible={cancelSheetOpen}
        title="Request Cancellation"
        description="The owner or an admin will be asked to cancel this job card. You will be notified when they decide."
        onClose={() => setCancelSheetOpen(false)}
        onSubmit={reason => requestChange('job_card_cancellation', { reason })}
      />
    </View>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },
  stackedAction: { marginTop: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  infoTextContainer: { flex: 1 },
  infoTitle: { fontFamily: fonts.display, fontSize: 16, fontWeight: 'bold', color: colors.textPrimary },
  infoSubtitle: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  complaintRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10, gap: 10 },
  complaintText: { flex: 1, fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  subLabel: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginBottom: 10 },
  detailsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 4 },
  detailItem: { flex: 1, minWidth: '45%' },
  detailLabel: { fontSize: 13, color: colors.textMuted, marginBottom: 2 },
  detailValue: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  odometerEdit: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 32 },
  odometerEditText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  requestedInline: { marginTop: 4, fontSize: 12, fontWeight: '700', color: colors.warning },
  emptyText: { fontSize: 14, color: colors.textMuted },
  notesBox: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  notesTitle: { fontSize: 13, color: colors.textMuted, marginBottom: 2 },
  notesText: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },

  // Mechanic assignment
  mechanicBlock: { marginBottom: 4 },
  mechanicSaving: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4, marginBottom: 8 },
  mechanicSavingText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },

  // Timeline
  timelineRow: { flexDirection: 'row', gap: 12 },
  timelineRail: { alignItems: 'center', width: 16 },
  timelineDot: {
    width: 10, height: 10, borderRadius: radius.full, marginTop: 4,
    backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.borderStrong,
  },
  timelineDotActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  // Fills the gap between one dot and the next; the last entry has none.
  timelineLine: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 4 },
  timelineBody: { flex: 1, paddingBottom: 16 },
  timelineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timelineStatus: { fontSize: 14, fontWeight: '700', color: colors.textSecondary },
  timelineStatusActive: { color: colors.primary },
  timelineDate: { fontSize: 12, color: colors.textMuted },
  timelineMeta: { fontSize: 13, color: colors.textMuted, marginTop: 1 },
  timelineNotes: { fontSize: 14, lineHeight: 20, color: colors.textSecondary, marginTop: 6 },


  // Estimation items
  estSubheading: { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  estItemRow: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  estItemName: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  estItemMeta: { fontFamily: fonts.display, fontSize: 12, fontWeight: '400', color: colors.textMuted, marginTop: 1 },
  estItemTotal: { fontFamily: fonts.display, fontSize: 14, fontWeight: '700', color: colors.textPrimary },





});
