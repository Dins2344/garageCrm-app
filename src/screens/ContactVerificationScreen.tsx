import React, { useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import Button from '../components/Button';
import ResponsiveScreen from '../components/ResponsiveScreen';
import VerifyCodeSheet from '../components/VerifyCodeSheet';
import type { RootStackScreenProps } from '../types/navigation';
import type { VerificationChannel } from '../types/models';
import { colors, radius } from '../theme';

type Props = RootStackScreenProps<'ContactVerification'>;

/**
 * Owner-only: confirm the email and phone on the account by entering a code
 * sent to each. Reached from the Verification tile on Settings — the tile is
 * all Settings holds; the feature lives here (see mobile/CLAUDE.md, "Settings
 * is a directory").
 *
 * Everything shown is driven by `user.emailVerifiedAt` / `phoneVerifiedAt`
 * from AuthContext; the flags are the server's, never set locally.
 */
export default function ContactVerificationScreen(_props: Props) {
  const { user, refreshUser } = useAuth();
  const [verifying, setVerifying] = useState<VerificationChannel | null>(null);

  return (
    <ResponsiveScreen>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.intro}>
          A verified email and phone number will be required to upgrade your subscription.
          We send a 6-digit code to each; enter it here to confirm it is yours.
        </Text>

        <View style={styles.card}>
          <VerificationRow
            icon="mail-outline"
            label="Email"
            value={user?.email || ''}
            verifiedAt={user?.emailVerifiedAt}
            onVerify={() => setVerifying('email')}
          />
          <VerificationRow
            icon="call-outline"
            label="Phone"
            value={user?.phone || ''}
            verifiedAt={user?.phoneVerifiedAt}
            onVerify={() => setVerifying('phone')}
            last
          />
        </View>

        <Text style={styles.footnote}>
          Changed your phone number? Update it in Edit Profile first — a new number needs its own code.
        </Text>
      </ScrollView>

      <VerifyCodeSheet
        channel={verifying}
        onClose={() => setVerifying(null)}
        onVerified={async (channel) => {
          setVerifying(null);
          await refreshUser();
          Toast.show({ type: 'success', text1: `Your ${channel === 'email' ? 'email' : 'phone number'} is verified` });
        }}
      />
    </ResponsiveScreen>
  );
}

/** One channel: the address, its state, and the action. */
function VerificationRow({ icon, label, value, verifiedAt, onVerify, last }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
  verifiedAt?: string | null;
  onVerify: () => void;
  last?: boolean;
}) {
  const verified = !!verifiedAt;
  return (
    <View style={[styles.row, last && { borderBottomWidth: 0 }]}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue} numberOfLines={1}>{value || '—'}</Text>
        <View style={styles.status}><Badge label={verified ? 'Verified' : 'Not verified'} tone={verified ? 'success' : 'warning'} /></View>
      </View>
      {!verified && (
        <Button label="Verify" accessibilityLabel={`Verify ${label.toLowerCase()}`} variant="secondary" size="sm" onPress={onVerify} testID={`verify-${label.toLowerCase()}`} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16 },
  intro: { fontSize: 15, lineHeight: 22, color: colors.textSecondary, marginBottom: 16 },
  card: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: 16,
  },
  row: { 
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  status: { marginTop: 6 },
  rowLabel: { fontSize: 13, color: colors.textMuted },
  rowValue: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  footnote: { fontSize: 13, lineHeight: 19, color: colors.textMuted, marginTop: 16 }
});
