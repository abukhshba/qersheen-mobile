import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { BrandSplash } from '../components/BrandSplash';
import { type IconName } from '../components/ui';
import { useSyncEngine } from '../hooks/useSync';
import { AccountFormScreen } from '../screens/AccountFormScreen';
import { AssistantScreen } from '../screens/AssistantScreen';
import { BudgetFormScreen } from '../screens/BudgetFormScreen';
import { BudgetsScreen } from '../screens/BudgetsScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DebtDetailScreen } from '../screens/DebtDetailScreen';
import { DebtEntryFormScreen } from '../screens/DebtEntryFormScreen';
import { DebtFormScreen } from '../screens/DebtFormScreen';
import { DebtsScreen } from '../screens/DebtsScreen';
import { ChangePasswordScreen } from '../screens/ChangePasswordScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { TransactionFormScreen } from '../screens/TransactionFormScreen';
import { TransactionsScreen } from '../screens/TransactionsScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { LockScreen } from '../screens/auth/LockScreen';
import { useAuth } from '../store/auth';
import { colors } from '../theme';
import { fonts } from '../theme/fonts';
import type { RootStackParamList, TabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const theme: Theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.primary, background: colors.bg, card: colors.card, text: colors.text, border: colors.border },
  fonts: {
    regular: { fontFamily: fonts.regular, fontWeight: 'normal' },
    medium: { fontFamily: fonts.semibold, fontWeight: 'normal' },
    bold: { fontFamily: fonts.bold, fontWeight: 'normal' },
    heavy: { fontFamily: fonts.extrabold, fontWeight: 'normal' },
  },
};

const TAB_ICONS: Record<keyof TabParamList, [IconName, IconName]> = {
  Dashboard: ['home', 'home-outline'],
  Transactions: ['list', 'list-outline'],
  Budgets: ['pie-chart', 'pie-chart-outline'],
  Assistant: ['bulb', 'bulb-outline'],
  Profile: ['person', 'person-outline'],
};

function Tabs() {
  useSyncEngine();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerTitleAlign: 'center',
        headerTitleStyle: { fontFamily: fonts.extrabold, fontSize: 17 },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11, fontFamily: fonts.semibold },
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons name={TAB_ICONS[route.name][focused ? 0 : 1]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'الرئيسية', headerShown: false }} />
      <Tab.Screen name="Transactions" component={TransactionsScreen} options={{ title: 'المعاملات' }} />
      <Tab.Screen name="Budgets" component={BudgetsScreen} options={{ title: 'الميزانيات' }} />
      <Tab.Screen name="Assistant" component={AssistantScreen} options={{ title: 'المساعد الذكي' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'حسابي' }} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { ready, user, locked } = useAuth();
  const [splash, setSplash] = useState(true);
  const hideSplash = useCallback(() => setSplash(false), []);

  return (
    <View style={{ flex: 1 }}>
      {ready && (
        <NavigationContainer theme={theme}>
          <Stack.Navigator
          screenOptions={{
            headerTitleAlign: 'center',
            headerBackButtonDisplayMode: 'minimal',
            headerTitleStyle: { fontFamily: fonts.extrabold, fontSize: 17 },
            headerStyle: { backgroundColor: colors.bg },
            headerShadowVisible: false,
            headerTintColor: colors.text,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
            {user ? (
              <>
                <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
                <Stack.Screen name="Debts" component={DebtsScreen} options={{ title: 'الديون والسلف' }} />
                <Stack.Screen name="DebtDetail" component={DebtDetailScreen} options={({ route }) => ({ title: route.params.name })} />
                <Stack.Group screenOptions={{ presentation: 'modal' }}>
                  <Stack.Screen name="TransactionForm" component={TransactionFormScreen} options={{ title: 'معاملة جديدة' }} />
                  <Stack.Screen name="BudgetForm" component={BudgetFormScreen} options={{ title: 'ميزانية' }} />
                  <Stack.Screen name="AccountForm" component={AccountFormScreen} options={{ title: 'حساب' }} />
                  <Stack.Screen name="DebtForm" component={DebtFormScreen} options={{ title: 'شخص جديد' }} />
                  <Stack.Screen name="DebtEntryForm" component={DebtEntryFormScreen} options={{ title: 'حركة جديدة' }} />
                  <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'بياناتي' }} />
                  <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: 'تغيير كلمة السر' }} />
                </Stack.Group>
              </>
            ) : (
              <>
                <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
                <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      )}
      {ready && user && locked && <LockScreen active={!splash} />}
      {splash && <BrandSplash ready={ready} onDone={hideSplash} />}
    </View>
  );
}
