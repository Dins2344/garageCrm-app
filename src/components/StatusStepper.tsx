import React, { ComponentProps } from 'react';
import { View, StyleSheet } from 'react-native';
import Badge from './Badge';
import Button from './Button';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, tones } from '../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface StatusStep {
  value: string;
  label: string;
  icon: IconName;
}

const STATUS_FLOW: StatusStep[] = [
  { value: 'new',              label: 'New',              icon: 'add-circle-outline' },
  { value: 'estimation_sent',  label: 'Estimation Sent',  icon: 'send-outline' },
  { value: 'approved',         label: 'Approved',         icon: 'checkmark-circle-outline' },
  { value: 'in_progress',      label: 'In Progress',      icon: 'construct-outline' },
  { value: 'quality_check',    label: 'Quality Check',    icon: 'shield-checkmark-outline' },
  { value: 'ready_for_pickup', label: 'Ready for Pickup', icon: 'car-outline' },
  { value: 'delivered',        label: 'Delivered',        icon: 'checkmark-done-outline' },
];

export interface StatusStepperProps {
  currentStatus: string;
  onStatusChange: (newStatus: string) => void;
  updating?: boolean;
  hasInvoice?: boolean;
  /** False for staff, who raise a cancellation request instead. Defaults to true. */
  canCancel?: boolean;
}

/**
 * Visual pipeline stepper for job card status.
 */
export default function StatusStepper({ currentStatus, onStatusChange, updating, hasInvoice, canCancel = true }: StatusStepperProps) {
  const currentIndex = STATUS_FLOW.findIndex(s => s.value === currentStatus);
  const isCancelled = currentStatus === 'cancelled';

  // User can only move to the *next* step or cancel
  const nextStep = currentIndex >= 0 && currentIndex < STATUS_FLOW.length - 1
    ? STATUS_FLOW[currentIndex + 1]
    : null;

  // Block "delivered" if no invoice
  const deliveredBlocked = nextStep?.value === 'delivered' && !hasInvoice;

  return (
    <View>
      {/* Pipeline visualization */}
      <View style={styles.pipeline}>
        {STATUS_FLOW.map((step, i) => {
          const isPast = !isCancelled && i < currentIndex;
          const isCurrent = !isCancelled && i === currentIndex;

          return (
            <View key={step.value} style={styles.stepRow}>
              {/* Connector line (above) */}
              {i > 0 && (
                <View style={[styles.connectorLine, (isPast || isCurrent) && styles.connectorDone]} />
              )}

              {/* Step node */}
              <View style={styles.stepNode}>
                <View style={[
                  styles.circle,
                  isCurrent && styles.circleCurrent,
                  isPast && styles.circleDone,
                ]}>
                  {isPast ? (
                    <Ionicons name="checkmark" size={14} color={colors.textOnPrimary} />
                  ) : isCurrent ? (
                    <Ionicons name={step.icon} size={14} color={colors.textOnPrimary} />
                  ) : (
                    <View style={styles.futureDot} />
                  )}
                </View>

                <Text style={[
                  styles.stepLabel,
                  isCurrent && styles.stepLabelCurrent,
                  isPast && styles.stepLabelDone,
                ]} numberOfLines={2}>
                  {step.label}
                </Text>

                {isCurrent && <Badge label="Current" tone="info" />}
              </View>
            </View>
          );
        })}
      </View>

      {/* Cancelled state */}
      {isCancelled && (
        <View style={styles.cancelledBanner}>
          <Ionicons name="close-circle" size={20} color={colors.danger} />
          <Text style={styles.cancelledText}>This job card has been cancelled</Text>
        </View>
      )}

      {/* Action buttons */}
      {!isCancelled && (
        <View style={styles.actions}>
          {nextStep && !deliveredBlocked && (
            <Button
              label={`Move to: ${nextStep.label}`}
              iconRight="arrow-forward"
              onPress={() => onStatusChange(nextStep.value)}
              loading={updating}
            />
          )}

          {deliveredBlocked && (
            <View style={styles.blockedBanner}>
              <Ionicons name="lock-closed-outline" size={18} color={colors.warning} />
              <View style={{ flex: 1 }}>
                <Text style={styles.blockedTitle}>Invoice Required</Text>
                <Text style={styles.blockedSub}>Generate an invoice before marking as delivered</Text>
              </View>
            </View>
          )}

          {currentStatus !== 'delivered' && canCancel && (
            <Button label="Cancel Job" variant="secondary" onPress={() => onStatusChange('cancelled')} disabled={updating} />
          )}

          {currentStatus === 'delivered' && (
            <View style={styles.completedBanner}>
              <Ionicons name="checkmark-done-circle" size={22} color={colors.success} />
              <Text style={styles.completedText}>Job completed & delivered</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({

  pipeline: { marginBottom: 16 },

  stepRow: { alignItems: 'flex-start' },

  connectorLine: { width: 2, height: 16, backgroundColor: colors.border, marginLeft: 13 },

  connectorDone: { backgroundColor: colors.success },

  stepNode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },

  circle: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },

  circleCurrent: { backgroundColor: colors.primary, borderColor: colors.primary },
  circleDone: { backgroundColor: colors.success, borderColor: colors.success },

  futureDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.borderStrong,
  },

  stepLabel: { fontSize: 14, color: colors.textFaint, flexShrink: 1 },

  stepLabelCurrent: { color: colors.primary, fontWeight: '700' },
  stepLabelDone: { color: colors.success, fontWeight: '500' },


  // Cancelled
  cancelledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    padding: 12,
    marginTop: 4,
  },
  cancelledText: { fontSize: 14, color: colors.danger, fontWeight: '600' },

  // Actions
  actions: { gap: 10 },



  blockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.sm,
    padding: 12,
    borderWidth: 1,
    borderColor: tones.warning.edge,
  },
  blockedTitle: { fontSize: 14, fontWeight: '700' },
  blockedSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  completedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.successSoft,
    borderRadius: radius.sm,
    padding: 14,
  },
  completedText: { fontSize: 14, color: colors.success, fontWeight: '700' },
});
