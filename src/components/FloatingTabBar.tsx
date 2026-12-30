import React, { ComponentProps } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { colors } from '../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ACTIVE = colors.onAccent;
const INACTIVE = colors.onInkMuted;
export const BAR_HEIGHT = 60;

/**
 * Space a tab screen keeps free below its last row or its add button. The bar
 * now reserves its own height, so this is breathing room, not the bar itself.
 */
export const TAB_BAR_CLEARANCE = 20;

// Icon + label per tab route. Keeping this here (rather than in each screen's
// options) keeps the whole bar's appearance in one place.
const TAB_META: Record<string, { label: string; icon: IconName; iconFocused: IconName }> = {
  JobCards:  { label: 'Job Cards', icon: 'clipboard-outline',    iconFocused: 'clipboard' },
  Vehicles:  { label: 'Vehicles',  icon: 'car-sport-outline',    iconFocused: 'car-sport' },
  Home:      { label: 'Home',      icon: 'home-outline',         iconFocused: 'home' },
  Dashboard: { label: 'Dashboard', icon: 'stats-chart-outline',  iconFocused: 'stats-chart' },
  More:      { label: 'More',      icon: 'menu-outline',         iconFocused: 'menu' },
};

/**
 * The app's tab bar: a standing ink band fixed to the bottom edge, with the
 * active tab on signal orange. It is the web client's sidebar turned on its
 * side. The band runs under the gesture bar so the ink reaches the screen edge.
 */
export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[styles.bar, { paddingBottom: insets.bottom }]}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const meta = TAB_META[route.name];
        const { options } = descriptors[route.key];

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const onLongPress = () => {
          navigation.emit({ type: 'tabLongPress', target: route.key });
        };

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? meta?.label}
            onPress={onPress}
            onLongPress={onLongPress}
            style={[styles.tab, focused && styles.tabActive]}
            activeOpacity={0.7}
          >
            <Ionicons
              name={focused ? (meta?.iconFocused ?? 'ellipse') : (meta?.icon ?? 'ellipse-outline')}
              size={22}
              color={focused ? ACTIVE : INACTIVE}
            />
            <Text
              style={[styles.label, focused ? styles.labelActive : styles.labelInactive]}
              numberOfLines={1}
            >
              {meta?.label ?? route.name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: colors.ink },
  tab: { flex: 1, height: BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 4 },
  tabActive: { backgroundColor: colors.accent },
  label: { fontSize: 11 },
  labelActive: { color: ACTIVE, fontWeight: '700' },
  labelInactive: { color: INACTIVE, fontWeight: '500' },
});
