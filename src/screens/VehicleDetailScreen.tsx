import React, { useState, useEffect } from 'react';
import { useGarage } from '../context/GarageContext';
import { formatMoney, formatNumber, formatDate as fmtDate } from '../utils/format';
import {
  View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl
} from 'react-native';
import { Text } from '../components/Text';
import Toast from 'react-native-toast-message';
import { getVehicle, getVehicleHistory } from '../api/vehicleService';
import Badge from '../components/Badge';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import IdentityPanel, { InkTag } from '../components/IdentityPanel';
import InfoRow from '../components/InfoRow';
import ResponsiveScreen from '../components/ResponsiveScreen';
import type { RootStackScreenProps } from '../types/navigation';
import type { Vehicle, JobCard, FuelType, JobStatus } from '../types/models';
import { colors, fonts } from '../theme';

type Props = RootStackScreenProps<'VehicleDetail'>;
const STATUS_LABEL: Partial<Record<JobStatus, string>> = {
  new: 'New',
  estimation_sent: 'Estimation Sent',
  approved: 'Approved',
  in_progress: 'In Progress',
  ready_for_pickup: 'Ready for Pickup',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export default function VehicleDetailScreen({ route, navigation }: Props) {
  const { locale } = useGarage();
  const money = (n?: number) => formatMoney(n, locale);
  const { id } = route.params;
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [jobCards, setJobCards] = useState<JobCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const [vehicleRes, historyRes] = await Promise.all([
        getVehicle(id),
        getVehicleHistory(id, { limit: 50 }).catch(() => ({ success: true, count: 0, total: 0, pages: 1, currentPage: 1, data: [] as JobCard[] })),
      ]);
      setVehicle(vehicleRes.data);
      setJobCards(historyRes.data || []);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to load vehicle details' });
      navigation.goBack();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  if (loading) {
    return (
      <ResponsiveScreen>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading vehicle...</Text>
        </View>
      </ResponsiveScreen>
    );
  }

  if (!vehicle) return null;

  const fuelType = (vehicle.fuelType?.toLowerCase() || 'petrol') as FuelType;
  const owner = typeof vehicle.customer === 'object' ? vehicle.customer : null;

  return (
    <ResponsiveScreen>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* Hero Header */}
      <IdentityPanel
        icon="car-sport"
        title={vehicle.licensePlate}
        subtitle={`${vehicle.make} ${vehicle.model}${vehicle.year ? `, ${vehicle.year}` : ''}`}
        tags={
          <>
            <InkTag label={fuelType.charAt(0).toUpperCase() + fuelType.slice(1)} />
            {vehicle.color ? <InkTag label={vehicle.color} /> : null}
          </>
        }
      />

      {/* Vehicle Details */}
      <Card title="Vehicle Information" icon="car-outline">
        <InfoRow label="Make & Model" value={`${vehicle.make} ${vehicle.model}`} />
        {vehicle.year ? <InfoRow label="Year" value={vehicle.year.toString()} /> : null}
        {vehicle.engineNumber ? <InfoRow label="Engine Number" value={vehicle.engineNumber} /> : null}
        {vehicle.chassisNumber ? <InfoRow label="Chassis Number" value={vehicle.chassisNumber} /> : null}
        {vehicle.currentOdometerReading ? <InfoRow label="Current Odometer" value={`${formatNumber(vehicle.currentOdometerReading, locale)} km`} last /> : null}
      </Card>

      {/* Owner Details */}
      {owner && (
        <Card title="Owner Details" icon="person-outline">
          <InfoRow label="Name" value={owner.name} />
          <InfoRow label="Phone" value={owner.phone} />
          {owner.email ? <InfoRow label="Email" value={owner.email} last={!owner.address?.city} /> : null}
          {owner.address?.city ? <InfoRow label="City" value={owner.address.city} last /> : null}
        </Card>
      )}

      {/* Service History */}
      <Card title={`Service History (${jobCards.length})`} icon="time-outline" noPadding>
        {jobCards.length === 0 ? (
          <EmptyState icon="clipboard-outline" title="No service records yet" />
        ) : (
          jobCards.map((jc, i) => {
            return (
              <TouchableOpacity
                key={jc._id}
                style={[styles.jobCardRow, i === jobCards.length - 1 && styles.jobCardRowLast]}
                activeOpacity={0.75}
                onPress={() => navigation.navigate('JobCardDetail', { id: jc._id })}
              >
                <View style={styles.jobCardLeft}>
                  <Text style={styles.jobCardNumber}>{jc.jobCardNumber}</Text>
                  <Text style={styles.jobCardDate}>
                    {jc.createdAt ? fmtDate(jc.createdAt, locale, { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                  </Text>
                </View>
                <View style={styles.jobCardRight}>
                  <Badge status={jc.status} label={STATUS_LABEL[jc.status] ?? jc.status} />
                  {jc.estimation?.grandTotal ? (
                    <Text style={styles.jobCardAmount}>
                      {money(jc.estimation.grandTotal)}
                    </Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })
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
  contentContainer: { padding: 16, paddingBottom: 24 },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: { color: colors.textMuted, fontSize: 14 },
  jobCardRow: { 
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, paddingVertical: 14, paddingHorizontal: 16,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  jobCardRowLast: { borderBottomWidth: 0 },
  jobCardLeft: {
    flex: 1,
    paddingRight: 8,
  },
  jobCardNumber: { fontFamily: fonts.display, fontSize: 15, fontWeight: '700', color: colors.primary },
  jobCardDate: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  jobCardRight: { alignItems: 'flex-end', gap: 6 },
  jobCardAmount: { fontFamily: fonts.display, fontSize: 15, fontWeight: '700', color: colors.textPrimary },
});
