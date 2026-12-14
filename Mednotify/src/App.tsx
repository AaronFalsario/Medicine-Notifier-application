import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import './App.css';
import Intro from './Intro';
import Login from './log';
import NurseAssistant, { speak } from './NurseAssistant';
import EmergencyCard from './EmergencyCard';
import ResetPassword from './pass';
import { medicineOptions } from './data/medicineOptions';
import { getErrorMessage } from './errors';
import { isSupabaseConfigured, supabase, type ReminderRow } from './supabase';
import {
  addDaysToDateKey,
  convertClockTime,
  dateAtTimeInTimeZone,
  dateKeyInTimeZone,
  DEFAULT_TIME_ZONE,
  formatDateInTimeZone,
  getTimeZoneInfo,
  greetingForTimeZone,
  isTimeZoneId,
  supportedTimeZones,
  type TimeZoneId,
} from './timezones';

type Reminder = {
  id: string;
  name: string;
  dose: string;
  time: string;
  period: string;
  color: string;
  repeatDaily: boolean;
  instructions: string | null;
  stockRemaining: number | null;
  stockUnit: string;
  unitsPerDose: number;
  lowStockThreshold: number;
  lastTakenOn: string | null;
  status: 'upcoming' | 'due' | 'taken';
};

// --- SVG ICON COMPONENT ---
const BellIcon = ({ enabled }: { enabled: boolean }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    {!enabled && <line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" strokeWidth="2" />}
  </svg>
);
// ---------------------------

const localDateKey = (date = new Date(), timeZone: TimeZoneId = DEFAULT_TIME_ZONE) => dateKeyInTimeZone(date, timeZone);

const to24HourTime = (hour: number, minute: number, period: string) => {
  const hour24 = (hour % 12) + (period === 'PM' ? 12 : 0);
  return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};

const formatTimeLabel = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  const hour = hours % 12 || 12;
  const period = hours >= 12 ? 'PM' : 'AM';
  return `${String(hour).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
};

const nextOccurrenceForTime = (time: string, timeZone: TimeZoneId, now = new Date()) => {
  const today = localDateKey(now, timeZone);
  let next = dateAtTimeInTimeZone(today, time, timeZone);
  if (next.getTime() <= now.getTime()) {
    next = dateAtTimeInTimeZone(addDaysToDateKey(today, 1), time, timeZone);
  }
  return next;
};

const mapReminder = (row: ReminderRow, timeZone: TimeZoneId): Reminder => {
  const canonicalTime = row.reminder_time.slice(0, 5);
  const displayTime = convertClockTime(canonicalTime, DEFAULT_TIME_ZONE, timeZone);
  const [hoursText, minutesText] = displayTime.split(':');
  const hours = Number(hoursText);
  const minutes = Number(minutesText);
  if (!Number.isInteger(hours) || hours < 0 || hours > 23 || !Number.isInteger(minutes) || minutes < 0 || minutes > 59) {
    throw new Error(`The saved reminder time for ${row.name} is invalid.`);
  }
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 || 12;
  const now = new Date();
  const today = localDateKey(now, timeZone);
  const scheduledAt = dateAtTimeInTimeZone(today, displayTime, timeZone);
  const createdAt = new Date(row.created_at);
  const addedAfterTodayReminderTime = localDateKey(createdAt, timeZone) === today
    && scheduledAt.getTime() <= createdAt.getTime();

  return {
    id: row.id,
    name: row.name,
    dose: row.dose,
    time: `${String(displayHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    period,
    color: 'sky',
    repeatDaily: row.repeat_daily ?? true,
    instructions: row.instructions ?? null,
    stockRemaining: row.stock_remaining ?? null,
    stockUnit: row.stock_unit ?? 'tablets/capsules',
    unitsPerDose: row.units_per_dose ?? 1,
    lowStockThreshold: row.low_stock_threshold ?? 5,
    lastTakenOn: row.last_taken_on,
    status: row.last_taken_on === today
      ? 'taken'
      : scheduledAt.getTime() <= now.getTime() && !addedAfterTodayReminderTime ? 'due' : 'upcoming',
  };
};

function App() {
  const [isBooting, setIsBooting] = useState(isSupabaseConfigured);
  const [isAuthReady, setIsAuthReady] = useState(!isSupabaseConfigured);
  const [hasSeenIntro, setHasSeenIntro] = useState(() => localStorage.getItem('mednotify-intro-seen') === 'true');
  const [selectedTimeZone, setSelectedTimeZone] = useState<TimeZoneId>(() => {
    const savedTimeZone = localStorage.getItem('mednotify-time-zone');
    return isTimeZoneId(savedTimeZone) ? savedTimeZone : DEFAULT_TIME_ZONE;
  });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authView, setAuthView] = useState<'login' | 'reset' | 'update-password'>('login');
  const [scheduleState, setScheduleState] = useState<{
    userId: string;
    reminders: Reminder[];
    error: string;
  } | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [medicineSearch, setMedicineSearch] = useState('');
  const [selectedMedicine, setSelectedMedicine] = useState('');
  const [medicineInstructions, setMedicineInstructions] = useState('');
  const [stockRemaining, setStockRemaining] = useState('');
  const [stockUnit, setStockUnit] = useState('tablets/capsules');
  const [customStockUnit, setCustomStockUnit] = useState('');
  const [unitsPerDose, setUnitsPerDose] = useState('1');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [addError, setAddError] = useState('');
  const [isSavingReminder, setIsSavingReminder] = useState(false);
  const [activeTab, setActiveTab] = useState('Today');
  const [activeSection, setActiveSection] = useState<'overview' | 'medicines' | 'history' | 'settings' | 'help' | 'nurse' | 'emergency'>('overview');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isTimeZoneModalOpen, setIsTimeZoneModalOpen] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<Reminder | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => localStorage.getItem('mednotify-notifications') === 'true');
  const [isHeaderScrolling, setIsHeaderScrolling] = useState(false);
  const [clockNow, setClockNow] = useState(() => new Date());
  const [reminderTime, setReminderTime] = useState('09:00');
  const [repeatDaily, setRepeatDaily] = useState(true);
  const [localToday, setLocalToday] = useState(() => localDateKey(new Date(), selectedTimeZone));
  const [notice, setNotice] = useState('');

  const reminders = useMemo(
    () => currentUser && scheduleState?.userId === currentUser.id
      ? scheduleState.reminders.map((reminder) => (
        reminder.status === 'taken' && reminder.lastTakenOn !== localToday
          ? { ...reminder, status: 'upcoming' as const }
          : reminder
      ))
      : [],
    [currentUser, localToday, scheduleState]
  );
  const scheduleError = currentUser && scheduleState?.userId === currentUser.id
    ? scheduleState.error
    : '';
  const isLoadingReminders = currentUser !== null && scheduleState?.userId !== currentUser.id;

  const applyAccountTimeZone = useCallback((accountUser: User | null) => {
    const savedTimeZone = accountUser?.user_metadata.mednotify_time_zone;
    if (typeof savedTimeZone !== 'string' || !isTimeZoneId(savedTimeZone)) return;
    setSelectedTimeZone(savedTimeZone);
    setLocalToday(localDateKey(new Date(), savedTimeZone));
    try {
      localStorage.setItem('mednotify-time-zone', savedTimeZone);
    } catch (error: unknown) {
      setNotice(`Your timezone loaded from your account but could not be cached in this browser: ${getErrorMessage(error)}`);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setCurrentUser(session?.user ?? null);
      applyAccountTimeZone(session?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') setAuthView('update-password');
      if (event === 'SIGNED_OUT') {
        setAuthView('login');
        setScheduleState(null);
      }
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setNotice(`Could not restore your sign-in: ${error.message}`);
      setCurrentUser(data.session?.user ?? null);
      applyAccountTimeZone(data.session?.user ?? null);
      setIsAuthReady(true);
    }).catch((error: unknown) => {
      if (!active) return;
      setNotice(`Could not restore your sign-in: ${getErrorMessage(error)}`);
      setIsAuthReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [applyAccountTimeZone]);

  useEffect(() => {
    if (!isAuthReady || !supabase) return;
    const timer = window.setTimeout(() => setIsBooting(false), 1200);
    return () => window.clearTimeout(timer);
  }, [isAuthReady]);

  useEffect(() => {
    let idleTimer: number | undefined;
    const handleScroll = () => {
      setIsHeaderScrolling(true);
      if (idleTimer !== undefined) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => setIsHeaderScrolling(false), 900);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (idleTimer !== undefined) window.clearTimeout(idleTimer);
    };
  }, []);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockNow(now);
      const today = localDateKey(now, selectedTimeZone);
      setLocalToday((current) => current === today ? current : today);
    };
    updateClock();
    const timer = window.setInterval(() => {
      updateClock();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [selectedTimeZone]);

  useEffect(() => {
    if (!currentUser || !supabase) return;

    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase
          .from('medication_reminders')
          .select('*')
          .eq('user_id', currentUser.id)
          .order('reminder_time');
        if (error) throw error;
        if (active) {
          setScheduleState({
            userId: currentUser.id,
            reminders: data.map((row) => mapReminder(row, selectedTimeZone)),
            error: '',
          });
        }
      } catch (error: unknown) {
        if (!active) return;
        const message = getErrorMessage(error);
        setScheduleState({ userId: currentUser.id, reminders: [], error: message });
        setNotice(`Could not load your schedule: ${message}`);
      }
    })();

    return () => {
      active = false;
    };
  }, [currentUser, selectedTimeZone]);

  useEffect(() => {
    if (!notificationsEnabled) return;
    const checkReminders = () => {
      const now = new Date();
      reminders.filter((reminder) => reminder.repeatDaily && reminder.lastTakenOn !== localDateKey(now, selectedTimeZone)).forEach((reminder) => {
        const [rawHour, minute] = reminder.time.split(':').map(Number);
        const hour = reminder.period === 'PM' && rawHour !== 12 ? rawHour + 12 : reminder.period === 'AM' && rawHour === 12 ? 0 : rawHour;
        const today = localDateKey(now, selectedTimeZone);
        const reminderTime = dateAtTimeInTimeZone(today, `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, selectedTimeZone);
        const minutesUntil = Math.round((reminderTime.getTime() - now.getTime()) / 60000);
        const notificationKey = `mednotify-notified-${reminder.id}-${today}`;
        if (minutesUntil >= 0 && minutesUntil <= 10 && !localStorage.getItem(notificationKey)) {
          localStorage.setItem(notificationKey, 'true');
          const message = `${reminder.name} · ${reminder.dose} is due at ${reminder.time} ${reminder.period}.`;
          setNotice(`Reminder: ${message}`);
          speak(`Reminder. ${message}`);
          if ('Notification' in window && Notification.permission === 'granted') new Notification('Medicine reminder', { body: message, icon: '/favicon.svg' });
        }
      });
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(timer);
  }, [notificationsEnabled, reminders, selectedTimeZone]);

  const takenCount = reminders.filter((r) => r.status === 'taken').length;
  const nextReminder = reminders.find((r) => r.status !== 'taken');
  const progress = reminders.length ? Math.round((takenCount / reminders.length) * 100) : 0;
  const visibleReminders = useMemo(() => {
    if (activeTab === 'All medicines') return reminders;
    return reminders;
  }, [activeTab, reminders]);
  const filteredMedicines = useMemo(() => medicineOptions.filter((medicine) => medicine.toLowerCase().includes(medicineSearch.toLowerCase())), [medicineSearch]);
  const [hourText, minuteText] = reminderTime.split(':');
  const hour24 = Number(hourText);
  const selectedHour = hour24 % 12 || 12;
  const selectedPeriod = hour24 >= 12 ? 'PM' : 'AM';
  const nextOccurrence = nextOccurrenceForTime(reminderTime, selectedTimeZone);
  const nextReminderLabel = `${localDateKey(nextOccurrence, selectedTimeZone) === localDateKey(new Date(), selectedTimeZone) ? 'Today' : 'Tomorrow'} at ${formatTimeLabel(reminderTime)}`;

  const openAddModal = () => {
    setMedicineSearch('');
    setSelectedMedicine('');
    setMedicineInstructions('');
    setStockRemaining('');
    setStockUnit('tablets/capsules');
    setCustomStockUnit('');
    setUnitsPerDose('1');
    setLowStockThreshold('5');
    setAddError('');
    setReminderTime('09:00');
    setRepeatDaily(true);
    setIsAdding(true);
  };

  const updateStatus = async (id: string, status: Reminder['status']) => {
    if (!supabase || !currentUser) return;
    try {
      const { error } = await supabase
        .from('medication_reminders')
        .update({ last_taken_on: status === 'taken' ? localDateKey(new Date(), selectedTimeZone) : null })
        .eq('id', id)
        .eq('user_id', currentUser.id)
        .select('id')
        .single();
      if (error) throw error;
    } catch (error: unknown) {
      setNotice(`Could not update the dose: ${getErrorMessage(error)}`);
      return;
    }

    setScheduleState((current) => current?.userId === currentUser.id
      ? {
        ...current,
        reminders: current.reminders.map((reminder) => (reminder.id === id
          ? { ...reminder, status, lastTakenOn: status === 'taken' ? localDateKey(new Date(), selectedTimeZone) : null }
          : reminder)),
      }
      : current);
    setNotice(status === 'taken' ? 'Marked as taken. Nice work.' : 'Dose status updated.');
    window.setTimeout(() => setNotice(''), 2600);
  };

  const removeReminder = async (id: string) => {
    if (!supabase || !currentUser) return;
    try {
      const { error } = await supabase
        .from('medication_reminders')
        .delete()
        .eq('id', id)
        .eq('user_id', currentUser.id)
        .select('id')
        .single();
      if (error) throw error;
    } catch (error: unknown) {
      setNotice(`Could not remove the medicine: ${getErrorMessage(error)}`);
      return;
    }
    setScheduleState((current) => current?.userId === currentUser.id
      ? { ...current, reminders: current.reminders.filter((reminder) => reminder.id !== id) }
      : current);
    setNotice('Medicine removed from your schedule.');
    window.setTimeout(() => setNotice(''), 2600);
  };

  const confirmPendingRemoval = async () => {
    if (!pendingRemoval) return;
    const { id } = pendingRemoval;
    setPendingRemoval(null);
    await removeReminder(id);
  };

  const addReminder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !currentUser) {
      setNotice('Sign in before saving a medicine.');
      return;
    }
    const form = new FormData(event.currentTarget);
    const time = reminderTime;
    const remaining = stockRemaining.trim() ? Number(stockRemaining) : null;
    const units = Number(unitsPerDose);
    const threshold = Number(lowStockThreshold);
    const unit = stockUnit === 'custom' ? customStockUnit.trim() : stockUnit;
    if (remaining !== null && (!Number.isInteger(remaining) || remaining < 0)) {
      setAddError('Enter a whole number of units remaining, or leave it blank to skip stock tracking.');
      return;
    }
    if (!Number.isInteger(units) || units < 1) {
      setAddError('Units per dose must be a whole number greater than zero.');
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 0) {
      setAddError('The low-stock alert must be zero or a positive whole number.');
      return;
    }
    if (remaining !== null && !unit) {
      setAddError('Enter a name for the custom stock unit.');
      return;
    }
    setAddError('');
    setIsSavingReminder(true);
    try {
      const { data, error } = await supabase
        .from('medication_reminders')
        .insert({
          user_id: currentUser.id,
          name: String(form.get('name')).trim(),
          dose: String(form.get('dose')).trim(),
          reminder_time: `${convertClockTime(time, selectedTimeZone, DEFAULT_TIME_ZONE)}:00`,
          repeat_daily: repeatDaily,
          instructions: medicineInstructions.trim() || null,
          stock_remaining: remaining,
          stock_unit: unit || 'tablets/capsules',
          units_per_dose: units,
          low_stock_threshold: threshold,
        })
        .select('*')
        .single();
      if (error) throw error;

      const savedReminder = mapReminder(data, selectedTimeZone);
      setScheduleState((current) => ({
        userId: currentUser.id,
        reminders: current?.userId === currentUser.id
          ? [...current.reminders, savedReminder]
          : [savedReminder],
        error: '',
      }));
    } catch (error: unknown) {
      setAddError(getErrorMessage(error));
      setIsSavingReminder(false);
      return;
    }

    setIsAdding(false);
    setIsSavingReminder(false);
    setNotice(repeatDaily
      ? 'New medicine added. Its phone reminder will repeat every day.'
      : 'New medicine added. Daily repeat is off.');
    window.setTimeout(() => setNotice(''), 2600);
  };

  const login = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured. Check the browser environment settings.');
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    setAuthView('login');
  };

  const createAccount = async (name: string, email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured. Check the browser environment settings.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) throw error;
    setAuthView('login');
    return data.session ? undefined : 'Account created. Check your email to confirm it, then sign in.';
  };

  const requestPasswordReset = async (email: string) => {
    if (!supabase) throw new Error('Supabase is not configured. Check the browser environment settings.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: window.location.origin,
    });
    if (error) throw error;
  };

  const updatePassword = async (password: string) => {
    if (!supabase) throw new Error('Supabase is not configured. Check the browser environment settings.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setAuthView('login');
    setNotice('Your password has been updated.');
  };

  const signOut = async () => {
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error: unknown) {
      setNotice(`Could not sign out: ${getErrorMessage(error)}`);
      return;
    }
    setCurrentUser(null);
    setScheduleState(null);
    setAuthView('login');
  };

  const enableNotifications = async () => {
    if (!('Notification' in window)) {
      setNotice('This browser does not support mobile notifications.');
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      localStorage.setItem('mednotify-notifications', 'true');
      setNotificationsEnabled(true);
      setNotice('Notifications enabled. We will remind you before each dose.');
    } else {
      setNotice('Notification permission was not granted.');
    }
  };

  const disableNotifications = () => {
    localStorage.removeItem('mednotify-notifications');
    setNotificationsEnabled(false);
    setNotice('Notifications are paused. Your medicine schedule is unchanged.');
  };

  const updateNotificationPreference = (enabled: boolean) => {
    if (enabled) {
      void enableNotifications().catch((error: unknown) => setNotice(`Could not enable notifications: ${getErrorMessage(error)}`));
    }
    else disableNotifications();
  };

  const showHelp = () => setIsHelpModalOpen(true);
  const chooseTimeZone = (timeZone: TimeZoneId) => {
    try {
      localStorage.setItem('mednotify-time-zone', timeZone);
    } catch (error: unknown) {
      setNotice(`Could not save your timezone preference: ${getErrorMessage(error)}`);
      return;
    }
    const previousTimeZone = selectedTimeZone;
    setScheduleState((current) => current && current.userId === currentUser?.id
      ? {
        ...current,
        reminders: current.reminders.map((reminder) => {
          const clockTime = to24HourTime(Number(reminder.time.split(':')[0]), Number(reminder.time.split(':')[1]), reminder.period);
          const converted = convertClockTime(clockTime, previousTimeZone, timeZone);
          const [hour, minute] = converted.split(':').map(Number);
          return {
            ...reminder,
            time: `${String(hour % 12 || 12).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
            period: hour >= 12 ? 'PM' : 'AM',
          };
        }),
      }
      : current);
    setSelectedTimeZone(timeZone);
    setLocalToday(localDateKey(clockNow, timeZone));
    setIsTimeZoneModalOpen(false);
    void (async () => {
      if (!supabase || !currentUser) {
        setNotice(`Timezone changed to ${getTimeZoneInfo(timeZone).country} on this browser. Existing reminder instants are preserved.`);
        return;
      }
      try {
        const { error } = await supabase.auth.updateUser({
          data: { ...currentUser.user_metadata, mednotify_time_zone: timeZone },
        });
        if (error) throw error;
        setNotice(`Timezone changed to ${getTimeZoneInfo(timeZone).country}. Existing reminder instants are preserved and synced to your account.`);
      } catch (error: unknown) {
        setNotice(`Timezone changed on this browser, but could not sync to your account: ${getErrorMessage(error)}`);
      }
    })();
  };
  const metadataName = currentUser?.user_metadata.full_name;
  const displayName = typeof metadataName === 'string' && metadataName.trim()
    ? metadataName.trim()
    : currentUser?.email?.split('@')[0] || 'there';

  if (isBooting || !isAuthReady) {
    return <main className="boot-screen"><div className="boot-logo">+</div><div className="boot-wordmark">med<span>notify</span></div><div className="boot-loader" aria-label="Checking your account"><i /><i /><i /></div><p>Preparing your care space</p></main>;
  }

  if (!isSupabaseConfigured) {
    return <main className="login-page"><section className="login-panel"><div className="login-brand brand"><span className="brand-mark">+</span><span>med<span>notify</span></span></div><h1>Connect Supabase</h1><p className="subheading">Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in Mednotify/.env, then restart Vite.</p></section></main>;
  }

  if (authView === 'reset' || authView === 'update-password') {
    return (
      <ResetPassword
        isUpdatingPassword={authView === 'update-password'}
        onBack={() => setAuthView('login')}
        onRequestReset={requestPasswordReset}
        onUpdatePassword={updatePassword}
      />
    );
  }

  if (!currentUser && !hasSeenIntro) {
    return (
      <Intro onComplete={() => {
        localStorage.setItem('mednotify-intro-seen', 'true');
        setHasSeenIntro(true);
      }} />
    );
  }

  if (!currentUser) {
    return <Login onLogin={login} onCreateAccount={createAccount} onForgotPassword={() => setAuthView('reset')} />;
  }
    return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">+</span>
          <span>med<span>notify</span></span>
        </div>
        <nav>
          <p className="nav-label">Workspace</p>
          <button className={`nav-item ${activeSection === 'overview' ? 'active' : ''}`} onClick={() => setActiveSection('overview')}>
            <span>⌂</span> Today
          </button>
          <button className={`nav-item ${activeSection === 'medicines' ? 'active' : ''}`} onClick={() => setActiveSection('medicines')}>
            <span>✚</span> Medicines
          </button>
          <button className={`nav-item ${activeSection === 'history' ? 'active' : ''}`} onClick={() => setActiveSection('history')}>
            <span>◷</span> History
          </button>
          <button className={`nav-item ${activeSection === 'nurse' ? 'active' : ''}`} onClick={() => setActiveSection('nurse')}>
            <span>☺</span> Nurse
          </button>
          <button className={`nav-item ${activeSection === 'emergency' ? 'active' : ''}`} onClick={() => setActiveSection('emergency')}>
            <span>☎</span> SOS
          </button>
          <button className={`nav-item ${activeSection === 'settings' || activeSection === 'help' ? 'active' : ''}`} onClick={() => setActiveSection('settings')}>
            <span>⚙</span> Settings
          </button>
        </nav>
        <div className="sidebar-footer">
          <div className="avatar">AM</div>
          <div>
            <strong>{displayName}</strong>
            <small>Personal plan</small>
          </div>
          <button className="more" aria-label="Sign out" onClick={() => { void signOut(); }}>•••</button>
        </div>
      </aside>

      <main className="main-content">
        <header className={`topbar${isHeaderScrolling ? ' is-scrolling' : ''}`}>
          <div className="mobile-brand brand">
            <span className="brand-mark">+</span>
            <span>med<span>notify</span></span>
          </div>
          <div className="top-actions">
            <button
              className="icon-button"
              aria-label="Toggle notifications"
              onClick={() => {
                void enableNotifications().catch((error: unknown) => setNotice(`Could not enable notifications: ${getErrorMessage(error)}`));
              }}
            >
              <BellIcon enabled={notificationsEnabled} />
              {notificationsEnabled && <i />}
            </button>
            <button className="help-button" onClick={showHelp} aria-label="Help">?</button>
          </div>
        </header>
        <section className="content-wrap">
          {activeSection === 'nurse' && <NurseAssistant name={displayName.split(' ')[0]} reminders={reminders} />}
          {activeSection === 'emergency' && <EmergencyCard key={currentUser.id} userId={currentUser.id} medicines={reminders.map((r) => `${r.name} (${r.dose})`)} />}
          {activeSection === 'settings' && <div className="settings-view">
            <p className="eyebrow">Preferences</p>
            <h1>Settings</h1>
            <p className="subheading">Personalize your reminders and account.</p>
            <div className="profile-card">
              <span className="profile-avatar">{displayName.slice(0, 1).toUpperCase()}</span>
              <div><strong>{displayName}</strong><small>{currentUser.email}</small></div>
              <span className="profile-badge">ACCOUNT</span>
            </div>
            <div className="settings-card settings-toggle-card">
              <div>
                <h2>Medicine reminders</h2>
                <p>{notificationsEnabled ? 'Enabled. Keep this tab open to receive reminders up to 10 minutes before a dose.' : 'Pause or resume browser alerts without changing your medicine schedule.'}</p>
                <small className="permission-note">
                  {!('Notification' in window) ? 'This browser does not support notifications.' : `Browser permission: ${Notification.permission}.`}
                </small>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notificationsEnabled}
                aria-label="Medicine reminders"
                className={`preference-switch${notificationsEnabled ? ' enabled' : ''}`}
                onClick={() => updateNotificationPreference(!notificationsEnabled)}
              >
                <span />
              </button>
            </div>
            <div className="settings-card settings-toggle-card">
              <div>
                <h2>Timezone</h2>
                <p>{getTimeZoneInfo(selectedTimeZone).country} · {getTimeZoneInfo(selectedTimeZone).label}</p>
                <small className="permission-note">Existing reminder moments stay the same when you change timezones.</small>
              </div>
              <button className="secondary-button" onClick={() => setIsTimeZoneModalOpen(true)}>Change</button>
            </div>
            <div className="settings-card settings-stacked-card">
              <div className="settings-symbol">i</div>
              <div>
                <h2>Care and safety</h2>
                <p>MedNotify helps you keep track of your routine. It does not replace medical advice or your prescribed instructions.</p>
                <button className="settings-link" onClick={showHelp}>How reminders work <span>›</span></button>
                <button className="settings-link" onClick={() => setActiveSection('help')}>Open Help &amp; Safety <span>›</span></button>
              </div>
            </div>
            <div className="settings-card settings-toggle-card">
              <div><h2>App information</h2><p>MedNotify · Browser preview</p></div>
              <span className="settings-symbol">+</span>
            </div>
            <div className="settings-card settings-toggle-card">
              <div><h2>Account</h2><p>Your medicine plan is linked to {currentUser.email}.</p></div>
              <button className="secondary-button" onClick={() => { void signOut(); }}>Sign out</button>
            </div>
          </div>}
          {activeSection === 'medicines' && <div className="medicines-view">
            <p className="eyebrow">Your care plan</p>
            <div className="library-heading">
              <div><h1>My medicines</h1><p className="subheading">Review doses, instructions, and supply in one place.</p></div>
              <button className="primary-button" onClick={openAddModal}><b>+</b> Add medicine</button>
            </div>
            <div className="library-summary"><strong>{reminders.length}</strong><span>{reminders.length === 1 ? 'medicine in your plan' : 'medicines in your plan'}</span></div>
            {reminders.length > 0 && <input className="library-search" type="search" value={libraryQuery} onChange={(event) => setLibraryQuery(event.target.value)} placeholder="Search medicines or instructions" aria-label="Search your medicines" />}
            {isLoadingReminders ? <div className="empty-state"><div className="empty-icon">◷</div><h3>Loading your plan</h3><p>Syncing your medicines from Supabase.</p></div>
              : scheduleError ? <div className="empty-state"><div className="empty-icon">!</div><h3>Could not load your plan</h3><p>{scheduleError}</p></div>
                : reminders.filter((reminder) => `${reminder.name} ${reminder.dose} ${reminder.instructions ?? ''}`.toLowerCase().includes(libraryQuery.trim().toLowerCase())).length
                  ? <div className="library-grid">{reminders.filter((reminder) => `${reminder.name} ${reminder.dose} ${reminder.instructions ?? ''}`.toLowerCase().includes(libraryQuery.trim().toLowerCase())).map((reminder) => (
                    <article className="library-card" key={reminder.id}>
                      <div className="library-card-heading">
                        <div className={`medicine-icon ${reminder.color}`}>✚</div>
                        <div><h2>{reminder.name}</h2><p>{reminder.dose}</p></div>
                        <span className={`library-badge${reminder.repeatDaily ? '' : ' paused'}`}>{reminder.repeatDaily ? 'DAILY' : 'REPEAT OFF'}</span>
                      </div>
                      <dl>
                        <div><dt>Reminder</dt><dd>{reminder.time} {reminder.period}</dd></div>
                        {reminder.instructions && <div><dt>Instructions</dt><dd>{reminder.instructions}</dd></div>}
                        {reminder.stockRemaining !== null && <div><dt>Supply</dt><dd className={reminder.stockRemaining <= reminder.lowStockThreshold ? 'low-stock-note' : ''}>{reminder.stockRemaining} {reminder.stockUnit} remaining</dd></div>}
                      </dl>
                      <button className="library-remove" onClick={() => setPendingRemoval(reminder)}>Remove medicine</button>
                    </article>
                  ))}</div>
                  : <div className="empty-state"><div className="empty-icon">{libraryQuery ? '⌕' : '+'}</div><h3>{libraryQuery ? 'No matching medicines' : 'Your medicine plan is empty'}</h3><p>{libraryQuery ? 'Try another name or instruction.' : 'Add a medicine to build your personal care plan.'}</p>{!libraryQuery && <button className="primary-button" onClick={openAddModal}><b>+</b> Add your first medicine</button>}</div>}
            <p className="safety-note">Keep this list up to date with the instructions from your healthcare provider.</p>
          </div>}
          {activeSection === 'history' && <div className="history-view"><p className="eyebrow">Your routine</p><h1>Medicine history</h1><p className="subheading">A quick look at your current dose records.</p><div className="history-card">{reminders.filter((reminder) => reminder.status === 'taken').length > 0 ? reminders.filter((reminder) => reminder.status === 'taken').map((reminder) => <div className="history-item" key={reminder.id}><span className="success-icon">✓</span><div><strong>{reminder.name}</strong><small>{reminder.dose} · Taken today at {reminder.time} {reminder.period}</small></div></div>) : <div className="empty-state"><div className="empty-icon">◷</div><h3>No doses recorded yet</h3><p>Mark a scheduled medicine as taken and it will appear here.</p></div>}</div></div>}
          {activeSection === 'help' && <div className="help-view">
            <button className="page-back-button" onClick={() => setActiveSection('settings')}>‹ Back to settings</button>
            <p className="eyebrow">HELP &amp; SAFETY</p>
            <h1>Using MedNotify</h1>
            <p className="subheading">A quick guide to reminders, timezones, and keeping your routine safe.</p>
            <article className="help-section-card">
              <h2>Reminder timing</h2>
              <p>Reminder times are stored in Philippines time (UTC+8). Choosing another timezone converts the displayed time while preserving the original moment.</p>
              <p>For example, 9:00 AM in Manila is 5:00 AM in Dubai (UTC+4). Daily alerts follow that converted time in your selected timezone.</p>
              <button className="settings-link" onClick={() => setIsTimeZoneModalOpen(true)}>Change timezone <span>›</span></button>
            </article>
            <article className="help-section-card">
              <h2>Notifications</h2>
              <p>Browser reminders need this tab to stay open and browser notifications to be allowed. Phone reminders can arrive while the native app is closed, subject to your device’s notification permissions and power settings.</p>
              <button className="settings-link" onClick={showHelp}>Read the reminder guide <span>›</span></button>
            </article>
            <article className="help-section-card">
              <h2>Health and privacy</h2>
              <p>MedNotify is a personal tracking tool, not a medical device or substitute for professional advice. Follow your healthcare provider’s instructions.</p>
              <p>Your medicines are stored in your account. Do not enter information you do not want stored there.</p>
            </article>
          </div>}
          {activeSection === 'overview' && <>
            <div className="page-heading">
              <div>
                <p className="eyebrow">{formatDateInTimeZone(clockNow, selectedTimeZone)}</p>
                <h1>{greetingForTimeZone(clockNow, selectedTimeZone)}, {displayName.split(' ')[0]}</h1>
                <p className="subheading">Stay on track, one dose at a time.</p>
              </div>
              <button className="primary-button" onClick={openAddModal}>
                <b>+</b> Add medicine
              </button>
            </div>

            <div className="summary-grid">
              <div className="progress-card">
                <div>
                  <p className="eyebrow">Today's progress</p>
                  <h2>
                    {takenCount} <span>of {reminders.length} doses taken</span>
                  </h2>
                </div>
                <div
                  className="progress-ring"
                  style={{ '--progress': `${progress * 3.6}deg` } as React.CSSProperties}
                >
                  <strong>{progress}%</strong>
                  <small>complete</small>
                </div>
              </div>
              <div className="next-card">
                <div className="next-icon">◷</div>
                <div>
                  <p className="eyebrow">Up next</p>
                  <h2>{nextReminder ? nextReminder.name : 'All caught up'}</h2>
                  <p>
                    {nextReminder
                      ? `${nextReminder.time} ${nextReminder.period} · ${nextReminder.dose}`
                      : 'You have taken every dose today.'}
                  </p>
                </div>
                <span className="next-arrow">›</span>
              </div>
            </div>

            <div className="section-heading">
              <div>
                <h2>Your medicines</h2>
                <p>Keep your daily routine close at hand.</p>
              </div>
              <div className="tabs">
                {['Today', 'All medicines'].map((tab) => (
                  <button
                    key={tab}
                    className={activeTab === tab ? 'selected' : ''}
                    onClick={() => setActiveTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="medicine-list">
              {isLoadingReminders ? <div className="empty-state"><div className="empty-icon">◷</div><h3>Loading your schedule</h3><p>Syncing your medicines from Supabase.</p></div> : scheduleError ? <div className="empty-state"><div className="empty-icon">!</div><h3>Could not load your schedule</h3><p>{scheduleError}</p></div> : visibleReminders.length === 0 ? <div className="empty-state"><div className="empty-icon">+</div><h3>Your schedule is ready to begin</h3><p>Add your first medicine and choose when you want to be reminded.</p><button className="primary-button" onClick={openAddModal}><b>+</b> Add your first medicine</button></div> : visibleReminders.map((reminder) => (
                <article className={`medicine-row ${reminder.status}`} key={reminder.id}>
                  <div className={`medicine-icon ${reminder.color}`}>✚</div>
                  <div className="medicine-info">
                    <h3>{reminder.name}</h3>
                    <p>{reminder.dose}</p>
                    {reminder.instructions && <p className="medicine-extra">{reminder.instructions}</p>}
                    {reminder.stockRemaining !== null && (
                      <p className={`medicine-extra${reminder.stockRemaining <= reminder.lowStockThreshold ? ' low-stock-note' : ''}`}>
                        {reminder.stockRemaining} {reminder.stockUnit} left
                      </p>
                    )}
                  </div>
                  <div className="medicine-time">
                    <strong>{reminder.time}</strong>
                    <span>{reminder.period}</span>
                    <span className="repeat-note">{reminder.repeatDaily ? 'Repeats daily' : 'Daily repeat off'}</span>
                  </div>
                  <div className={`status-pill ${reminder.status}`}>
                    {reminder.status === 'taken' ? 'Taken' : reminder.status === 'due' ? 'Due now' : 'Upcoming'}
                  </div>
                  {reminder.status !== 'taken' ? (
                    <div className="row-actions">
                      <button className="snooze" onClick={() => updateStatus(reminder.id, 'upcoming')}>
                        Snooze
                      </button>
                      <button className="take-button" onClick={() => updateStatus(reminder.id, 'taken')}>
                        Mark taken
                      </button>
                    </div>
                  ) : (
                    <button className="undo-button" onClick={() => updateStatus(reminder.id, 'upcoming')}>
                      Undo
                    </button>
                  )}
                  <button className="delete-button" aria-label={`Remove ${reminder.name}`} onClick={() => setPendingRemoval(reminder)}>×</button>
                </article>
              ))}
            </div>

            <p className="safety-note">
              <span>i</span> Reminders are for personal tracking only. Always follow the instructions from your
              healthcare provider.
            </p>
          </>}
        </section>
      </main>

      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}

      {isHelpModalOpen && <div className="modal-backdrop help-backdrop" onClick={() => setIsHelpModalOpen(false)}>
        <section className="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="reminder-help-title" onClick={(event) => event.stopPropagation()}>
          <div className="modal-heading">
            <div><p className="eyebrow">REMINDER GUIDE</p><h2 id="reminder-help-title">How reminders work</h2></div>
            <button type="button" className="close-button" onClick={() => setIsHelpModalOpen(false)} aria-label="Close help">×</button>
          </div>
          <div className="help-modal-content">
            <p>Choose whether each medicine repeats daily when you add it. You can mark a dose taken or snooze it from Today.</p>
            <div className="help-callout"><strong>Timezone: {getTimeZoneInfo(selectedTimeZone).country}</strong><span>Choose from IANA time zones worldwide. Reminder times are converted to preserve the same moment; regions with daylight saving may have different offsets by date.</span></div>
            <p>Browser reminders work while this tab is open. Native phone reminders can arrive while MedNotify is closed when notification permission is enabled.</p>
            <p>Reminders are for personal tracking only. Always follow your healthcare provider’s instructions.</p>
          </div>
          <div className="help-modal-actions"><button className="primary-button" onClick={() => setIsHelpModalOpen(false)}>Got it</button></div>
        </section>
      </div>}
      {isTimeZoneModalOpen && <div className="modal-backdrop help-backdrop" onClick={() => setIsTimeZoneModalOpen(false)}>
        <section className="modal timezone-modal" role="dialog" aria-modal="true" aria-labelledby="timezone-title" onClick={(event) => event.stopPropagation()}>
          <div className="modal-heading">
            <div><p className="eyebrow">TIME PREFERENCE</p><h2 id="timezone-title">Choose your timezone</h2></div>
            <button type="button" className="close-button" onClick={() => setIsTimeZoneModalOpen(false)} aria-label="Close timezone selector">×</button>
          </div>
          <div className="timezone-options">
            {supportedTimeZones.map((zone) => <button key={zone.id} className={`timezone-option${selectedTimeZone === zone.id ? ' selected' : ''}`} onClick={() => chooseTimeZone(zone.id)}>
              <span><strong>{zone.country}</strong><small>{zone.label}</small></span><i>{selectedTimeZone === zone.id ? '✓' : ''}</i>
            </button>)}
          </div>
          <p className="timezone-note">Reminder times are converted to preserve the same moment, including date-specific daylight saving changes.</p>
        </section>
      </div>}
      {pendingRemoval && <div className="modal-backdrop help-backdrop" onClick={() => setPendingRemoval(null)}>
        <section className="modal timezone-modal" role="alertdialog" aria-modal="true" aria-labelledby="remove-title" onClick={(event) => event.stopPropagation()}>
          <div className="modal-heading">
            <div><p className="eyebrow">MEDICINE PLAN</p><h2 id="remove-title">Remove this medicine?</h2></div>
            <button type="button" className="close-button" onClick={() => setPendingRemoval(null)} aria-label="Close confirmation">×</button>
          </div>
          <div className="help-modal-content"><p>{pendingRemoval.name} and its schedule will be removed from your plan.</p></div>
          <div className="help-modal-actions">
            <button className="secondary-button" onClick={() => setPendingRemoval(null)}>Keep medicine</button>
            <button className="danger-button" onClick={() => void confirmPendingRemoval()}>Remove</button>
          </div>
        </section>
      </div>}

      {isAdding && (
        <div className="modal-backdrop" onClick={() => setIsAdding(false)}>
          <form className="modal" onSubmit={addReminder} onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">New reminder</p>
                <h2>Add a medicine</h2>
              </div>
              <button type="button" className="close-button" onClick={() => setIsAdding(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="modal-body">
              <label>Search medicine
                <div className="medicine-picker">
                  <input type="search" value={medicineSearch} onChange={(event) => setMedicineSearch(event.target.value)} placeholder="Search medicines..." aria-label="Search medicines" />
                  {medicineSearch.trim() && (
                    <div className="medicine-options" role="listbox" aria-label="Medicine choices">
                      {filteredMedicines.length > 0 ? filteredMedicines.slice(0, 15).map((medicine) => <button type="button" key={medicine} className={selectedMedicine === medicine ? 'chosen' : ''} onClick={() => { setSelectedMedicine(medicine); setMedicineSearch(medicine); }}>{medicine}<span>+</span></button>) : <p>No matching medicine. You can enter a custom name below.</p>}
                    </div>
                  )}
                </div>
              </label>
              <label>Medicine name
                <input name="name" value={selectedMedicine} onChange={(event) => setSelectedMedicine(event.target.value)} placeholder="Select above or enter custom name" required />
              </label>
              <label>
                Dosage
                <input name="dose" placeholder="e.g. 1 tablet" required />
              </label>
              <label>
                Instructions or notes (optional)
                <textarea
                  value={medicineInstructions}
                  onChange={(event) => setMedicineInstructions(event.target.value)}
                  placeholder="For example: take with food"
                  maxLength={400}
                  rows={3}
                />
              </label>
              <label>
                Units remaining (optional)
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={stockRemaining}
                  onChange={(event) => setStockRemaining(event.target.value)}
                  placeholder="Leave blank to skip stock tracking"
                />
              </label>
              <fieldset className="stock-unit-field">
                <legend>Stock unit</legend>
                <div className="stock-unit-options">
                  {[
                    ['tablets/capsules', 'tablets/capsules'],
                    ['doses', 'doses'],
                    ['custom', 'Other'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={stockUnit === value ? 'selected' : ''}
                      aria-pressed={stockUnit === value}
                      onClick={() => setStockUnit(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
              {stockUnit === 'custom' && (
                <label>
                  Custom stock unit
                  <input
                    value={customStockUnit}
                    onChange={(event) => setCustomStockUnit(event.target.value)}
                    placeholder="e.g. mL or puffs"
                  />
                </label>
              )}
              <div className="stock-number-row">
                <label>
                  Units per dose
                  <input
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={unitsPerDose}
                    onChange={(event) => setUnitsPerDose(event.target.value)}
                  />
                </label>
                <label>
                  Low-stock alert at
                  <input
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={lowStockThreshold}
                    onChange={(event) => setLowStockThreshold(event.target.value)}
                  />
                </label>
              </div>
              <div className="repeat-setting">
                <div>
                  <label htmlFor="daily-intake">Is this a daily intake?</label>
                  <p id="daily-intake-help">
                    {repeatDaily
                      ? 'Yes — the phone reminder repeats every day at this time.'
                      : 'No — this medicine will not have a recurring phone reminder.'}
                  </p>
                </div>
                <input
                  id="daily-intake"
                  name="repeatDaily"
                  type="checkbox"
                  role="switch"
                  aria-describedby="daily-intake-help"
                  checked={repeatDaily}
                  onChange={(event) => setRepeatDaily(event.target.checked)}
                />
              </div>
              <div className="time-field">
                <span className="time-field-label">Reminder time · {getTimeZoneInfo(selectedTimeZone).country}</span>
                <div className="time-picker-control" role="group" aria-label="Choose reminder time">
                  <select
                    aria-label="Hour"
                    value={String(selectedHour).padStart(2, '0')}
                    onChange={(event) => setReminderTime(to24HourTime(Number(event.target.value), Number(minuteText), selectedPeriod))}
                  >
                    {Array.from({ length: 12 }, (_, index) => {
                      const hour = String(index + 1).padStart(2, '0');
                      return <option key={hour} value={hour}>{hour}</option>;
                    })}
                  </select>
                  <span aria-hidden="true">:</span>
                  <select
                    aria-label="Minute"
                    value={minuteText}
                    onChange={(event) => setReminderTime(to24HourTime(selectedHour, Number(event.target.value), selectedPeriod))}
                  >
                    {Array.from({ length: 60 }, (_, minute) => {
                      const value = String(minute).padStart(2, '0');
                      return <option key={value} value={value}>{value}</option>;
                    })}
                  </select>
                  <select
                    aria-label="AM or PM"
                    value={selectedPeriod}
                    onChange={(event) => setReminderTime(to24HourTime(selectedHour, Number(minuteText), event.target.value))}
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
                <p className="time-preview" aria-live="polite">
                  {repeatDaily
                    ? `Next reminder: ${nextReminderLabel} (${getTimeZoneInfo(selectedTimeZone).country} time). Repeats every day.`
                    : 'Daily repetition is off; no recurring phone notification will be scheduled.'}
                </p>
              </div>
            </div>
            {addError && <p className="modal-error" role="alert">{addError}</p>}
            <div className="modal-actions">
              <button className="secondary-button" type="button" onClick={() => setIsAdding(false)}>Cancel</button>
              <button className="primary-button" type="submit" disabled={isSavingReminder}>
                {isSavingReminder ? 'Saving…' : 'Save reminder'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;