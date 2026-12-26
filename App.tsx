import { useFonts } from 'expo-font';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { I18nManager } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient, queryPersister } from './src/hooks/queryClient';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AuthProvider } from './src/store/auth';
import { cairoAssets } from './src/theme/fonts';

// Arabic-first app: force RTL. Native builds already start RTL via app.json
// (extra.forcesRTL); Expo Go needs one reload after the first forceRTL call.
I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

// Keep the native splash up until BrandSplash has drawn its first (identical) frame.
SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 200, fade: true });

export default function App() {
  const [fontsLoaded, fontError] = useFonts(cairoAssets);
  useEffect(() => {
    if (!I18nManager.isRTL) {
      Updates.reloadAsync().catch(() => undefined);
    }
  }, []);

  // Native splash stays visible until Cairo is ready, so text never flashes in the system font.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister: queryPersister,
          maxAge: 1000 * 60 * 60 * 24 * 7,
          buster: 'v1',
          dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && q.queryKey[0] !== 'ai' },
        }}
      >
        <AuthProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </AuthProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}
