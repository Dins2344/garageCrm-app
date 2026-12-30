import React, { ComponentProps } from 'react';
import { StyleSheet, TouchableOpacity, Alert, ScrollView } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useGlobalLoader } from '../context/GlobalLoaderContext';
import { Ionicons } from '@expo/vector-icons';
import { openWebApp } from '../utils/webApp';
import Badge from '../components/Badge';
import Button from '../components/Button';
import IdentityPanel, { InkTag } from '../components/IdentityPanel';
import Card from '../components/Card';
import NavRow from '../components/NavRow';
import ResponsiveScreen from '../components/ResponsiveScreen';
import { TAB_BAR_CLEARANCE } from '../components/FloatingTabBar';
import type { MainTabScreenProps } from '../types/navigation';
import type { Role } from '../types/models';
import { colors } from '../theme';

type Props = MainTabScreenProps<'More'>;
type IconName = ComponentProps<typeof Ionicons>['name'];

interface MenuItem {
  title: string;
  subtitle: string;
  icon: IconName;
  onPress?: () => void;
  roles?: Role[];
  disabled?: boolean;
  comingSoon?: boolean;
}

export default function MoreScreen({ navigation }: Props) {
  const { user, signOut } = useAuth();
  const { withLoader } = useGlobalLoader();

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', style: 'destructive', onPress: () => withLoader(signOut, 'Signing out...') }
      ]
    );
  };

  const menuItems: MenuItem[] = [
    {
      title: 'Customers',
      subtitle: 'View and manage your customers',
      icon: 'person-outline',
      onPress: () => navigation.navigate('Customers'),
      roles: ['owner', 'admin', 'service_advisor', 'receptionist'],
    },
    {
      title: 'Invoices',
      subtitle: 'View billing & invoices',
      icon: 'document-text-outline',
      onPress: () => navigation.navigate('Invoices'),
    },
    {
      // No `roles`: same as the Home tile — the screen scopes itself to the viewer.
      title: 'Requests',
      subtitle: 'Approvals and change requests',
      icon: 'file-tray-full-outline',
      onPress: () => navigation.navigate('Requests'),
    },
    {
      title: 'Expenses',
      subtitle: 'Track what the garage spends',
      icon: 'wallet-outline',
      onPress: () => navigation.navigate('Expenses'),
      roles: ['owner', 'admin'],
    },
    {
      title: 'Staff',
      subtitle: 'Manage team members',
      icon: 'people-outline',
      onPress: () => navigation.navigate('Staff'),
      roles: ['owner', 'admin'],
    },
    {
      title: 'Inventory',
      subtitle: 'Parts & stock management',
      icon: 'cube-outline',
      disabled: true,
      comingSoon: true,
    },
    {
      title: 'Settings',
      subtitle: 'Profile & preferences',
      icon: 'settings-outline',
      onPress: () => navigation.navigate('Settings'),
    },
    {
      // No `roles`: everyone can replay it, and the deck filters itself to
      // what the viewer's role can actually reach.
      title: 'How this app works',
      subtitle: 'Replay the quick tour',
      icon: 'help-circle-outline',
      onPress: () => navigation.navigate('Walkthrough'),
    },
    {
      title: 'Web App',
      subtitle: 'Open the full app in your browser',
      icon: 'globe-outline',
      onPress: openWebApp,
    },
  ];

  const ROLE_LABEL: Record<Role, string> = {
    owner: 'Owner',
    admin: 'Admin',
    service_advisor: 'Service Advisor',
    mechanic: 'Mechanic',
    receptionist: 'Receptionist',
  };
  const getRoleLabel = (role?: Role) => (role && ROLE_LABEL[role]) || role || '';

  const visibleMenuItems = menuItems.filter(item => !item.roles || (user && item.roles.includes(user.role)));

  return (
    <ResponsiveScreen>
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Profile Section */}
      <IdentityPanel
        initial={user?.name?.charAt(0).toUpperCase()}
        title={user?.name ?? ''}
        subtitle={user?.email}
        tags={<InkTag label={getRoleLabel(user?.role)} />}
        action={
          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => navigation.navigate('Settings')}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
          >
            <Ionicons name="pencil-outline" size={20} color={colors.onInk} />
          </TouchableOpacity>
        }
      />

      {/* Menu */}
      <Card noPadding>
        {visibleMenuItems.map((item, index) => (
          <NavRow
            key={item.title}
            icon={item.icon}
            title={item.title}
            subtitle={item.subtitle}
            onPress={item.onPress}
            disabled={item.disabled}
            trailing={item.comingSoon ? <Badge label="Soon" /> : undefined}
            last={index === visibleMenuItems.length - 1}
          />
        ))}
      </Card>

      {/* Logout */}
      <Button label="Log Out" icon="log-out-outline" variant="secondary" onPress={handleLogout} />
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
  editBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.inkRule },
});
