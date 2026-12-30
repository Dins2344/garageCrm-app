import React from 'react';
import UpdateGate from './src/components/UpdateGate';
import { AuthProvider } from './src/context/AuthContext';
import { GarageProvider } from './src/context/GarageContext';
import { GlobalLoaderProvider } from './src/context/GlobalLoaderContext';
import AppNavigator from './src/navigation/AppNavigator';
import Toast from 'react-native-toast-message';
import { toastConfig } from './src/components/toastConfig';
import { BAR_HEIGHT, TAB_BAR_CLEARANCE } from './src/components/FloatingTabBar';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { StatusBar } from 'react-native';

// Clear of the tab bar and the gesture bar below it, so a toast never hides either.
const TOAST_OFFSET = BAR_HEIGHT + TAB_BAR_CLEARANCE + (initialWindowMetrics?.insets.bottom ?? 0);

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      {/* Outermost gate on purpose — see the docblock in UpdateGate. While a
          mandatory update is showing, nothing below here mounts: no session
          check, no idle timer, no garage fetch. */}
      <UpdateGate>
        <GlobalLoaderProvider>
          <AuthProvider>
            <GarageProvider>
              <AppNavigator />
            </GarageProvider>
          </AuthProvider>
        </GlobalLoaderProvider>
      </UpdateGate>
      <Toast position='bottom' config={toastConfig} bottomOffset={TOAST_OFFSET} />
    </SafeAreaProvider>
  );
}
