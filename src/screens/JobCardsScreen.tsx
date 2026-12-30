import React, { useState, useCallback, useRef } from 'react';
import { formatMoney } from '../utils/format';
import { View, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, ListRenderItem } from 'react-native';
import { Text } from '../components/Text';
import { useFocusEffect } from '@react-navigation/native';
import { getJobCards } from '../api/jobCardService';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { useGarage } from '../context/GarageContext';
import { useDebounce } from '../hooks/useDebounce';
import Badge from '../components/Badge';
import Chip, { ChipRow } from '../components/Chip';
import EmptyState from '../components/EmptyState';
import Fab, { FAB_CLEARANCE } from '../components/Fab';
import SearchBox from '../components/SearchBox';
import ResponsiveScreen from '../components/ResponsiveScreen';
import type { MainTabScreenProps } from '../types/navigation';
import type { JobCard, JobStatus } from '../types/models';
import { colors, fonts } from '../theme';

const PAGE_LIMIT = 10;

type Props = MainTabScreenProps<'JobCards'>;

// The filter chips, in workflow order. Values match backend/types/domain.ts.
const STATUS_FILTERS: { value: JobStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'estimation_sent', label: 'Estimation Sent' },
  { value: 'approved', label: 'Approved' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'quality_check', label: 'Quality Check' },
  { value: 'ready_for_pickup', label: 'Ready for Pickup' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function JobCardsScreen({ navigation }: Props) {
  const { activeGarageId, locale } = useGarage();
  const [jobCards, setJobCards] = useState<JobCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [search, setSearch] = useState('');
  // One request per pause in typing, not per keystroke.
  const debouncedSearch = useDebounce(search);
  // Any number of statuses; [] means all. Sent comma-joined — the API matches any of them.
  const [statuses, setStatuses] = useState<JobStatus[]>([]);
  const [page, setPage] = useState(1);
  const isFetchingMore = useRef(false);

  const fetchJobCards = async (currentPage = 1, isRefresh = false) => {
    if (currentPage > 1 && isFetchingMore.current) return;

    if (currentPage > 1) {
      isFetchingMore.current = true;
      setLoadingMore(true);
    } else if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const { data } = await getJobCards({
        search: debouncedSearch,
        status: statuses.join(',') || undefined,
        page: currentPage,
        limit: PAGE_LIMIT
      });

      setHasMore(data.length === PAGE_LIMIT);

      if (currentPage === 1) {
        setJobCards(data);
      } else {
        setJobCards(prev => [...prev, ...data]);
      }
    } catch {
      // `page` already advanced in handleLoadMore, so leaving hasMore true let
      // onEndReached walk page 2, 3, 4... on every failure. Pull-to-refresh resets it.
      if (currentPage > 1) setHasMore(false);
      Toast.show({ type: 'error', text1: 'Failed to load job cards' });
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
      isFetchingMore.current = false;
    }
  };

  useFocusEffect(
    useCallback(() => {
      setPage(1);
      setHasMore(true);
      fetchJobCards(1);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedSearch, statuses, activeGarageId])
  );

  const toggleStatus = (value: JobStatus) =>
    setStatuses(prev => (prev.includes(value) ? prev.filter(s => s !== value) : [...prev, value]));

  const onRefresh = () => {
    setPage(1);
    setHasMore(true);
    fetchJobCards(1, true);
  };

  const handleLoadMore = () => {
    if (!hasMore || isFetchingMore.current || loadingMore) return;
    const nextPage = page + 1;
    setPage(nextPage);
    fetchJobCards(nextPage);
  };


  // Wrapped in useCallback so FlatList doesn't get a new renderItem identity
  // on every keystroke in the search box — see CONTRIBUTING.md Performance Conventions.
  const renderItem: ListRenderItem<JobCard> = useCallback(({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('JobCardDetail', { id: item._id })}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.jobNumber}>{item.jobCardNumber}</Text>
        <Badge status={item.status} label={item.status} />
      </View>
      <View style={styles.cardBody}>
        <View style={styles.row}>
          <Ionicons name="car-outline" size={16} color={colors.textMuted} />
          <Text style={styles.bodyText}>
            {typeof item.vehicle === 'object' ? `${item.vehicle?.licensePlate} (${item.vehicle?.make})` : ''}
          </Text>
        </View>
        <View style={styles.row}>
          <Ionicons name="person-outline" size={16} color={colors.textMuted} />
          <Text style={styles.bodyText}>
            {typeof item.customer === 'object' ? `${item.customer?.name} - ${item.customer?.phone}` : ''}
          </Text>
        </View>
        <View style={[styles.row, { marginTop: 8 }]}>
          <Text style={styles.priceText}>
            Est: {item.estimation?.grandTotal ? formatMoney(item.estimation.grandTotal, locale) : 'Pending'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  ), [navigation, locale]);

  const keyExtractor = useCallback((item: JobCard) => item._id, []);

  return (
    <ResponsiveScreen>
    <View style={styles.container}>
      <SearchBox
        containerStyle={styles.search}
        placeholder="Search job no., plate, make, model or customer..."
        value={search}
        onChangeText={setSearch}
      />

      {/* Multi-select: each chip toggles on its own; "All" clears them. */}
      <ChipRow testID="status-filter">
        <Chip label="All" selected={statuses.length === 0} onPress={() => setStatuses([])} testID="status-chip-all" />
        {STATUS_FILTERS.map(({ value, label }) => (
          <Chip key={value} label={label} selected={statuses.includes(value)} onPress={() => toggleStatus(value)} testID={`status-chip-${value}`} />
        ))}
      </ChipRow>

      {loading && page === 1 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={jobCards}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginVertical: 20 }} color={colors.primary} /> : null}
          ListEmptyComponent={
            <EmptyState
              icon="clipboard-outline"
              title="No job cards found"
              message={statuses.length > 0 ? 'Try a different status filter' : undefined}
            />
          }
        />
      )}

      <Fab onPress={() => navigation.navigate('CreateJobCard')} testID="add-job-card-fab" label="New job card" />
    </View>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  search: { margin: 16, marginBottom: 12 },
  listContainer: { paddingHorizontal: 16, paddingBottom: FAB_CLEARANCE },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 10 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 },
  jobNumber: {
    fontFamily: fonts.display, fontSize: 16,
    fontWeight: 'bold',
    color: colors.primary,
  },
  cardBody: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bodyText: {
    fontSize: 14,
    color: colors.textMuted,
  },
  priceText: { fontFamily: fonts.display, fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
