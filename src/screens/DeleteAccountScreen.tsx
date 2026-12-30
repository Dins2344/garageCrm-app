import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Text } from '../components/Text';
import Toast from 'react-native-toast-message';
import { useAuth } from '../context/AuthContext';
import { useGlobalLoader } from '../context/GlobalLoaderContext';
import { deleteAccount } from '../api/authService';
import Button from '../components/Button';
import Notice from '../components/Notice';
import ResponsiveScreen from '../components/ResponsiveScreen';
import { Field } from '../components/FormControls';
import { getErrorMessage } from '../utils/errors';
import type { RootStackScreenProps } from '../types/navigation';
import { colors, fonts, radius } from '../theme';

type Props = RootStackScreenProps<'DeleteAccount'>;

/**
 * Self-service account deletion, reached from the Delete Account tile on
 * Settings (the tile is all Settings holds — see "Settings is a directory").
 *
 * Two confirmations on purpose: the password, which the server checks, and
 * a final alert, because this is the one action in the app that cannot be
 * undone. What is deleted depends on the role and the copy says so: owners
 * take every branch they own with them, staff lose only their login.
 */
export default function DeleteAccountScreen(_props: Props) {
  const { user, hasRole, logout } = useAuth();
  const { withLoader } = useGlobalLoader();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const isOwner = hasRole('owner');

  const performDelete = async () => {
    try {
      await withLoader(() => deleteAccount(password), 'Deleting account');
      Toast.show({ type: 'success', text1: 'Your account has been deleted' });
      // The user row is gone; local sign-out is what remains.
      await logout();
    } catch (e) {
      setError(getErrorMessage(e, 'Could not delete the account'));
    }
  };

  const confirm = () => {
    if (!password) {
      setError('Enter your password to continue');
      return;
    }
    setError(undefined);
    Alert.alert(
      'Delete your account?',
      isOwner
        ? 'Every branch you own, with all its customers, vehicles, job cards and invoices, will be deleted. This cannot be undone.'
        : 'Your login will be removed. This cannot be undone.',
      [
        { text: 'Keep my account', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: performDelete }
      ]
    );
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ResponsiveScreen>
        <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Notice
            tone="danger"
            icon="warning-outline"
            title="This cannot be undone"
            message={isOwner
              ? 'Every branch you own will be deleted along with its staff logins, customers, vehicles, job cards, invoices and reminders. Download any invoices you need first.'
              : 'Your login will be removed. The garage keeps its records, including job cards you worked on.'}
            style={styles.warning}
            testID="delete-account-warning"
          />

          <View style={styles.card}>
            <Text style={styles.account}>{user?.name}</Text>
            <Text style={styles.accountSub}>{user?.email}</Text>
            <View style={styles.divider} />
            <Field
              label="Enter your password to confirm"
              value={password}
              onChangeText={v => { setPassword(v); if (error) setError(undefined); }}
              placeholder="Your current password"
              secureTextEntry
              autoCapitalize="none"
              textContentType="password"
              error={error}
              required
              testID="delete-account-password"
            />
            <Button label="Delete my account" icon="trash-outline" variant="danger" onPress={confirm} disabled={!password} testID="delete-account-button" />
          </View>
        </ScrollView>
      </ResponsiveScreen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16 },
  warning: { marginBottom: 16 },
  card: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: 16,
  },
  account: { fontFamily: fonts.display, fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  accountSub: { fontSize: 14, color: colors.textMuted },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
});
