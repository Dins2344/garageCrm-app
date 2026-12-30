import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { useGarage } from '../context/GarageContext';
import { getPlans } from '../api/metaService';
import Badge from '../components/Badge';
import Notice from '../components/Notice';
import ResponsiveScreen from '../components/ResponsiveScreen';
import { Skeleton } from '../components/Skeleton';
import { formatMoney } from '../utils/format';
import type { RootStackScreenProps } from '../types/navigation';
import type { PlanCatalog, PlanCatalogEntry, PlanId } from '../types/models';
import { colors, fonts, radius } from '../theme';

type Props = RootStackScreenProps<'Plans'>;

/**
 * Read-only plan listing, reached from the Plans tile on Settings.
 *
 * Everything shown comes from `GET /meta/plans`: the matrix, the prices in
 * the garage's currency and whether purchasing is open. It is not — every
 * owner is on Free — so this screen carries the server's notice and no
 * button that leads to a payment. That is deliberate beyond "not built yet":
 * Google Play forbids steering to an outside checkout from inside the app,
 * so when paid plans launch the purchase still happens on the web and this
 * screen stays a listing (docs/subscriptions-and-payments-plan.md, section 4).
 */
export default function PlansScreen(_props: Props) {
  const { locale } = useGarage();
  const [catalog, setCatalog] = useState<PlanCatalog | null>(null);
  const [loading, setLoading] = useState(true);

  // Until subscriptions exist, every account is on Free.
  const currentPlan: PlanId = 'free';

  useEffect(() => {
    let cancelled = false;
    getPlans(locale.country)
      .then(res => { if (!cancelled) setCatalog(res.data); })
      .catch(() => { if (!cancelled) Toast.show({ type: 'error', text1: 'Could not load plans' }); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [locale.country]);

  return (
    <ResponsiveScreen>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {loading ? (
          <PlansSkeleton />
        ) : !catalog ? (
          <Text style={styles.empty}>Plans are not available right now.</Text>
        ) : (
          <>
            {!catalog.purchasing.enabled && (
              <Notice tone="warning" icon="time-outline" title="Paid plans are coming soon" message={catalog.purchasing.message} style={styles.notice} testID="coming-soon" />
            )}

            {catalog.plans.map(plan => (
              <PlanCard
                key={plan.id}
                plan={plan}
                current={plan.id === currentPlan}
                money={{ locale: locale.locale, currency: catalog.currency }}
              />
            ))}

            <Text style={styles.footnote}>
              Prices are shown in {catalog.currency}. Annual billing is ten months for the price of twelve.
            </Text>
          </>
        )}
      </ScrollView>
    </ResponsiveScreen>
  );
}

function PlanCard({ plan, current, money }: {
  plan: PlanCatalogEntry;
  current: boolean;
  money: { locale: string; currency: string };
}) {
  const highlighted = plan.id === 'plus';
  return (
    <View style={[styles.card, highlighted && styles.cardHighlighted]} testID={`plan-${plan.id}`}>
      <View style={styles.cardHeader}>
        <Text style={styles.planName}>{plan.name}</Text>
        {current ? <Badge label="Current plan" tone="success" /> : highlighted ? <Badge label="Popular" tone="info" /> : null}
      </View>
      <Text style={styles.tagline}>{plan.tagline}</Text>

      {plan.price.monthly === 0 ? (
        <Text style={styles.price}>Free</Text>
      ) : (
        <View>
          <Text style={styles.price}>
            {formatMoney(plan.price.monthly, money)}
            <Text style={styles.pricePeriod}> / month</Text>
          </Text>
          <Text style={styles.priceAnnual}>
            or {formatMoney(plan.price.annual, money)} a year
          </Text>
        </View>
      )}

      <View style={styles.features}>
        {plan.features.map(feature => (
          <View key={feature} style={styles.feature}>
            <Ionicons name="checkmark" size={16} color={colors.success} />
            <Text style={styles.featureText}>{feature}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function PlansSkeleton() {
  return (
    <View testID="plans-skeleton">
      <View style={[styles.card, styles.notice]}>
        <Skeleton width="80%" height={14} />
      </View>
      {[0, 1, 2].map(i => (
        <View key={i} style={styles.card}>
          <Skeleton width={72} height={18} />
          <Skeleton width="60%" height={12} style={{ marginTop: 10 }} />
          <Skeleton width={120} height={26} style={{ marginTop: 16 }} />
          <Skeleton width="90%" height={12} style={{ marginTop: 16 }} />
          <Skeleton width="75%" height={12} style={{ marginTop: 8 }} />
          <Skeleton width="85%" height={12} style={{ marginTop: 8 }} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 32 },
  empty: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginTop: 32 },
  notice: { marginBottom: 16 },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: colors.border,
  },
  cardHighlighted: { borderColor: colors.primary },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planName: { fontFamily: fonts.display, fontSize: 20, fontWeight: '800', letterSpacing: -0.3, color: colors.textPrimary },
  tagline: { fontSize: 14, lineHeight: 20, color: colors.textMuted, marginTop: 2 },
  price: { fontFamily: fonts.display, fontSize: 26, fontWeight: '800', color: colors.textPrimary, marginTop: 14 },
  pricePeriod: { fontFamily: fonts.body, fontSize: 14, fontWeight: '500', color: colors.textMuted },
  priceAnnual: { fontFamily: fonts.display, fontSize: 13, fontWeight: '400', color: colors.textMuted, marginTop: 2 },
  features: { marginTop: 14, gap: 8 },
  feature: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  featureText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  footnote: { fontSize: 13, lineHeight: 19, color: colors.textMuted, marginTop: 4 }
});
