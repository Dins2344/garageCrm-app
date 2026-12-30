import React, { useState, useCallback, ComponentProps } from 'react';
import { formatMoney, formatNumber, formatDate as fmtDate } from '../utils/format';
import {
  View, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity,
  SafeAreaView, StatusBar, Platform
} from 'react-native';
import { Text } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet from '../components/BottomSheet';
import { useFocusEffect } from '@react-navigation/native';
import { getDashboardStats, DashboardStats } from '../api/dashboardService';
import { useAuth } from '../context/AuthContext';
import { useGarage } from '../context/GarageContext';
import { useUnreadNotifications } from '../hooks/useUnreadNotifications';
import Toast from 'react-native-toast-message';
import Card from '../components/Card';
import WebAppBanner from '../components/WebAppBanner';
import ResponsiveScreen from '../components/ResponsiveScreen';
import { TAB_BAR_CLEARANCE } from '../components/FloatingTabBar';
import type { MainTabScreenProps } from '../types/navigation';
import type { Garage, Role } from '../types/models';
import { colors, fonts, radius } from '../theme';

type Props = MainTabScreenProps<'Home'>;
type IconName = ComponentProps<typeof Ionicons>['name'];

interface ShortcutItem {
  /** The one committing action on the grid, on signal orange. */
  accent?: boolean;
  label: string;
  icon: IconName;
  onPress: () => void;
  roles?: Role[];
}

/** A single outstanding-work row in the "Needs Attention" block. */
interface AttentionItem {
  key: string;
  show: boolean;
  icon: IconName;
  color: string;
  title: string;
  subtitle: string;
  /** Omitted when the app has nowhere to send the user for this item. */
  onPress?: () => void;
}

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

interface BranchSwitcherProps {
  garages: Garage[];
  activeGarageId: string | null;
  onSwitch: (garageId: string) => void;
}

