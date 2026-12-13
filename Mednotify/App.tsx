import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Alert,
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import * as Application from 'expo-application';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@supabase/supabase-js';
import AddReminderModal from './src/native/AddReminderModal';
import AuthScreen, { type AuthView } from './src/native/AuthScreen';
import { getErrorMessage } from './src/native/errors';
import OnboardingScreen from './src/native/OnboardingScreen';
import {
  formatReminderTime,
  isDoseLogRow,
  isReminderRow,
  localDateKey,
  mapDoseLog,
  mapReminder,
  recentDateKeys,
  type DoseLog,
  type Reminder,
} from './src/native/reminders';
import { isSupabaseConfigured, supabase, type ReminderRow } from './src/native/supabase';

type Section = 'overview' | 'history' | 'settings';

const ANDROID_CHANNEL = 'medication-reminders';
const RESET_REDIRECT_URL = 'mednotify://reset-password';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const errorMessage = (error: unknown, fallback?: string) => getErrorMessage(error, fallback);

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [doseLogs, setDoseLogs] = useState<DoseLog[]>([]);
  const [activeSection, setActiveSection] = useState<Section>('overview');
  const [sectionProgress] = useState(() => new Animated.Value(1));
  const [authView, setAuthView] = useState<AuthView>('login');
  const [hasSeenIntro, setHasSeenIntro] = useState<boolean | null>(null);
  const [isBooting, setIsBooting] = useState(isSupabaseConfigured);
  const [isLoadingReminders, setIsLoadingReminders] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [notice, setNotice] = useState('');

  const showNotice = useCallback((message: string) => setNotice(message), []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    sectionProgress.setValue(0);
    const animation = Animated.timing(sectionProgress, {
      toValue: 1,
      duration: 240,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [activeSection, sectionProgress, user]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const installedAt = await Application.getInstallationTimeAsync();
        const installMarker = installedAt.toISOString();
        const previousInstallMarker = await AsyncStorage.getItem('mednotify:installation-time');
        if (previousInstallMarker !== installMarker) {
          await AsyncStorage.multiRemove([
            'mednotify:intro-seen',
            'mednotify:notifications-enabled',
          ]);
          await AsyncStorage.setItem('mednotify:installation-time', installMarker);
          if (active) {
            setHasSeenIntro(false);
            setNotificationsEnabled(false);
          }
          return;
        }

        const [introPreference, notificationPreference] = await AsyncStorage.multiGet([
          'mednotify:intro-seen',
          'mednotify:notifications-enabled',
        ]);
        if (active) {
          setHasSeenIntro(introPreference[1] === 'true');
          setNotificationsEnabled(notificationPreference[1] === 'true');
        }
      } catch (error: unknown) {
        if (active) {
          setHasSeenIntro(false);
          setNotificationsEnabled(false);
          Alert.alert('Could not read this installation’s settings', errorMessage(error));
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const loadReminders = useCallback(async (userId: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    setIsLoadingReminders(true);
    const showSavedSchedule = async (serverError: unknown): Promise<never> => {
      let cached: string | null;
      try {
        cached = await AsyncStorage.getItem(`mednotify:reminders:${userId}`);
      } catch (cacheError: unknown) {
        throw new Error(
          `Could not load your medicine schedule: ${errorMessage(serverError)} `
          + `The offline copy could not be read: ${errorMessage(cacheError)}`,
          { cause: cacheError },
        );
      }
      if (!cached) {
        throw new Error(`Could not load your medicine schedule: ${errorMessage(serverError)}`, { cause: serverError });
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(cached);
      } catch {
        throw new Error('Your saved offline medicine schedule is damaged. Connect to the internet to sync a fresh copy.');
      }
      if (!Array.isArray(parsed) || !parsed.every(isReminderRow)) {
        throw new Error('Your saved offline medicine schedule is not valid. Connect to the internet to sync a fresh copy.');
      }
      setReminders(parsed.map((row) => mapReminder(row)));
      throw new Error(
        `Could not sync your schedule. Showing its saved copy. ${errorMessage(serverError)}`,
        { cause: serverError },
      );
    };

    try {
      const request = supabase
        .from('medication_reminders')
        .select('*')
        .eq('user_id', userId)
        .order('reminder_time');
      let result: Awaited<typeof request>;
      try {
        result = await request;
      } catch (requestError: unknown) {
        return await showSavedSchedule(requestError);
      }
      if (result.error) return await showSavedSchedule(result.error);

      const { data } = result;
      const mapped = data.map((row) => mapReminder(row));
      setReminders(mapped);
      void AsyncStorage.setItem(`mednotify:reminders:${userId}`, JSON.stringify(data))
        .catch((cacheError: unknown) => showNotice(`Schedule synced, but its offline copy could not be saved: ${errorMessage(cacheError)}`));
      return mapped;
    } finally {
      setIsLoadingReminders(false);
    }
  }, [showNotice]);

  const loadDoseHistory = useCallback(async (userId: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    setIsLoadingHistory(true);
    try {
      const { data, error } = await supabase
        .from('medication_dose_logs')
        .select('*')
        .eq('user_id', userId)
        .gte('dose_date', recentDateKeys(7)[0])
        .order('dose_date', { ascending: false })
        .order('taken_at', { ascending: false });
      if (error) throw error;
      if (!data.every(isDoseLogRow)) throw new Error('The saved dose history is invalid and could not be loaded.');
      setDoseLogs(data.map((row) => mapDoseLog(row)));
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const refreshUserData = useCallback(async (userId: string) => {
    const [scheduleResult, historyResult] = await Promise.allSettled([
      loadReminders(userId),
      loadDoseHistory(userId),
    ]);
    const errors = [
      scheduleResult.status === 'rejected'
        ? `Medicine schedule: ${errorMessage(scheduleResult.reason)}`
        : '',
      historyResult.status === 'rejected'
        ? `Dose history: ${errorMessage(historyResult.reason)}`
        : '',
    ].filter(Boolean);
    if (errors.length) showNotice(`Some account data could not be loaded. ${errors.join(' ')}`);
  }, [loadDoseHistory, loadReminders, showNotice]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        setIsBooting(false);
        void refreshUserData(nextUser.id);
      } else {
        setReminders([]);
        setDoseLogs([]);
        setIsLoadingReminders(false);
        setIsLoadingHistory(false);
        setIsBooting(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [refreshUserData]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    const handleUrl = async (url: string | null) => {
      if (!url?.startsWith('mednotify://')) return;
      const parsedUrl = new URL(url);
      const isPasswordReset = `${parsedUrl.protocol}//${parsedUrl.host}${parsedUrl.pathname}` === RESET_REDIRECT_URL;
      const code = parsedUrl.searchParams.get('code');
      if (!code) {
        if (isPasswordReset) {
          setAuthView('reset');
          return;
        }
        showNotice('This account link is incomplete. Request a new link and try again.');
        return;
      }
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (error) {
        showNotice(`Account link could not be opened: ${error.message}`);
        return;
      }
      if (isPasswordReset) setAuthView('update-password');
    };

    void LinkingInitialUrl(handleUrl).catch((error: unknown) => showNotice(errorMessage(error)));
    const subscription = LinkingListener(handleUrl);
    return () => subscription.remove();
  }, [showNotice]);

  useEffect(() => {
    if (!user || !supabase) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshUserData(user.id);
      }
    });
    return () => subscription.remove();
  }, [refreshUserData, user]);

  useEffect(() => {
    if (!notificationsEnabled) return;
    void syncDailyNotifications(reminders)
      .then((warnings) => {
        if (warnings.length) showNotice(`New phone reminders are active, but some old copies could not be cleared and may cause duplicates: ${warnings.join(' ')}`);
      })
      .catch((error: unknown) => showNotice(`Medicine notifications could not be updated: ${errorMessage(error)}`));
  }, [notificationsEnabled, reminders, showNotice]);

  const takenCount = reminders.filter((reminder) => reminder.status === 'taken').length;
  const progress = reminders.length ? Math.round((takenCount / reminders.length) * 100) : 0;
  const nextReminder = reminders.find((reminder) => reminder.status !== 'taken');
  const metadataName = user?.user_metadata.full_name;
  const displayName = typeof metadataName === 'string' && metadataName.trim()
    ? metadataName.trim()
    : user?.email?.split('@')[0] || 'there';
  const todayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
  const sectionOffset = sectionProgress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });

  const signIn = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.signInWithPassword({ email: email.toLowerCase(), password });
    if (error) throw error;
  };

  const signUp = async (name: string, email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signUp({
      email: email.toLowerCase(),
      password,
      options: { data: { full_name: name }, emailRedirectTo: 'mednotify://auth-callback' },
    });
    if (error) throw error;
    return data.session
      ? 'Your account is ready. You are signed in.'
      : 'Your account was created. Sign in to continue.';
  };

  const requestPasswordReset = async (email: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.toLowerCase(), {
      redirectTo: RESET_REDIRECT_URL,
    });
    if (error) throw error;
    return 'If an account exists for that email, a reset link is on its way.';
  };

  const updatePassword = async (password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    return 'Your password has been updated.';
  };

  const addReminder = async (
    name: string,
    dose: string,
    time: string,
    details: {
      instructions: string | null;
      stockRemaining: number | null;
      stockUnit: string;
      unitsPerDose: number;
      lowStockThreshold: number;
      repeatDaily: boolean;
    },
  ) => {
    if (!supabase || !user) throw new Error('Sign in before saving a medicine.');
    const { data, error } = await supabase
      .from('medication_reminders')
      .insert({
        user_id: user.id,
        name,
        dose,
        reminder_time: `${time}:00`,
        repeat_daily: details.repeatDaily,
        instructions: details.instructions,
        stock_remaining: details.stockRemaining,
        stock_unit: details.stockUnit,
        units_per_dose: details.unitsPerDose,
        low_stock_threshold: details.lowStockThreshold,
      })
      .select('*')
      .single();
    if (error) throw error;
    const savedReminder = mapReminder(data);
    const savedReminders = [...reminders.filter((reminder) => reminder.id !== savedReminder.id), savedReminder]
      .sort((left, right) => left.time.localeCompare(right.time));
    setReminders(savedReminders);
    try {
      const cacheKey = `mednotify:reminders:${user.id}`;
      const cached = await AsyncStorage.getItem(cacheKey);
      let cachedRows: ReminderRow[] = [];
      if (cached) {
        const parsed: unknown = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.every(isReminderRow)) {
          cachedRows = parsed.map((row) => ({
            ...row,
            repeat_daily: row.repeat_daily ?? true,
            instructions: row.instructions ?? null,
            stock_remaining: row.stock_remaining ?? null,
            stock_unit: row.stock_unit ?? 'tablets/capsules',
            units_per_dose: row.units_per_dose ?? 1,
            low_stock_threshold: row.low_stock_threshold ?? 5,
          }));
        }
      }
      const updatedCache = [
        ...cachedRows.filter((row) => row.id !== savedReminder.id),
        data,
      ].sort((left, right) => left.reminder_time.localeCompare(right.reminder_time));
      await AsyncStorage.setItem(cacheKey, JSON.stringify(updatedCache));
    } catch (cacheError: unknown) {
      showNotice(`Medicine saved to your account, but its offline copy could not be updated: ${errorMessage(cacheError)}`);
    }

    let reminderNotificationsEnabled = notificationsEnabled;
    let notificationSetupError = '';
    const hasDailyReminders = savedReminders.some((reminder) => reminder.repeatDaily);
    const hasLowStockWarning = details.stockRemaining !== null
      && details.stockRemaining <= details.lowStockThreshold;
    if (!reminderNotificationsEnabled && (hasDailyReminders || hasLowStockWarning)) {
      try {
        reminderNotificationsEnabled = await enableNotifications(savedReminders);
      } catch (notificationError: unknown) {
        notificationSetupError = `Medicine saved, but notification setup failed: ${errorMessage(notificationError)}`;
      }
    }

    if (hasLowStockWarning && details.stockRemaining !== null) {
      let stockMessage = `${name} is low: ${details.stockRemaining} ${details.stockUnit} left.`;
      if (reminderNotificationsEnabled) {
        try {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `Low stock: ${name}`,
              body: stockMessage,
              sound: true,
              data: { mednotifyKind: 'low-stock' },
            },
            trigger: null,
          });
        } catch (notificationError) {
          stockMessage += ` Notification could not be sent: ${errorMessage(notificationError)}`;
        }
      } else {
        stockMessage += ` ${notificationSetupError || 'Enable notifications in your phone settings to receive phone alerts.'}`;
      }
      showNotice(stockMessage);
    } else {
      const notificationMessage = details.repeatDaily
        ? reminderNotificationsEnabled
          ? 'A daily phone reminder is scheduled.'
          : notificationSetupError || 'Enable notifications in Settings to receive daily reminders.'
        : 'Daily repetition is off for this medicine.';
      showNotice(`New medicine added. ${notificationMessage}`);
    }
  };

  const updateTaken = async (reminder: Reminder, taken: boolean) => {
    if (!supabase || !user) return;
    let stockRemaining: number | null;
    try {
      const { data, error } = await supabase.rpc('set_medication_dose_taken', {
        p_reminder_id: reminder.id,
        p_taken: taken,
        p_dose_date: localDateKey(),
      });
      if (error) throw error;
      stockRemaining = data;
    } catch (error: unknown) {
      showNotice(`Could not update ${reminder.name}: ${errorMessage(error, 'The dose update failed without a readable error. Check your connection and try again.')}`);
      return;
    }
    setReminders((current) =>
      current.map((item) => item.id === reminder.id
        ? { ...item, status: taken ? 'taken' : 'upcoming', stockRemaining }
        : item),
    );
    let historyErrorMessage = '';
    try {
      await loadDoseHistory(user.id);
    } catch (historyError) {
      historyErrorMessage = ` History could not refresh: ${errorMessage(historyError)}`;
    }

    const crossedLowStockThreshold = taken
      && reminder.stockRemaining !== null
      && stockRemaining !== null
      && reminder.stockRemaining > reminder.lowStockThreshold
      && stockRemaining <= reminder.lowStockThreshold;
    let message = taken ? 'Marked as taken. Nice work.' : 'Dose marked as not taken.';
    if (crossedLowStockThreshold) {
      message = `${reminder.name} is low: ${stockRemaining} ${reminder.stockUnit} left.`;
      if (notificationsEnabled) {
        try {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `Low stock: ${reminder.name}`,
              body: message,
              sound: true,
              data: { mednotifyKind: 'low-stock', reminderId: reminder.id },
            },
            trigger: null,
          });
        } catch (notificationError) {
          message += ` Notification could not be sent: ${errorMessage(notificationError)}`;
        }
      }
    }
    showNotice(message + historyErrorMessage);
  };

  const restockReminder = async (reminder: Reminder, quantity: number) => {
    if (!supabase || !user || reminder.stockRemaining === null) {
      throw new Error('Stock tracking is not enabled for this medicine.');
    }
    const stockRemaining = reminder.stockRemaining + quantity;
    const { error } = await supabase
      .from('medication_reminders')
      .update({ stock_remaining: stockRemaining })
      .eq('id', reminder.id)
      .eq('user_id', user.id)
      .select('id')
      .single();
    if (error) throw error;
    setReminders((current) =>
      current.map((item) => item.id === reminder.id ? { ...item, stockRemaining } : item),
    );
    showNotice(`${reminder.name} stock updated to ${stockRemaining} ${reminder.stockUnit}.`);
  };

  const removeReminder = (reminder: Reminder) => {
    const userId = user?.id;
    Alert.alert('Remove medicine?', `Remove ${reminder.name} from your schedule?`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          if (!supabase || !userId) {
            showNotice('Sign in again before removing a medicine.');
            return;
          }
          void (async () => {
            try {
              const { error } = await supabase
                .from('medication_reminders')
                .delete()
                .eq('id', reminder.id)
                .eq('user_id', userId)
                .select('id')
                .single();
              if (error) throw error;
              setReminders((current) => current.filter((item) => item.id !== reminder.id));
              showNotice('Medicine removed from your schedule.');
            } catch (error) {
              showNotice(`Could not remove ${reminder.name}: ${errorMessage(error)}`);
            }
          })();
        },
      },
    ]);
  };

  const enableNotifications = async (scheduledReminders: Reminder[] = reminders): Promise<boolean> => {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, {
        name: 'Medicine reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#287f68',
      });
    }

    const current = await Notifications.getPermissionsAsync();
    const result = current.granted ? current : await Notifications.requestPermissionsAsync();
    if (!result.granted) {
      showNotice('Notification permission was not granted. You can enable it in your phone settings.');
      return false;
    }

    const cleanupWarnings = await syncDailyNotifications(scheduledReminders);
    setNotificationsEnabled(true);
    try {
      await AsyncStorage.setItem('mednotify:notifications-enabled', 'true');
    } catch (error: unknown) {
      showNotice(`Phone reminders are scheduled for this session, but the setting could not be saved: ${errorMessage(error)}`);
      return true;
    }
    showNotice(cleanupWarnings.length
      ? `Daily phone reminders are active, but some old copies could not be cleared and may cause duplicates: ${cleanupWarnings.join(' ')}`
      : 'Daily medicine notifications are enabled on this device.');
    return true;
  };

  const snoozeReminder = async (reminder: Reminder) => {
    if (!notificationsEnabled) {
      showNotice('Enable notifications in Settings to snooze a reminder.');
      return;
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Snoozed: ${reminder.name}`,
        body: `${reminder.dose} reminder in 10 minutes.`,
        sound: true,
        data: { mednotifyKind: 'snooze', reminderId: reminder.id },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 600 },
    });
    showNotice(`${reminder.name} reminder snoozed for 10 minutes.`);
  };

  const signOut = async () => {
    if (!supabase) {
      showNotice('Sign out is unavailable because Supabase is not configured.');
      return;
    }
    const cleanupErrors: string[] = [];
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch (error: unknown) {
      cleanupErrors.push(`Phone reminders could not be cleared: ${errorMessage(error)}`);
    }
    try {
      await AsyncStorage.removeItem('mednotify:notifications-enabled');
    } catch (error: unknown) {
      cleanupErrors.push(`The local notification setting could not be cleared: ${errorMessage(error)}`);
    }
    setNotificationsEnabled(false);
    const { error } = await supabase.auth.signOut();
    setDoseLogs([]);
    if (error) throw error;
    showNotice(cleanupErrors.length
      ? `Signed out. ${cleanupErrors.join(' ')}`
      : 'You have been signed out.');
  };

  const completeIntro = async () => {
    try {
      await AsyncStorage.setItem('mednotify:intro-seen', 'true');
    } catch (error) {
      Alert.alert('Could not save this setting', errorMessage(error));
    }
    setHasSeenIntro(true);
  };

  if (!isSupabaseConfigured) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.setupCard}>
            <Brand />
            <Text style={styles.eyebrow}>ONE-TIME SETUP</Text>
            <Text style={styles.pageTitle}>Connect your Supabase project</Text>
            <Text style={styles.bodyText}>
              Add your project URL and publishable key to a local <Text style={styles.code}>.env</Text> file using
              <Text style={styles.code}> .env.example</Text> as a template. Then run the SQL in
              <Text style={styles.code}> supabase/schema.sql</Text> in your Supabase SQL Editor and restart Expo.
            </Text>
            <Text style={styles.bodyText}>
              The app uses Supabase Auth and row-level security so each account can only access its own medicine schedule.
              Never put a service-role key in the mobile app.
            </Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (isBooting) {
    return (
      <SafeAreaProvider>
        <AppLoadingScreen />
      </SafeAreaProvider>
    );
  }

  if (hasSeenIntro === null) {
    return (
      <SafeAreaProvider>
        <AppLoadingScreen />
      </SafeAreaProvider>
    );
  }

  if (!hasSeenIntro) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safeArea}>
          <OnboardingScreen onComplete={() => void completeIntro()} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (!user || authView === 'update-password') {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safeArea}>
          <AuthScreen
            key={authView}
            initialView={authView}
            onSignIn={signIn}
            onSignUp={signUp}
            onRequestPasswordReset={requestPasswordReset}
            onUpdatePassword={updatePassword}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <Brand />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enable notifications"
            onPress={() => void enableNotifications().catch((error: unknown) => showNotice(errorMessage(error)))}
            style={styles.topIconButton}
          >
            <Text style={styles.topIcon}>♧</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Help"
            onPress={() => Alert.alert('Medicine reminders', 'For each medicine, choose whether its phone alarm repeats every day at the selected time. Allow notifications when prompted so daily alarms can arrive while the app is closed. If you skip permission, you can enable notifications in Settings. Always follow your healthcare provider’s instructions.')}
            style={styles.helpButton}
          >
            <Text style={styles.helpText}>?</Text>
          </Pressable>
        </View>

        <ScrollView style={styles.mainScroll} contentContainerStyle={styles.scrollContent}>
          <Animated.View style={{ opacity: sectionProgress, transform: [{ translateY: sectionOffset }] }}>
          {activeSection === 'overview' && (
            <Overview
              name={displayName}
              todayLabel={todayLabel}
              reminders={reminders}
              takenCount={takenCount}
              progress={progress}
              nextReminder={nextReminder}
              loading={isLoadingReminders}
              onAdd={() => setIsAdding(true)}
              onTaken={(reminder) => void updateTaken(reminder, reminder.status !== 'taken')}
              onSnooze={(reminder) => void snoozeReminder(reminder).catch((error: unknown) => showNotice(errorMessage(error)))}
              onRemove={removeReminder}
              onRestock={restockReminder}
            />
          )}
          {activeSection === 'history' && (
            <History reminders={reminders} doseLogs={doseLogs} loading={isLoadingHistory} />
          )}
          {activeSection === 'settings' && (
            <Settings
              email={user.email ?? ''}
              notificationsEnabled={notificationsEnabled}
              onEnableNotifications={() => void enableNotifications().catch((error: unknown) => showNotice(errorMessage(error)))}
              onSignOut={() => void signOut().catch((error: unknown) => showNotice(errorMessage(error)))}
            />
          )}
          </Animated.View>
        </ScrollView>

        {notice ? <Text accessibilityRole="alert" style={styles.toast}>{notice}</Text> : null}
        <View style={styles.tabBar}>
          <TabButton label="Today" icon="▦" active={activeSection === 'overview'} onPress={() => setActiveSection('overview')} />
          <TabButton label="History" icon="◷" active={activeSection === 'history'} onPress={() => setActiveSection('history')} />
          <TabButton label="Settings" icon="⚙" active={activeSection === 'settings'} onPress={() => setActiveSection('settings')} />
        </View>

        <AddReminderModal visible={isAdding} onClose={() => setIsAdding(false)} onSave={addReminder} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Overview({
  name,
  todayLabel,
  reminders,
  takenCount,
  progress,
  nextReminder,
  loading,
  onAdd,
  onTaken,
  onSnooze,
  onRemove,
  onRestock,
}: {
  name: string;
  todayLabel: string;
  reminders: Reminder[];
  takenCount: number;
  progress: number;
  nextReminder: Reminder | undefined;
  loading: boolean;
  onAdd: () => void;
  onTaken: (reminder: Reminder) => void;
  onSnooze: (reminder: Reminder) => void;
  onRemove: (reminder: Reminder) => void;
  onRestock: (reminder: Reminder, quantity: number) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [restockingId, setRestockingId] = useState<string | null>(null);
  const [restockAmount, setRestockAmount] = useState('');
  const [refillError, setRefillError] = useState('');
  const filteredReminders = reminders.filter((reminder) =>
    `${reminder.name} ${reminder.dose} ${reminder.instructions ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const saveRestock = async (reminder: Reminder) => {
    const quantity = Number(restockAmount);
    if (!Number.isInteger(quantity) || quantity < 1) {
      setRefillError('Enter a whole number greater than zero.');
      return;
    }
    setRefillError('');
    try {
      await onRestock(reminder, quantity);
      setRestockingId(null);
      setRestockAmount('');
    } catch (error) {
      setRefillError(errorMessage(error));
    }
  };

  return (
    <View>
      <Text style={styles.eyebrow}>{todayLabel.toUpperCase()}</Text>
      <Text style={styles.pageTitle}>Good morning, {name.split(' ')[0]}</Text>
      <Text style={styles.subtitle}>Stay on track, one dose at a time.</Text>

      <View style={styles.summaryGrid}>
        <View style={[styles.summaryCard, styles.progressCard]}>
          <Text style={styles.cardEyebrow}>TODAY'S PROGRESS</Text>
          <Text style={styles.summaryNumber}>{takenCount}<Text style={styles.summarySuffix}> of {reminders.length} doses</Text></Text>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View>
          <Text style={styles.progressLabel}>{progress}% complete</Text>
        </View>
        <View style={[styles.summaryCard, styles.nextCard]}>
          <Text style={styles.cardEyebrow}>UP NEXT</Text>
          <Text numberOfLines={2} style={styles.nextName}>{nextReminder?.name ?? 'All caught up'}</Text>
          <Text style={styles.nextDose}>
            {nextReminder
              ? `${formatReminderTime(nextReminder.time)} · ${nextReminder.dose}`
              : 'You have taken every dose today.'}
          </Text>
        </View>
      </View>

      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.sectionTitle}>Your medicines</Text>
          <Text style={styles.bodyText}>Keep your daily routine close at hand.</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={onAdd} style={styles.addButton}>
          <Text style={styles.addButtonText}>+ Add</Text>
        </Pressable>
      </View>

      {reminders.length > 0 && (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search medicines or notes"
          placeholderTextColor="#94a3a0"
          style={styles.searchInput}
          accessibilityLabel="Search medicine schedule"
          returnKeyType="search"
        />
      )}

      {loading ? (
        <ActivityIndicator style={styles.listLoading} color="#287f68" />
      ) : reminders.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>＋</Text>
          <Text style={styles.sectionTitle}>Your schedule is ready to begin</Text>
          <Text style={styles.bodyText}>Add a medicine and choose whether its phone alarm repeats every day.</Text>
          <Pressable onPress={onAdd} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Add your first medicine</Text>
          </Pressable>
        </View>
      ) : filteredReminders.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.sectionTitle}>No matching medicines</Text>
          <Text style={styles.bodyText}>Try a different medicine name, dosage, or note.</Text>
        </View>
      ) : (
        filteredReminders.map((reminder) => (
          <View key={reminder.id} style={styles.medicineCard}>
            <View style={styles.medicineIcon}><Text style={styles.medicineIconText}>✚</Text></View>
            <View style={styles.medicineDetails}>
              <Text numberOfLines={1} style={styles.medicineName}>{reminder.name}</Text>
              <Text numberOfLines={1} style={styles.medicineDose}>{reminder.dose}</Text>
              {reminder.instructions ? (
                <Text numberOfLines={2} style={styles.medicineInstructions}>{reminder.instructions}</Text>
              ) : null}
              {reminder.stockRemaining !== null && (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.medicineStock,
                    reminder.stockRemaining <= reminder.lowStockThreshold && styles.lowStock,
                  ]}
                >
                  {reminder.stockRemaining} {reminder.stockUnit} left
                </Text>
              )}
              <Text style={styles.medicineTime}>
                {formatReminderTime(reminder.time)} · {reminder.repeatDaily ? 'Repeats daily' : 'Daily repeat off'}
              </Text>
              {reminder.stockRemaining !== null && (
                restockingId === reminder.id ? (
                  <View style={styles.refillInline}>
                    <TextInput
                      value={restockAmount}
                      onChangeText={setRestockAmount}
                      placeholder="+ units"
                      placeholderTextColor="#94a3a0"
                      keyboardType="number-pad"
                      accessibilityLabel={`Units to add for ${reminder.name}`}
                      style={styles.refillInput}
                    />
                    <Pressable onPress={() => void saveRestock(reminder)} style={styles.refillButton}>
                      <Text style={styles.refillButtonText}>Add</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => { setRestockingId(null); setRestockAmount(''); setRefillError(''); }}
                      style={styles.refillCancel}
                    >
                      <Text style={styles.refillCancelText}>Cancel</Text>
                    </Pressable>
                    {refillError ? <Text accessibilityRole="alert" style={styles.refillError}>{refillError}</Text> : null}
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => { setRestockAmount(''); setRefillError(''); setRestockingId(reminder.id); }}
                    style={styles.refillLink}
                  >
                    <Text style={styles.refillLinkText}>+ Refill stock</Text>
                  </Pressable>
                )
              )}
            </View>
            <View style={styles.rowActions}>
              {reminder.status !== 'taken' ? (
                <>
                  <Pressable onPress={() => onSnooze(reminder)} style={styles.secondarySmallButton}>
                    <Text style={styles.secondarySmallText}>Snooze</Text>
                  </Pressable>
                  <Pressable onPress={() => onTaken(reminder)} style={styles.primarySmallButton}>
                    <Text style={styles.primarySmallText}>Taken</Text>
                  </Pressable>
                </>
              ) : (
                <Pressable onPress={() => onTaken(reminder)} style={styles.takenPill}>
                  <Text style={styles.takenText}>✓ Taken</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${reminder.name}`}
                onPress={() => onRemove(reminder)}
                style={styles.deleteButton}
              >
                <Text style={styles.deleteText}>×</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      <Text style={styles.safetyNote}>
        Reminders are for personal tracking only. Always follow the instructions from your healthcare provider.
      </Text>
    </View>
  );
}

function History({
  reminders,
  doseLogs,
  loading,
}: {
  reminders: Reminder[];
  doseLogs: DoseLog[];
  loading: boolean;
}) {
  const days = recentDateKeys().map((date) => {
    const activeReminders = reminders.filter((reminder) => localDateKey(new Date(reminder.createdAt)) <= date).length;
    const taken = doseLogs.filter((log) => log.date === date).length;
    const expected = Math.max(activeReminders, taken);
    return { date, taken, expected };
  });
  const totalTaken = days.reduce((total, day) => total + day.taken, 0);
  const totalExpected = days.reduce((total, day) => total + day.expected, 0);
  const adherence = totalExpected ? Math.min(100, Math.round((totalTaken / totalExpected) * 100)) : 0;

  return (
    <View style={styles.page}>
      <Text style={styles.eyebrow}>YOUR ROUTINE</Text>
      <Text style={styles.pageTitle}>Dose history</Text>
      <Text style={styles.subtitle}>Your recent doses and weekly progress.</Text>
      <View style={styles.historyCard}>
        <Text style={styles.sectionTitle}>Last 7 days</Text>
        <Text style={styles.weekSummary}>
          {totalTaken} of {totalExpected} scheduled doses · {adherence}% complete
        </Text>
        {loading ? (
          <ActivityIndicator style={styles.listLoading} color="#287f68" />
        ) : days.map((day) => {
          const progress = day.expected ? Math.min(100, Math.round((day.taken / day.expected) * 100)) : 0;
          const date = new Date(`${day.date}T12:00:00`);
          const label = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'numeric', day: 'numeric' }).format(date);
          return (
            <View key={day.date} style={styles.weekRow}>
              <Text style={styles.weekLabel}>{label}</Text>
              <View style={styles.weekTrack}>
                <View style={[styles.weekFill, { width: `${progress}%` }]} />
              </View>
              <Text style={styles.weekCount}>{day.taken}/{day.expected}</Text>
            </View>
          );
        })}
      </View>

      <View style={styles.historyCard}>
        <Text style={styles.sectionTitle}>Recently taken</Text>
        {loading ? (
          <ActivityIndicator style={styles.listLoading} color="#287f68" />
        ) : doseLogs.length > 0
          ? doseLogs.map((log) => (
              <View key={log.id} style={styles.historyItem}>
                <Text style={styles.historyCheck}>✓</Text>
                <View style={styles.medicineDetails}>
                  <Text numberOfLines={1} style={styles.medicineName}>{log.medicineName}</Text>
                  <Text style={styles.medicineDose}>
                    {log.dose} · {new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(`${log.date}T12:00:00`))} at {formatReminderTime(log.time)}
                  </Text>
                </View>
              </View>
            ))
          : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>◷</Text>
              <Text style={styles.bodyText}>Mark a scheduled medicine as taken to start your history.</Text>
            </View>
          )}
      </View>
    </View>
  );
}

function Settings({
  email,
  notificationsEnabled,
  onEnableNotifications,
  onSignOut,
}: {
  email: string;
  notificationsEnabled: boolean;
  onEnableNotifications: () => void;
  onSignOut: () => void;
}) {
  return (
    <View style={styles.page}>
      <Text style={styles.eyebrow}>PREFERENCES</Text>
      <Text style={styles.pageTitle}>Settings</Text>
      <Text style={styles.subtitle}>Control how mednotify keeps you on track.</Text>
      <View style={styles.settingsCard}>
        <Text style={styles.sectionTitle}>Phone notifications</Text>
        <Text style={styles.bodyText}>
          {notificationsEnabled
            ? 'Scheduled on this device, so medicine reminders can arrive while the app is closed.'
            : 'Enable local phone notifications for your medicine schedule.'}
        </Text>
        <Pressable onPress={onEnableNotifications} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>{notificationsEnabled ? 'Refresh notifications' : 'Enable notifications'}</Text>
        </Pressable>
      </View>
      <View style={styles.settingsCard}>
        <Text style={styles.sectionTitle}>Account</Text>
        <Text style={styles.bodyText}>{email}</Text>
        <Pressable onPress={onSignOut} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Sign out</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Brand() {
  return (
    <View style={styles.brandWrap}>
      <View style={styles.brandMark}><Text style={styles.brandPlus}>+</Text></View>
      <Text style={styles.brandText}>med<Text style={styles.brandAccent}>notify</Text></Text>
    </View>
  );
}

function AppLoadingScreen() {
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.28, 0.08] });

  return (
    <SafeAreaView style={[styles.safeArea, styles.splash]}>
      <View style={styles.splashContent}>
        <View style={styles.splashMarkWrap}>
          <Animated.View style={[styles.splashGlow, { opacity, transform: [{ scale }] }]} />
          <View style={styles.splashMark}><Text style={styles.splashPlus}>+</Text></View>
        </View>
        <Text style={styles.splashWordmark}>med<Text style={styles.brandAccent}>notify</Text></Text>
        <Text style={styles.splashTagline}>A calmer way to stay on track.</Text>
        <View style={styles.splashStatus}>
          <ActivityIndicator size="small" color="#287f68" />
          <Text style={styles.loadingText}>Preparing your care space</Text>
        </View>
      </View>
      <Text style={styles.splashFooter}>YOUR DAILY CARE COMPANION</Text>
    </SafeAreaView>
  );
}

function TabButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={styles.tabButton}>
      <Text style={[styles.tabIcon, active && styles.activeTabText]}>{icon}</Text>
      <Text style={[styles.tabLabel, active && styles.activeTabText]}>{label}</Text>
    </Pressable>
  );
}

async function syncDailyNotifications(reminders: Reminder[]): Promise<string[]> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const dailyReminders = scheduled.filter((notification) =>
    notification.content.data?.mednotifyKind === 'daily-dose'
    || (notification.content.title?.startsWith('Medicine reminder:') ?? false),
  );
  const createdIdentifiers: string[] = [];
  for (const reminder of reminders.filter((item) => item.repeatDaily)) {
    const [hour, minute] = reminder.time.split(':').map(Number);
    try {
      const identifier = await Notifications.scheduleNotificationAsync({
        content: {
          title: `Medicine reminder: ${reminder.name}`,
          body: `Time for ${reminder.dose}.`,
          sound: true,
          data: { mednotifyKind: 'daily-dose', reminderId: reminder.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL } : {}),
        },
      });
      createdIdentifiers.push(identifier);
    } catch (error: unknown) {
      const cleanupResults = await Promise.allSettled(
        createdIdentifiers.map((identifier) => Notifications.cancelScheduledNotificationAsync(identifier)),
      );
      const cleanupError = cleanupResults.find((result) => result.status === 'rejected');
      const cleanupMessage = cleanupError?.status === 'rejected'
        ? ` New reminder entries could not all be rolled back; duplicates may occur. ${errorMessage(cleanupError.reason)}`
        : '';
      throw new Error(
        `Could not schedule the phone reminder for ${reminder.name}: ${errorMessage(error)}.${cleanupMessage}`,
        { cause: error },
      );
    }
  }
  const cleanupWarnings: string[] = [];
  for (const notification of dailyReminders) {
    try {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier);
    } catch (error: unknown) {
      cleanupWarnings.push(errorMessage(error, `Could not clear previous reminder ${notification.identifier}.`));
    }
  }
  return cleanupWarnings;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f5f8f5' },
  splash: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  splashContent: { alignItems: 'center', marginTop: -34 },
  splashMarkWrap: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center' },
  splashGlow: { position: 'absolute', width: 104, height: 104, borderRadius: 34, backgroundColor: '#80b59f' },
  splashMark: { width: 76, height: 76, borderRadius: 26, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center', shadowColor: '#1e5d4a', shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  splashPlus: { color: '#fff', fontSize: 50, lineHeight: 56, fontWeight: '700' },
  splashWordmark: { color: '#1e3933', fontSize: 31, fontWeight: '800', letterSpacing: -0.8, marginTop: 15 },
  splashTagline: { color: '#71817c', fontSize: 14, marginTop: 7 },
  splashStatus: { alignItems: 'center', marginTop: 32, gap: 10 },
  loadingText: { color: '#667872', fontSize: 13, fontWeight: '600' },
  splashFooter: { position: 'absolute', bottom: 24, color: '#91a19a', fontSize: 9, letterSpacing: 1.8, fontWeight: '700' },
  setupCard: { margin: 22, padding: 22, borderRadius: 20, backgroundColor: '#fff', gap: 14 },
  code: { color: '#287f68', fontWeight: '700' },
  topBar: { minHeight: 54, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e7ede9' },
  brandWrap: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  brandMark: { width: 27, height: 27, borderRadius: 9, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center' },
  brandPlus: { color: '#fff', fontSize: 21, lineHeight: 24, fontWeight: '700' },
  brandText: { color: '#1e3933', fontSize: 18, fontWeight: '700', marginLeft: 8 },
  brandAccent: { color: '#287f68' },
  topIconButton: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#eaf3ed', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  topIcon: { color: '#287f68', fontSize: 19 },
  helpButton: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: '#d9e3dd', alignItems: 'center', justifyContent: 'center' },
  helpText: { color: '#49615a', fontSize: 16, fontWeight: '700' },
  mainScroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 },
  page: { flex: 1 },
  eyebrow: { color: '#287f68', fontSize: 9, letterSpacing: 1.2, fontWeight: '700', marginBottom: 5 },
  pageTitle: { color: '#203b34', fontSize: 24, lineHeight: 30, fontWeight: '700' },
  subtitle: { color: '#6e7d79', fontSize: 13, lineHeight: 18, marginTop: 4, marginBottom: 14 },
  summaryGrid: { gap: 9, marginBottom: 18 },
  summaryCard: { minHeight: 108, borderRadius: 14, padding: 13 },
  progressCard: { backgroundColor: '#e5f1e9' },
  nextCard: { backgroundColor: '#e8f0f5' },
  cardEyebrow: { color: '#57716a', fontSize: 9, letterSpacing: 1, fontWeight: '700' },
  summaryNumber: { color: '#203b34', fontSize: 21, fontWeight: '700', marginTop: 6 },
  summarySuffix: { color: '#71817c', fontSize: 12, fontWeight: '500' },
  progressTrack: { height: 6, borderRadius: 5, backgroundColor: '#cadbd0', overflow: 'hidden', marginTop: 10 },
  progressFill: { height: 6, borderRadius: 5, backgroundColor: '#287f68' },
  progressLabel: { color: '#5e756e', fontSize: 10, marginTop: 5 },
  nextName: { color: '#203b34', fontSize: 16, fontWeight: '700', marginTop: 7 },
  nextDose: { color: '#6e7d79', fontSize: 11, marginTop: 4 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { color: '#263d36', fontSize: 15, fontWeight: '700' },
  bodyText: { color: '#788985', fontSize: 11, lineHeight: 16, marginTop: 3 },
  addButton: { minHeight: 40, borderRadius: 9, backgroundColor: '#287f68', paddingVertical: 8, paddingHorizontal: 12, justifyContent: 'center' },
  addButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  searchInput: { minHeight: 42, borderWidth: 1, borderColor: '#dce6e1', borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 12, color: '#21312f', fontSize: 13, marginBottom: 10 },
  listLoading: { marginVertical: 24 },
  emptyCard: { alignItems: 'center', padding: 16, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e8eeea' },
  emptyIcon: { color: '#73a592', fontSize: 26, marginBottom: 5 },
  primaryButton: { alignSelf: 'stretch', minHeight: 44, borderRadius: 10, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingHorizontal: 12 },
  primaryButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  medicineCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: '#e8eeea' },
  medicineIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#e7f3ed', alignItems: 'center', justifyContent: 'center' },
  medicineIconText: { color: '#287f68', fontSize: 17 },
  medicineDetails: { flex: 1, marginLeft: 8 },
  medicineName: { color: '#263d36', fontSize: 13, fontWeight: '700' },
  medicineDose: { color: '#82908b', fontSize: 10, marginTop: 2 },
  medicineInstructions: { color: '#60766f', fontSize: 10, lineHeight: 14, marginTop: 2 },
  medicineStock: { color: '#60766f', fontSize: 10, fontWeight: '600', marginTop: 3 },
  lowStock: { color: '#b34343' },
  medicineTime: { color: '#536a63', fontSize: 10, fontWeight: '600', marginTop: 3 },
  refillLink: { alignSelf: 'flex-start', minHeight: 30, justifyContent: 'center', marginTop: 2 },
  refillLinkText: { color: '#287f68', fontSize: 10, fontWeight: '700' },
  refillInline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 4 },
  refillInput: { minWidth: 74, flex: 1, minHeight: 34, borderWidth: 1, borderColor: '#dce6e1', borderRadius: 8, backgroundColor: '#fff', paddingHorizontal: 8, color: '#21312f', fontSize: 11 },
  refillButton: { minWidth: 42, minHeight: 34, borderRadius: 8, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  refillButtonText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  refillCancel: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 4 },
  refillCancelText: { color: '#60766f', fontSize: 10, fontWeight: '600' },
  refillError: { width: '100%', color: '#b34343', fontSize: 10, lineHeight: 14 },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 5 },
  secondarySmallButton: { minWidth: 42, minHeight: 40, borderWidth: 1, borderColor: '#dce6e1', borderRadius: 8, paddingVertical: 5, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  secondarySmallText: { color: '#60766f', fontSize: 9, fontWeight: '600' },
  primarySmallButton: { minWidth: 42, minHeight: 40, borderRadius: 8, backgroundColor: '#287f68', paddingVertical: 5, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  primarySmallText: { color: '#fff', fontSize: 9, fontWeight: '700' },
  takenPill: { minWidth: 42, minHeight: 40, borderRadius: 8, backgroundColor: '#e3f2e9', paddingVertical: 5, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  takenText: { color: '#287f68', fontSize: 9, fontWeight: '700' },
  deleteButton: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: '#a1aaa6', fontSize: 18 },
  safetyNote: { color: '#84928d', fontSize: 10, lineHeight: 15, marginTop: 12, marginBottom: 10 },
  historyCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e8eeea', borderRadius: 14, padding: 13, marginBottom: 11 },
  weekSummary: { color: '#71817c', fontSize: 11, marginTop: 4, marginBottom: 10 },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  weekLabel: { width: 68, color: '#536a63', fontSize: 10, fontWeight: '600' },
  weekTrack: { flex: 1, height: 6, borderRadius: 5, backgroundColor: '#e8eeea', overflow: 'hidden' },
  weekFill: { height: 6, borderRadius: 5, backgroundColor: '#287f68' },
  weekCount: { width: 36, textAlign: 'right', color: '#60766f', fontSize: 10, fontWeight: '600' },
  historyItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#edf1ee' },
  historyCheck: { width: 27, height: 27, borderRadius: 14, color: '#287f68', backgroundColor: '#e3f2e9', textAlign: 'center', textAlignVertical: 'center', overflow: 'hidden', fontWeight: '700', marginRight: 8 },
  settingsCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e8eeea', borderRadius: 14, padding: 13, marginBottom: 10 },
  secondaryButton: { minHeight: 42, borderWidth: 1, borderColor: '#dce6e1', borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  secondaryButtonText: { color: '#536a63', fontSize: 12, fontWeight: '700' },
  tabBar: { minHeight: 56, flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e5ece8', backgroundColor: '#fff', paddingHorizontal: 8 },
  tabButton: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabIcon: { color: '#82908b', fontSize: 16 },
  tabLabel: { color: '#82908b', fontSize: 9, fontWeight: '600' },
  activeTabText: { color: '#287f68' },
  toast: { marginHorizontal: 14, marginTop: 6, marginBottom: 8, overflow: 'hidden', backgroundColor: '#263d36', color: '#fff', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, fontSize: 11, lineHeight: 16 },
});

async function LinkingInitialUrl(handleUrl: (url: string | null) => Promise<void>) {
  await handleUrl((await Linking.getInitialURL()) ?? null);
}

function LinkingListener(handleUrl: (url: string | null) => Promise<void>) {
  return Linking.addEventListener('url', ({ url }) => {
    void handleUrl(url).catch((error: unknown) => Alert.alert('Password reset', errorMessage(error)));
  });
}
