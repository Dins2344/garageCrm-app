import React, { useState, useCallback, useRef } from 'react';
import { formatMoney, formatDate } from '../utils/format';
import {
  View, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, StatusBar,
  ListRenderItem
} from 'react-native';
import { Text } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getInvoices } from '../api/invoiceService';
import Toast from 'react-native-toast-message';
import { useGarage } from '../context/GarageContext';
import { useDebounce } from '../hooks/useDebounce';
import Badge from '../components/Badge';
import Chip from '../components/Chip';
import EmptyState from '../components/EmptyState';
import ScreenHeader from '../components/ScreenHeader';
import SearchBox from '../components/SearchBox';
import ResponsiveScreen from '../components/ResponsiveScreen';
import type { RootStackScreenProps } from '../types/navigation';
import type { Invoice } from '../types/models';
import { colors, fonts } from '../theme';

type Props = RootStackScreenProps<'Invoices'>;

const LIMIT = 20;

export default function InvoicesScreen({ navigation }: Props) {
  const { activeGarageId, locale } = useGarage();
  const [invoices, setInvoices]     = useState<Invoice[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch]         = useState('');
  // One request per pause in typing, not per keystroke.
  const debouncedSearch = useDebounce(search);
  const [filter, setFilter]         = useState('all'); // all | unpaid | partial | paid
  const [total, setTotal]           = useState(0);
  const [page, setPage]             = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore]       = useState(true);
  // FlatList fires onEndReached repeatedly while a page is still loading, and
  // every firing closes over the same `page` -- without this the same page
  // was fetched and appended several times over (duplicate keys). A reset
  // (search, filter, focus, pull-to-refresh) always wins: it supersedes any
  // load-more still in flight, whose response is then dropped.
  const inFlight = useRef(false);
  const reqSeq = useRef(0);

  const fetchInvoices = useCallback(async (reset = false) => {
    const currentPage = reset ? 1 : page;
    if (!reset && !hasMore) return;
    if (!reset && inFlight.current) return;
    const seq = ++reqSeq.current;
    inFlight.current = true;

    if (reset) setLoading(true);
    else setLoadingMore(true);

    try {
      const params = {
        page: currentPage,
        limit: LIMIT,
        ...(debouncedSearch.trim() && { search: debouncedSearch.trim() }),
        ...(filter !== 'all' && { paymentStatus: filter }),
      };
      const res = await getInvoices(params);
      if (seq !== reqSeq.current) return;
      const data = res.data || [];

      if (reset) {
        setInvoices(data);
        setPage(2);
      } else {
        setInvoices(prev => [...prev, ...data]);
        setPage(p => p + 1);
      }

      setTotal(res.total || 0);
      setHasMore(data.length === LIMIT);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to load invoices' });
    } finally {
      if (seq === reqSeq.current) inFlight.current = false;
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [page, hasMore, debouncedSearch, filter]);

  // Re-fetch when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      setHasMore(true);
      fetchInvoices(true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedSearch, filter, activeGarageId])
  );

  const onRefresh = () => {
    setRefreshing(true);
    setHasMore(true);
    fetchInvoices(true);
  };

  const fmt = useCallback((n?: number) =>
    formatMoney(n, locale), [locale]);

  const fmtDate = useCallback((d?: string) =>
    d ? formatDate(d, locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '—', [locale]);

  // Wrapped in useCallback so FlatList doesn't get a new renderItem identity
  // on every keystroke in the search box — see CONTRIBUTING.md Performance Conventions.
  const renderItem: ListRenderItem<Invoice> = useCallback(({ item }) => {
    const balance = item.grandTotal - (item.amountPaid || 0);
    const customer = typeof item.customer === 'object' ? item.customer : null;
    const vehicle = typeof item.vehicle === 'object' ? item.vehicle : null;

    return (
      <TouchableOpacity
        style={s.card}
        onPress={() => navigation.navigate('InvoiceViewer', { invoiceId: item._id })}
        activeOpacity={0.75}
      >
        {/* Top row */}
        <View style={s.cardTop}>
          <View>
            <Text style={s.invoiceNo}>{item.invoiceNumber}</Text>
            <Text style={s.dateText}>{fmtDate(item.createdAt)}</Text>
          </View>
          <Badge status={item.paymentStatus} label={item.paymentStatus} />
        </View>

        {/* Customer & Vehicle */}
        <View style={s.metaRow}>
          <View style={s.metaItem}>
            <Ionicons name="person-outline" size={13} color={colors.textFaint} />
            <Text style={s.metaText} numberOfLines={1}>
              {customer?.name || '—'}
            </Text>
          </View>
          <View style={s.metaItem}>
            <Ionicons name="car-outline" size={13} color={colors.textFaint} />
            <Text style={s.metaText} numberOfLines={1}>
              {vehicle?.licensePlate || '—'}
            </Text>
          </View>
        </View>

        {/* Amounts */}
        <View style={s.amountRow}>
          <View>
            <Text style={s.amountLabel}>Total Amount</Text>
            <Text style={s.amountValue}>{fmt(item.grandTotal)}</Text>
          </View>
          {item.paymentStatus !== 'paid' && balance > 0 && (
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={s.dueLabel}>Balance Due</Text>
              <Text style={s.dueValue}>{fmt(balance)}</Text>
            </View>
          )}
          {item.paymentStatus === 'paid' && (
            <Ionicons name="checkmark-circle" size={22} color={colors.success} />
          )}
        </View>
      </TouchableOpacity>
    );
  }, [navigation, fmt, fmtDate]);

  const keyExtractor = useCallback((item: Invoice) => item._id, []);

  const FILTERS = [
    { key: 'all',     label: 'All' },
    { key: 'unpaid',  label: 'Unpaid' },
    { key: 'partial', label: 'Partial' },
    { key: 'paid',    label: 'Paid' },
  ];

  const renderHeader = () => (
    <View>
      {/* Search */}
      <SearchBox containerStyle={s.searchBox} placeholder="Search invoice or customer..." value={search} onChangeText={setSearch} returnKeyType="search" />

      {/* Filter Tabs */}
      <View style={s.filterRow}>
        {FILTERS.map(f => (
          <Chip key={f.key} label={f.label} selected={filter === f.key} onPress={() => setFilter(f.key)} />
        ))}
      </View>

      {/* Count */}
      {!loading && (
        <Text style={s.countText}>{total} invoice{total !== 1 ? 's' : ''} found</Text>
      )}
    </View>
  );

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <EmptyState
        icon="document-text-outline"
        title="No Invoices Found"
        message={search || filter !== 'all'
          ? 'Try adjusting your search or filter'
          : 'Invoices are created automatically when you close a job card'}
      />
    );
  };

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={{ paddingVertical: 16, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  };

  return (
    <ResponsiveScreen>
    <View style={s.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />

      {/* Header */}
      <ScreenHeader title="Invoices" subtitle="Billing & payments" onBack={() => navigation.goBack()} />

      {loading && !refreshing ? (
        <View style={s.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={s.loadingText}>Loading invoices...</Text>
        </View>
      ) : (
        <FlatList
          data={invoices}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={renderEmpty}
          ListFooterComponent={renderFooter}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          onEndReached={() => fetchInvoices(false)}
          onEndReachedThreshold={0.4}
        />
      )}
    </View>
    </ResponsiveScreen>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },


  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: colors.textMuted, fontSize: 14 },

  list: { padding: 16, paddingBottom: 40 },

  // Search
  searchBox: { marginBottom: 12 },

  // Filter tabs
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },

  countText: { fontSize: 13, color: colors.textMuted, marginBottom: 10 },

  // Invoice Card
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10 },
  invoiceNo: { fontFamily: fonts.display, fontSize: 16, fontWeight: 'bold', color: colors.textPrimary },
  dateText: { fontSize: 13, color: colors.textMuted, marginTop: 1 },



  metaRow: { flexDirection: 'row', gap: 16, paddingHorizontal: 14, paddingBottom: 14 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  metaText: { flex: 1, fontSize: 14, color: colors.textSecondary },

  amountRow: { 
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 14,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  amountLabel: { fontSize: 13, color: colors.textMuted },
  amountValue: { fontFamily: fonts.display, fontSize: 17, fontWeight: '800', color: colors.textPrimary },
  dueLabel: { fontSize: 13, color: colors.textMuted },
  dueValue: { fontFamily: fonts.display, fontSize: 17, fontWeight: '800', color: colors.danger },

});
