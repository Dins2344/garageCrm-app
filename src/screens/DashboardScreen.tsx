import React, { useState, useCallback } from 'react';
import { formatMoney } from '../utils/format';
import { View, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { Text } from '../components/Text';
import { useFocusEffect } from '@react-navigation/native';
import { getDashboardStats, DashboardStats } from '../api/dashboardService';
import { useGarage } from '../context/GarageContext';
import { useAuth } from '../context/AuthContext';
import MonthlyBusinessCard from '../components/MonthlyBusinessCard';
import Toast from 'react-native-toast-message';
import Card from '../components/Card';
import { statusTone } from '../components/Badge';
import ResponsiveScreen from '../components/ResponsiveScreen';
import { TAB_BAR_CLEARANCE } from '../components/FloatingTabBar';
import type { MainTabScreenProps } from '../types/navigation';
import { colors, fonts, tones } from '../theme';

type Props = MainTabScreenProps<'Dashboard'>;

// Mirrors StatusStepper's color scheme so a job status means the same
// color everywhere in the app.
const STATUS_LABELS: Record<string, string> = {
  new: 'New',
  estimation_sent: 'Estimation Sent',
  approved: 'Approved',
  in_progress: 'In Progress',
  quality_check: 'Quality Check',
  ready_for_pickup: 'Ready for Pickup',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const BAR_MAX_HEIGHT = 110;

export default function DashboardScreen(_props: Props) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { activeGarageId, locale } = useGarage();
  const { hasRole } = useAuth();

  const fetchStats = async () => {
    try {
      const { data } = await getDashboardStats();
      setStats(data);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to load dashboard' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Refetch on focus so the charts are current every time the tab is opened,
  // not just on first mount — same rationale as HomeScreen.
  useFocusEffect(
    useCallback(() => {
      fetchStats();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeGarageId])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  if (loading) {
    return (
      <ResponsiveScreen>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading Dashboard...</Text>
        </View>
      </ResponsiveScreen>
    );
  }

  const formatCurrency = (amount?: number) => formatMoney(amount, locale);

  const weeklyRevenue = stats?.weeklyRevenue || [];
  const maxWeekly = Math.max(1, ...weeklyRevenue.map(d => d.revenue));

  const statusEntries = Object.entries(stats?.jobStatusBreakdown || {}).filter(([, count]) => count > 0);
  const maxStatusCount = Math.max(1, ...statusEntries.map(([, count]) => count));

  const staffAchievement = [...(stats?.staffAchievement || [])]
    .sort((a, b) => b.totalLabor - a.totalLabor)
    .slice(0, 6);
  const maxStaffLabor = Math.max(1, ...staffAchievement.map(s => s.totalLabor));

  return (
    <ResponsiveScreen>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* ── Monthly business figures — owner/admin, the roles who see expenses ── */}
        {hasRole('owner', 'admin') && <MonthlyBusinessCard />}

        {/* ── Weekly Revenue ── */}
        <Card title="Weekly Revenue">
          {weeklyRevenue.length === 0 ? (
            <Text style={styles.emptyText}>No revenue data yet</Text>
          ) : (
            <View style={styles.barChartRow}>
              {weeklyRevenue.map((d, i) => {
                const barHeight = Math.max(4, (d.revenue / maxWeekly) * BAR_MAX_HEIGHT);
                return (
                  <View key={i} style={styles.barCol}>
                    <Text style={styles.barValue} numberOfLines={1}>
                      {d.revenue > 0 ? `${locale.currency} ${Math.round(d.revenue / 1000)}k` : ''}
                    </Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.bar, { height: barHeight }]} />
                    </View>
                    <Text style={styles.barLabel}>{d.label}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </Card>

        {/* ── Job Status Breakdown ── */}
        <Card title="Job Status Breakdown">
          {statusEntries.length === 0 ? (
            <Text style={styles.emptyText}>No job cards yet</Text>
          ) : (
            statusEntries.map(([status, count]) => (
              <View key={status} style={styles.hBarRow}>
                <Text style={styles.hBarLabel} numberOfLines={1}>{STATUS_LABELS[status] || status}</Text>
                <View style={styles.hBarTrack}>
                  <View style={[
                    styles.hBarFill,
                    { width: `${(count / maxStatusCount) * 100}%`, backgroundColor: tones[statusTone(status)].fg }
                  ]} />
                </View>
                <Text style={styles.hBarValue}>{count}</Text>
              </View>
            ))
          )}
        </Card>

        {/* ── Staff Performance ── */}
        <Card title="Staff Performance">
          {staffAchievement.length === 0 ? (
            <Text style={styles.emptyText}>No completed jobs yet</Text>
          ) : (
            staffAchievement.map(s => (
              <View key={s._id} style={styles.staffRow}>
                <View style={styles.staffHeader}>
                  <Text style={styles.staffName} numberOfLines={1}>{s.staffName}</Text>
                  <Text style={styles.staffValue}>{formatCurrency(s.totalLabor)}</Text>
                </View>
                <View style={styles.staffTrack}>
                  <View style={[
                    styles.hBarFill,
                    { width: `${(s.totalLabor / maxStaffLabor) * 100}%`, backgroundColor: colors.primary }
                  ]} />
                </View>
                <Text style={styles.staffMeta}>{s.jobCount} job{s.jobCount !== 1 ? 's' : ''}</Text>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: TAB_BAR_CLEARANCE + 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: colors.textMuted,
  },

  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: 20,
  },

  // Weekly revenue bar chart
  barChartRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
  },
  barValue: { fontSize: 11, fontWeight: '600', color: colors.textMuted, marginBottom: 4 },
  barTrack: { width: 22, height: BAR_MAX_HEIGHT, justifyContent: 'flex-end' },
  bar: { width: 22, backgroundColor: colors.primary },
  barLabel: { fontSize: 12, color: colors.textMuted, marginTop: 8 },

  // Horizontal bars (job status / staff)
  hBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  hBarLabel: { width: 116, fontSize: 13, color: colors.textSecondary },
  hBarTrack: { flex: 1, height: 8, backgroundColor: colors.surfaceSunken },
  hBarFill: {
    height: '100%',
  },
  hBarValue: { width: 36, textAlign: 'right', fontFamily: fonts.display, fontSize: 14, fontWeight: '700', color: colors.textPrimary },

  // Staff performance
  staffRow: {
    marginBottom: 16,
  },
  staffHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  staffName: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  staffValue: { fontFamily: fonts.display, fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  // No `flex`: this one sits in a column, where `flex: 1` would collapse it.
  staffTrack: { height: 8, backgroundColor: colors.surfaceSunken },
  staffMeta: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
});
