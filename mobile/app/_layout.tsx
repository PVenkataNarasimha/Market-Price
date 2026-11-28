import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Slot, useRouter } from 'expo-router';
import type { NotificationResponse } from 'expo-notifications';
import { AuthProvider } from '../context/AuthContext';
import { registerForPushNotificationsAsync } from '../services/notifications';

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    let subscription: { remove: () => void } | undefined;
    let active = true;

    const setupNotifications = async () => {
      await registerForPushNotificationsAsync();
      if (!active) return;

      const Notifications = await import('expo-notifications');
      if (!active) return;

      const navigateFromNotification = (response: NotificationResponse | null) => {
        const data = response?.notification.request.content.data as
          | { screen?: string; priceId?: string }
          | undefined;

        if (data?.screen === '/(user)/prices') {
          router.push({
            pathname: '/(user)/prices',
            params: data.priceId ? { id: data.priceId } : undefined,
          });
        }
      };

      const lastResponse = await Notifications.getLastNotificationResponseAsync();
      if (active) {
        navigateFromNotification(lastResponse);
      }

      subscription = Notifications.addNotificationResponseReceivedListener(
        navigateFromNotification
      );
    };

    setupNotifications();

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [router]);

  return (
    <AuthProvider>
      <Slot />
    </AuthProvider>
  );
}
