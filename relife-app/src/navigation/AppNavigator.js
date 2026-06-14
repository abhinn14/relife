// ============================================================================
// AppNavigator — one native-stack with conditional groups:
//   bootstrapping -> Splash (storage check)
//   no token      -> Auth stack  (PhoneLogin -> Otp)
//   token         -> App stack   (Home -> Sell... / Buy...)
// Switching `token` (login/logout) swaps the stack automatically — no imperative
// navigation, no races. This realises: Splash -> (token?) Home : PhoneLogin.
// ============================================================================
import React from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';
import colors from '../theme/colors';

import SplashScreen from '../screens/SplashScreen';
import PhoneLoginScreen from '../screens/PhoneLoginScreen';
import OtpScreen from '../screens/OtpScreen';
import NameSetupScreen from '../screens/NameSetupScreen';
import HomeScreen from '../screens/HomeScreen';
import SellCategoryScreen from '../screens/SellCategoryScreen';
import ReceiptUploadScreen from '../screens/ReceiptUploadScreen';
import LiveProofScreen from '../screens/LiveProofScreen';
import HealthCardScreen from '../screens/HealthCardScreen';
import FindingRouteScreen from '../screens/FindingRouteScreen';
import RouteResultScreen from '../screens/RouteResultScreen';
import BuyMarketplaceScreen from '../screens/BuyMarketplaceScreen';
import ProductDetailScreen from '../screens/ProductDetailScreen';
import PurchaseConfirmScreen from '../screens/PurchaseConfirmScreen';

const Stack = createNativeStackNavigator();

// Spread DefaultTheme so all required keys exist across React Navigation v6/v7
// (v7 adds a `fonts` key), then override the colors we care about.
const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.accent,
    background: colors.bg,
    card: colors.navy,
    text: colors.textOnDark,
    border: colors.navy,
    notification: colors.accent,
  },
};

const screenOptions = {
  headerStyle: { backgroundColor: colors.navy },
  headerTintColor: colors.textOnDark,
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: colors.bg },
};

export default function AppNavigator() {
  const { token, bootstrapping } = useAuth();

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={screenOptions}>
        {bootstrapping ? (
          <Stack.Screen
            name="Splash"
            component={SplashScreen}
            options={{ headerShown: false }}
          />
        ) : !token ? (
          <>
            <Stack.Screen
              name="PhoneLogin"
              component={PhoneLoginScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Otp"
              component={OtpScreen}
              options={{ title: 'Verify phone' }}
            />
            <Stack.Screen
              name="NameSetup"
              component={NameSetupScreen}
              options={{ title: 'Your name', headerBackVisible: false }}
            />
          </>
        ) : (
          <>
            <Stack.Screen
              name="Home"
              component={HomeScreen}
              options={{ title: 'ReLife' }}
            />
            <Stack.Screen
              name="SellCategory"
              component={SellCategoryScreen}
              options={{ title: 'Sell an item' }}
            />
            <Stack.Screen
              name="ReceiptUpload"
              component={ReceiptUploadScreen}
              options={{ title: 'Receipt Details' }}
            />
            <Stack.Screen
              name="LiveProof"
              component={LiveProofScreen}
              options={{ title: 'LiveProof Capture' }}
            />
            <Stack.Screen
              name="HealthCard"
              component={HealthCardScreen}
              options={{ title: 'Health Card', headerBackVisible: false }}
            />
            <Stack.Screen
              name="FindingRoute"
              component={FindingRouteScreen}
              options={{ title: 'Finding Route', headerShown: false }}
            />
            <Stack.Screen
              name="RouteResult"
              component={RouteResultScreen}
              options={{ title: 'Your ReLife Route', headerBackVisible: false }}
            />
            <Stack.Screen
              name="BuyMarketplace"
              component={BuyMarketplaceScreen}
              options={{ title: 'ReLife Marketplace' }}
            />
            <Stack.Screen
              name="ProductDetail"
              component={ProductDetailScreen}
              options={{ title: 'Item Details' }}
            />
            <Stack.Screen
              name="PurchaseConfirm"
              component={PurchaseConfirmScreen}
              options={{ title: 'Order Confirmed', headerBackVisible: false }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
