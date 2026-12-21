import { setAudioModeAsync } from 'expo-audio';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { I18nManager, Platform } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { ensureData } from '@/lib/data-store';
import { AppThemeProvider, useAppTheme } from '@/lib/theme-context';

SplashScreen.preventAutoHideAsync();

// وب: خط فوکوس مرورگر (outline سفید) دور باکس‌های متن حذف شود
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('bayan-no-outline')) {
  const el = document.createElement('style');
  el.id = 'bayan-no-outline';
  el.textContent = 'input:focus, textarea:focus, input:focus-visible, textarea:focus-visible { outline: none !important; box-shadow: none !important; }';
  document.head.appendChild(el);
}

function ThemedLayout() {
  const { isDark } = useAppTheme();
  // روی اندروید فونت‌ها داخل APK جاسازی شده‌اند (پلاگین expo-font)؛ این برای وب است
  useFonts({
    'Vazirmatn-Regular': require('@/assets/fonts/Vazirmatn-Regular.ttf'),
    'Vazirmatn-Medium': require('@/assets/fonts/Vazirmatn-Medium.ttf'),
    'Vazirmatn-Bold': require('@/assets/fonts/Vazirmatn-Bold.ttf'),
  });

  // داده‌های آفلاین بعد از اولین رندر در پس‌زمینه بار می‌شوند
  useEffect(() => {
    const id = setTimeout(() => { ensureData(); }, 50);
    return () => clearTimeout(id);
  }, []);

  // رابط کاربری فارسی است: چیدمان راست‌به‌چپ
  useEffect(() => {
    I18nManager.allowRTL(true);
    if (!I18nManager.isRTL) I18nManager.forceRTL(true);
  }, []);

  // تلفظ باید حتی وقتی گوشی روی سایلنت است هم پخش شود
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="conjugation" />
        <Stack.Screen name="articles" />
        <Stack.Screen name="word-packs" />
        <Stack.Screen name="word-pack" />
        <Stack.Screen name="verb-drill" />
        <Stack.Screen name="cloze" />
        <Stack.Screen name="pronunciation" />
        <Stack.Screen name="review" />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <ThemedLayout />
    </AppThemeProvider>
  );
}
