import React, { useCallback, useState } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { Text } from '../components/Text';
import { useFocusEffect } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import EmptyState from '../components/EmptyState';
import Segmented from '../components/Segmented';
import ResponsiveScreen from '../components/ResponsiveScreen';
import RequestStatusPill from '../components/RequestStatusPill';
import { getChangeRequests } from '../api/changeRequestService';
import { useAuth } from '../context/AuthContext';
import { useGarage } from '../context/GarageContext';
import { requestTypeLabel } from '../utils/changeRequests';
import { formatDate } from '../utils/format';
import { REQUESTS_FETCH_LIMIT } from '../utils/constants';
import type { RootStackScreenProps } from '../types/navigation';
import type { ChangeRequest } from '../types/models';
import { colors, spacing, type } from '../theme';

type Props = RootStackScreenProps<'Requests'>;
type Tab = 'pending' | 'all';

/** Owners and admins: Pending | All for the branch. Everyone else: what they raised. */
export default function RequestsScreen({ navigation }: Props) {
  const { hasRole } = useAuth();
  const { activeGarageId, locale } = useGarage();
  const isApprover = hasRole('owner', 'admin');
  const [tab, setTab] = useState<Tab>(isApprover ? 'pending' : 'all');
  const [requests, setRequests] = useState<ChangeRequest[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      // ponytail: newest REQUESTS_FETCH_LIMIT only; add onEndReached paging when a branch outgrows it.
      const res = await getChangeRequests({ status: tab === 'pending' ? 'pending' : undefined, limit: REQUESTS_FETCH_LIMIT });
      setRequests(res.data);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to load requests' });
      setRequests(prev => prev ?? []);
    } finally {
      setRefreshing(false);
    }
    // activeGarageId: a branch switch must reload the list.
  }, [tab, activeGarageId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const switchTab = (next: Tab) => { setRequests(null); setTab(next); };

  return (
    <ResponsiveScreen>
      <View style={s.container}>
        {isApprover && (
          <View style={s.tabs}>
            <Segmented<Tab> value={tab} onChange={switchTab} options={[{ value: 'pending', label: 'Pending' }, { value: 'all', label: 'All' }]} />
          </View>
        )}
        {requests === null ? (
          <ActivityIndicator style={s.loader} size="large" color={colors.primary} />
        ) : (
          <FlatList
            data={requests}
            keyExtractor={r => r._id}
            contentContainerStyle={s.list}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
            ListEmptyComponent={
              <EmptyState
                icon="file-tray-outline"
                title="No requests"
                message={isApprover
                  ? (tab === 'pending' ? 'Nothing is waiting for a decision.' : 'Requests your staff raise appear here.')
                  : 'Requests you raise from a job card or invoice appear here.'}
              />
            }
            renderItem={({ item }) => (
              <TouchableOpacity style={s.row} onPress={() => navigation.navigate('ChangeRequestDetail', { id: item._id })} accessibilityRole="button">
                <View style={s.rowMain}>
                  <Text style={s.rowTitle}>{requestTypeLabel(item.type)}</Text>
                  <Text style={s.rowSub}>
                    {item.targetLabel} · {item.requestedBy?.name ?? 'A former staff member'} · {formatDate(item.createdAt, locale, { day: 'numeric', month: 'short' })}
                  </Text>
                </View>
                <RequestStatusPill status={item.status} />
              </TouchableOpacity>
            )}
          />
        )}
      </View>
    </ResponsiveScreen>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  tabs: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  loader: { marginTop: spacing.xxxl },
  list: { padding: spacing.lg, gap: spacing.sm },
  row: { 
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  rowMain: { flex: 1, gap: 2 },
  rowTitle: { fontSize: type.subtitle, fontWeight: '600', color: colors.textPrimary },
  rowSub: { fontSize: type.label, lineHeight: 18, color: colors.textMuted },
});