// Defined at module scope — see the identical note elsewhere in this app
// (e.g. AddBranchModal in SettingsScreen.tsx): a component defined inside
// another component's render body loses state on every re-render.
function BranchSwitcher({ garages, activeGarageId, onSwitch }: BranchSwitcherProps) {
  const [visible, setVisible] = useState(false);
  const activeGarage = garages.find(g => g._id === activeGarageId);

  return (
    <>
      <TouchableOpacity style={styles.branchSwitcher} activeOpacity={0.7} onPress={() => setVisible(true)}>
        <Ionicons name="business-outline" size={20} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.branchSwitcherLabel}>Active Branch</Text>
          <Text style={styles.branchSwitcherName} numberOfLines={1}>{activeGarage?.name || 'Select branch'}</Text>
        </View>
        <Ionicons name="chevron-down" size={18} color={colors.textFaint} />
      </TouchableOpacity>

      <BottomSheet
        visible={visible}
        onClose={() => setVisible(false)}
        title="Switch Branch"
        maxHeight="70%"
        bodyStyle={styles.sheetList}
      >
        {garages.map(g => {
          const isActive = g._id === activeGarageId;
          return (
            <TouchableOpacity
              key={g._id}
              style={[styles.branchOption, isActive && styles.branchOptionActive]}
              onPress={() => { onSwitch(g._id); setVisible(false); }}
              activeOpacity={0.6}
            >
              <Ionicons name={isActive ? 'radio-button-on' : 'radio-button-off'} size={20} color={isActive ? colors.primary : colors.textFaint} />
              <Text style={[styles.branchOptionText, isActive && styles.branchOptionTextActive]} numberOfLines={1}>
                {g.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </BottomSheet>
    </>
  );
}

export default function HomeScreen({ navigation }: Props) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { user, hasRole } = useAuth();
  const { activeGarageId, garages, switchGarage, locale } = useGarage();
  const { count: unread, refresh: refreshUnread } = useUnreadNotifications();

  const fetchDashboard = async () => {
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

  // Refetch every time the screen comes into focus (not just on mount), so
  // "Today's Status" and the stats reflect anything done elsewhere in the app
  // — e.g. creating a job card or approving an estimation — the moment the
  // user lands back on Home. Same pattern as JobCardsScreen/InvoicesScreen.
  useFocusEffect(
    useCallback(() => {
      fetchDashboard();
      refreshUnread();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeGarageId])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboard();
  };

  if (loading) {
    return (
      <ResponsiveScreen>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </ResponsiveScreen>
    );
  }

  const formatCurrency = (amount?: number) => formatMoney(amount, locale);

  const activeGarageName = garages.find(g => g._id === activeGarageId)?.name;
  const pendingEstimations = stats?.overview?.pendingEstimations || 0;
  const activeJobCards = stats?.overview?.activeJobCards || 0;
  const remindersCount = stats?.upcomingReminders?.length || 0;

  // A full grid rather than a trimmed one: tapping a big labelled tile is the
  // fastest way into a section even when the tab bar also has it, and the row
  // wraps, so extra entries cost nothing but a second line.
  const quickActions: ShortcutItem[] = [
    { label: 'New Job Card', icon: 'add-circle', accent: true, onPress: () => navigation.navigate('CreateJobCard'), roles: ['owner', 'admin', 'service_advisor'] },
    { label: 'Job Cards', icon: 'clipboard', onPress: () => navigation.navigate('JobCards') },
    { label: 'Vehicles', icon: 'car-sport', onPress: () => navigation.navigate('Vehicles') },
    { label: 'Customers', icon: 'people', onPress: () => navigation.navigate('Customers'), roles: ['owner', 'admin', 'service_advisor', 'receptionist'] },
    { label: 'Invoices', icon: 'document-text', onPress: () => navigation.navigate('Invoices') },
    { label: 'Requests', icon: 'file-tray-full', onPress: () => navigation.navigate('Requests') },
    { label: 'Dashboard', icon: 'bar-chart', onPress: () => navigation.navigate('Dashboard') },
    { label: 'Staff', icon: 'people-circle', onPress: () => navigation.navigate('Staff'), roles: ['owner', 'admin'] },
    { label: 'Settings', icon: 'settings', onPress: () => navigation.navigate('Settings') },
  ];

  const visibleQuickActions = quickActions.filter(item => !item.roles || hasRole(...item.roles));

  // ── Needs Attention ──
  // The things a garage actually has to DO today, gathered into one block near
  // the top. Each row is only rendered when its count is non-zero, and the
  // whole section disappears when there's nothing outstanding — an empty
  // "0 pending" row is noise, not information.
  const readyForPickup = stats?.overview?.readyForPickup || 0;
  const unpaidCount = stats?.unpaid?.count || 0;
  const unpaidTotal = stats?.unpaid?.total || 0;
  const nextReminderDate = stats?.upcomingReminders
    ?.map(r => r.nextServiceDate)
    .filter(Boolean)
    .sort()[0];

  // Annotated on the literal, not on the .filter() result: the contextual type
  // is what narrows `icon` to Ionicons' name union instead of plain string.
  const allAttentionItems: AttentionItem[] = [
    {
      key: 'estimations',
      show: pendingEstimations > 0,
      icon: 'alert-circle',
      color: colors.warning,
      title: `${pendingEstimations} estimation${pendingEstimations > 1 ? 's' : ''} awaiting approval`,
      subtitle: 'Follow up so the work can start',
      onPress: () => navigation.navigate('JobCards'),
    },
    {
      key: 'pickup',
      show: readyForPickup > 0,
      icon: 'checkmark-done-circle',
      color: colors.success,
      title: `${readyForPickup} vehicle${readyForPickup > 1 ? 's' : ''} ready for pickup`,
      subtitle: 'Let the customer know it’s done',
      onPress: () => navigation.navigate('JobCards'),
    },
    {
      key: 'unpaid',
      show: unpaidCount > 0,
      icon: 'card',
      color: colors.danger,
      title: `${unpaidCount} unpaid invoice${unpaidCount > 1 ? 's' : ''}`,
      subtitle: `${formatCurrency(unpaidTotal)} outstanding`,
      onPress: () => navigation.navigate('Invoices'),
    },
    {
      key: 'reminders',
      show: remindersCount > 0,
      icon: 'calendar',
      color: colors.primary,
      title: `${remindersCount} service${remindersCount > 1 ? 's' : ''} due soon`,
      // No destination: there is no reminders screen in the app yet, and a row
      // that looks tappable but goes nowhere is worse than a plain one.
      subtitle: nextReminderDate
        ? `Next on ${fmtDate(nextReminderDate, locale, { day: 'numeric', month: 'short' })}`
        : 'Reach out to these customers',
    },
  ];
  const attentionItems = allAttentionItems.filter(item => item.show);

  return (
    <ResponsiveScreen>
    <SafeAreaView style={styles.safeArea}>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* ── Header ── */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greetingSmall}>{getGreeting()}, {user?.name?.split(' ')[0]}</Text>
          <Text style={styles.greetingBold} numberOfLines={1}>{activeGarageName || 'Your Garage'}</Text>
        </View>
        <TouchableOpacity
          style={styles.bell}
          onPress={() => navigation.navigate('Notifications')}
          accessibilityRole="button"
          accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
          testID="notifications-bell"
        >
          <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
          {unread > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unread > 99 ? '99+' : unread}</Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.avatar} onPress={() => navigation.navigate('Settings')} activeOpacity={0.8}>
          <Text style={styles.avatarText}>{user?.name?.charAt(0)?.toUpperCase()}</Text>
        </TouchableOpacity>
      </View>

      {/* Above the fold, unlike WebAppBanner below: this one explains the
          numbers directly under it, so it is useless further down the page. */}

      {/* ── Branch switcher (owners only) ── */}
      {hasRole('owner') && (
        <BranchSwitcher garages={garages} activeGarageId={activeGarageId} onSwitch={switchGarage} />
      )}

      {/* ── Needs Attention ──
          The first thing under the header, because "what do I have to do
          today?" is the question someone opens the app to ask.

          This replaced a separate "Today's Status" hero that derived its
          headline from the same pendingEstimations/activeJobCards figures —
          so the screen stated the same fact twice, in two different visual
          styles, one directly above the other. The all-clear branch below is
          what that hero contributed that this block didn't. */}
      {attentionItems.length === 0 ? (
        <View style={styles.allClearCard} testID="all-clear">
          <Ionicons name="checkmark-circle" size={22} color={colors.success} />
          <View style={{ flex: 1 }}>
            <Text style={styles.attentionTitle}>All clear</Text>
            <Text style={styles.attentionSub}>
              {activeJobCards > 0
                ? `${activeJobCards} job${activeJobCards > 1 ? 's' : ''} in progress, nothing waiting on you`
                : 'Nothing needs your attention right now'}
            </Text>
          </View>
        </View>
      ) : (
        <Card title="Needs Attention" noPadding testID="needs-attention">
          {attentionItems.map((item, index) => {
            const rowStyle = [
              styles.attentionRow,
              index === attentionItems.length - 1 && styles.attentionRowLast,
            ];
            const body = (
              <>
                <Ionicons name={item.icon} size={22} color={item.color} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.attentionTitle}>{item.title}</Text>
                  <Text style={styles.attentionSub}>{item.subtitle}</Text>
                </View>
                {/* Chevron only where tapping actually goes somewhere. */}
                {item.onPress && <Ionicons name="chevron-forward" size={18} color={colors.borderStrong} />}
              </>
            );

            return item.onPress ? (
              <TouchableOpacity key={item.key} style={rowStyle} activeOpacity={0.6} onPress={item.onPress}>
                {body}
              </TouchableOpacity>
            ) : (
              <View key={item.key} style={rowStyle}>{body}</View>
            );
          })}
        </Card>
      )}

      {/* ── Quick Actions ── */}
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.shortcutRow} testID="quick-actions">
        {visibleQuickActions.map(item => (
          <TouchableOpacity
            key={item.label}
            style={[styles.shortcutItem, item.accent && styles.shortcutItemAccent]}
            activeOpacity={0.7}
            onPress={item.onPress}
            accessibilityRole="button"
          >
            <Ionicons name={item.icon} size={22} color={item.accent ? colors.onAccent : colors.primary} />
            <Text style={[styles.shortcutLabel, item.accent && styles.shortcutLabelAccent]} numberOfLines={1}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Today ──
          Only figures about TODAY. Pending estimations used to sit in this
          grid as well, which meant the same number was on screen three times:
          in the status card, here, and again in the overview list below. */}
      <Text style={styles.sectionTitle}>Today</Text>
      <View style={styles.statsGrid}>
        <TouchableOpacity style={styles.statCard} activeOpacity={0.7} onPress={() => navigation.navigate('JobCards')}>
          <Ionicons name="clipboard-outline" size={18} color={colors.primary} />
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{activeJobCards}</Text>
          <Text style={styles.statLabel}>Active Job Cards</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.statCard} activeOpacity={0.7} onPress={() => navigation.navigate('JobCards')}>
          <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{stats?.overview?.todayJobCards || 0}</Text>
          <Text style={styles.statLabel}>New Jobs Today</Text>
        </TouchableOpacity>
        <View style={styles.statCard}>
          <Ionicons name="cash-outline" size={18} color={colors.primary} />
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(stats?.revenue?.today)}</Text>
          <Text style={styles.statLabel}>Today's Revenue</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="calendar-outline" size={18} color={colors.primary} />
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(stats?.revenue?.month)}</Text>
          <Text style={styles.statLabel}>This Month</Text>
        </View>
      </View>

      {/* ── Business totals ──
          Slow-moving reference numbers, so they sit last: useful to glance at,
          never the reason someone opened the app. */}
      <View style={styles.totalsRow}>
        <TouchableOpacity
          style={styles.totalItem}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('Customers')}
        >
          <Ionicons name="people-outline" size={18} color={colors.textMuted} />
          <Text style={styles.totalValue}>{formatNumber(stats?.overview?.totalCustomers, locale)}</Text>
          <Text style={styles.totalLabel}>Customers</Text>
        </TouchableOpacity>
        <View style={styles.totalDivider} />
        <TouchableOpacity
          style={styles.totalItem}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('Vehicles')}
        >
          <Ionicons name="car-outline" size={18} color={colors.textMuted} />
          <Text style={styles.totalValue}>{formatNumber(stats?.overview?.totalVehicles, locale)}</Text>
          <Text style={styles.totalLabel}>Vehicles</Text>
        </TouchableOpacity>
      </View>

      {/* Moved below the fold: it's a cross-sell, and it used to sit above
          Quick Actions, pushing the actual work down the screen. */}
      <WebAppBanner />
    </ScrollView>
    </SafeAreaView>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  // SafeAreaView handles the top inset natively on iOS; Android's SafeAreaView
  // is a no-op, so it needs the status bar height added manually — same
  // pattern as InvoiceViewerScreen's header.
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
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

  // Header
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  greetingSmall: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: '500',
  },
  greetingBold: { fontFamily: fonts.display, fontSize: 24, fontWeight: '800', letterSpacing: -0.4, color: colors.textPrimary, marginTop: 2 },
  avatar: { 
    width: 44, height: 44, borderRadius: radius.full, marginLeft: 12,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink,
  },
  bell: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  bellBadge: { position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, paddingHorizontal: 4, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  bellBadgeText: { color: colors.onPrimary, fontSize: 11, fontWeight: '700' },
  avatarText: {
    color: colors.textOnPrimary,
    fontFamily: fonts.display, fontSize: 17,
    fontWeight: 'bold',
  },

  // Branch switcher (owners only)
  branchSwitcher: { 
    flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, paddingHorizontal: 14, marginBottom: 16,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong,
  },
  branchSwitcherLabel: { fontSize: 12, color: colors.textMuted },
  branchSwitcherName: { fontSize: 15, fontWeight: '600', color: colors.textPrimary, marginTop: 1 },
  sheetList: { paddingHorizontal: 0, paddingVertical: 0 },
  branchOption: { 
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 12, paddingHorizontal: 20,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  branchOptionActive: { backgroundColor: colors.surfaceMuted },
  branchOptionText: {
    flex: 1,
    fontSize: 15,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  branchOptionTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },


  // Section titles
  sectionTitle: { fontFamily: fonts.display, fontSize: 18, fontWeight: '700', letterSpacing: -0.2, color: colors.textPrimary, marginTop: 8, marginBottom: 12 },

  // Shortcuts: one ruled grid. The one-pixel gaps over a rule-coloured ground
  // are the dividers.
  shortcutRow: { 
    flexDirection: 'row', flexWrap: 'wrap', gap: 1, marginBottom: 20,
    backgroundColor: colors.border, borderWidth: 1, borderColor: colors.border,
  },
  shortcutItem: { flexGrow: 1, flexBasis: '32%', minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.surface },
  shortcutItemAccent: { backgroundColor: colors.accent },
  shortcutLabelAccent: { color: colors.onAccent, fontWeight: '700' },
  shortcutLabel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary, textAlign: 'center' },

  // Needs Attention
  // A single row with no heading: "nothing to do" should not take as much room
  // as a list of work.
  allClearCard: { 
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, marginBottom: 20,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  attentionRow: { 
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 12, paddingHorizontal: 16,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  attentionRowLast: {
    borderBottomWidth: 0,
  },
  attentionTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  attentionSub: { fontSize: 13, color: colors.textMuted, marginTop: 1 },

  // Business totals
  totalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 16,
    marginBottom: 20,
  },
  totalItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  totalDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: colors.border,
  },
  totalValue: {
    fontFamily: fonts.display, fontSize: 20,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  totalLabel: { fontSize: 13, color: colors.textMuted },

  // Stats grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: '48%',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 16,
  },
  statLabel: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  statValue: { fontFamily: fonts.display, fontSize: 20, fontWeight: '800', color: colors.textPrimary, marginTop: 10 },
});
