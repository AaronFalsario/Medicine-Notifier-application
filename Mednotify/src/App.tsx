import { useEffect, useMemo, useState, type FormEvent } from 'react';
import './App.css';
import Login from './log';
import ResetPassword from './pass';

type Reminder = {
  id: number;
  name: string;
  dose: string;
  time: string;
  period: string;
  color: string;
  status: 'upcoming' | 'due' | 'taken';
};

type LocalUser = { name: string; email: string; password: string };

const DATA_VERSION = '4';
if (localStorage.getItem('mednotify-data-version') !== DATA_VERSION) {
  localStorage.removeItem('mednotify-users');
  localStorage.removeItem('mednotify-session');
  localStorage.removeItem('mednotify-reminders');
  localStorage.setItem('mednotify-data-version', DATA_VERSION);
}

const getUsers = (): LocalUser[] => {
  const saved = localStorage.getItem('mednotify-users');
  if (!saved) return [];
  try {
    return JSON.parse(saved) as LocalUser[];
  } catch {
    localStorage.removeItem('mednotify-users');
    return [];
  }
};

const formatDate = () =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

const medicineOptions = [
  'Paracetamol (Biogesic)', 'Ibuprofen (Advil)', 'Mefenamic Acid', 'Naproxen (Flanax)', 'Aspirin',
  'Alaxan FR', 'Celecoxib', 'Diclofenac', 'Etoricoxib (Arcoxia)', 'Tramadol', 'Bioflu', 'Neozep',
  'Decolgen', 'Cetirizine (Allertec)', 'Loratadine (Claritin)', 'Diphenhydramine', 'Carbocisteine (Solmux)',
  'Dextromethorphan', 'Ambroxol', 'Phenylephrine', 'Chlorphenamine maleate', 'Montelukast', 'Levocetirizine',
  'Betamethasone', 'Amlodipine', 'Losartan', 'Atenolol', 'Metoprolol', 'Captopril', 'Enalapril', 'Valsartan',
  'Telmisartan', 'Isosorbide Dinitrate', 'Isosorbide Mononitrate', 'Clonidine', 'Diltiazem', 'Carvedilol',
  'Clopidogrel', 'Methyldopa', 'Tamsulosin', 'Atorvastatin', 'Rosuvastatin', 'Simvastatin', 'Fenofibrate',
  'Metformin', 'Gliclazide', 'Insulin Glargine', 'Insulin 70/30', 'Dapagliflozin', 'Canagliflozin',
  'Empagliflozin', 'Saxagliptin', 'Linagliptin', 'Vildagliptin', 'Alogliptin', 'Gabapentin', 'Orlistat',
  'Brompheniramine', 'Loperamide', 'Bisacodyl', 'Magnesium Hydroxide (Kremil-S)', 'Gaviscon', 'Omeprazole',
  'Pantoprazole', 'Ranitidine', 'Domperidone', 'Metoclopramide', 'Hyoscine butylbromide (Buscopan)',
  'Dicycloverine', 'Simethicone', 'Ketoconazole', 'Mupirocin', 'Hydrocortisone', 'Clotrimazole',
  'Povidone-iodine', 'Hydrogen peroxide', 'Calamine lotion', 'Retinol', 'Salicylic acid', 'Benzoyl peroxide',
  'Silver sulfadiazine', 'Terbinafine', 'Multivitamins (Enervon C)', 'Multivitamins + Minerals (Centrum)',
  'Vitamin C (Ceelin)', 'Vitamin E (Myra E)', 'Cherifer', 'Ferrous sulfate + Folic acid', 'Zinc supplements',
  'Vitamin D3', 'Vitamin B-complex', 'Magnesium supplements', 'Omega-3', 'Calcium + Vitamin D', 'Glucosamine',
  'Melatonin', 'Coenzyme Q10', 'Lagundi', 'Sambong', 'Tawa-tawa',
];

function App() {
  const [isBooting, setIsBooting] = useState(true);
  const [isDashboardLoading, setIsDashboardLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<LocalUser | null>(() => {
    const session = localStorage.getItem('mednotify-session');
    if (!session) return null;
    return getUsers().find((user) => user.email === session) ?? null;
  });
  const [authView, setAuthView] = useState<'login' | 'reset'>('login');
  const [reminders, setReminders] = useState<Reminder[]>(() => {
    const saved = localStorage.getItem('mednotify-reminders');
    return saved ? JSON.parse(saved) : [];
  });
  const [isAdding, setIsAdding] = useState(false);
  const [medicineSearch, setMedicineSearch] = useState('');
  const [selectedMedicine, setSelectedMedicine] = useState('');
  const [activeTab, setActiveTab] = useState('Today');
  const [activeSection, setActiveSection] = useState<'overview' | 'history' | 'settings'>('overview');
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => localStorage.getItem('mednotify-notifications') === 'true');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setIsBooting(false), 650);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isDashboardLoading) return;
    const timer = window.setTimeout(() => setIsDashboardLoading(false), 550);
    return () => window.clearTimeout(timer);
  }, [isDashboardLoading]);

  useEffect(() => {
    localStorage.setItem('mednotify-reminders', JSON.stringify(reminders));
  }, [reminders]);

  useEffect(() => {
    if (!notificationsEnabled) return;
    const checkReminders = () => {
      const now = new Date();
      reminders.filter((reminder) => reminder.status !== 'taken').forEach((reminder) => {
        const [rawHour, minute] = reminder.time.split(':').map(Number);
        const hour = reminder.period === 'PM' && rawHour !== 12 ? rawHour + 12 : reminder.period === 'AM' && rawHour === 12 ? 0 : rawHour;
        const reminderTime = new Date();
        reminderTime.setHours(hour, minute, 0, 0);
        const minutesUntil = Math.round((reminderTime.getTime() - now.getTime()) / 60000);
        const notificationKey = `mednotify-notified-${reminder.id}-${now.toISOString().slice(0, 10)}`;
        if (minutesUntil >= 0 && minutesUntil <= 10 && !localStorage.getItem(notificationKey)) {
          localStorage.setItem(notificationKey, 'true');
          const message = `${reminder.name} · ${reminder.dose} is due at ${reminder.time} ${reminder.period}.`;
          setNotice(`Reminder: ${message}`);
          if ('Notification' in window && Notification.permission === 'granted') new Notification('Medicine reminder', { body: message, icon: '/favicon.svg' });
        }
      });
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(timer);
  }, [notificationsEnabled, reminders]);

  const takenCount = reminders.filter((r) => r.status === 'taken').length;
  const nextReminder = reminders.find((r) => r.status !== 'taken');
  const progress = reminders.length ? Math.round((takenCount / reminders.length) * 100) : 0;
  const visibleReminders = useMemo(() => {
    if (activeTab === 'All medicines') return reminders;
    return reminders;
  }, [activeTab, reminders]);
  const filteredMedicines = useMemo(() => medicineOptions.filter((medicine) => medicine.toLowerCase().includes(medicineSearch.toLowerCase())), [medicineSearch]);

  const openAddModal = () => {
    setMedicineSearch('');
    setSelectedMedicine('');
    setIsAdding(true);
  };

  const updateStatus = (id: number, status: Reminder['status']) => {
    setReminders((current) =>
      current.map((reminder) => (reminder.id === id ? { ...reminder, status } : reminder))
    );
    setNotice(status === 'taken' ? 'Marked as taken. Nice work.' : 'Reminder snoozed for later.');
    window.setTimeout(() => setNotice(''), 2600);
  };

  const removeReminder = (id: number) => {
    setReminders((current) => current.filter((reminder) => reminder.id !== id));
    setNotice('Medicine removed from your schedule.');
    window.setTimeout(() => setNotice(''), 2600);
  };

  const addReminder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const time = String(form.get('time'));
    const [hour] = time.split(':').map(Number);
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    setReminders((current) => [
      ...current,
      {
        id: Date.now(),
        name: String(form.get('name')),
        dose: String(form.get('dose')),
        time: `${String(displayHour).padStart(2, '0')}:${time.split(':')[1]}`,
        period,
        color: 'sky',
        status: 'upcoming',
      },
    ]);
    setIsAdding(false);
    setNotice('New medicine added to your schedule.');
    window.setTimeout(() => setNotice(''), 2600);
  };

  const login = (email: string, password: string) => {
    const user = getUsers().find((item) => item.email === email.trim().toLowerCase() && item.password === password);
    if (!user) return 'That email and password do not match our local account data.';
    localStorage.setItem('mednotify-session', user.email);
    setCurrentUser(user);
    setIsDashboardLoading(true);
    return null;
  };

  const createAccount = (name: string, email: string, password: string) => {
    const users = getUsers();
    const normalizedEmail = email.trim().toLowerCase();
    if (users.some((user) => user.email === normalizedEmail)) return 'An account with that email already exists.';
    const user = { name: name.trim(), email: normalizedEmail, password };
    localStorage.setItem('mednotify-users', JSON.stringify([...users, user]));
    localStorage.setItem('mednotify-session', user.email);
    setCurrentUser(user);
    setIsDashboardLoading(true);
    return null;
  };

  const resetPassword = (email: string, password: string) => {
    const users = getUsers();
    const normalizedEmail = email.trim().toLowerCase();
    if (!users.some((user) => user.email === normalizedEmail)) return 'No local account was found with that email.';
    const updatedUsers = users.map((user) => user.email === normalizedEmail ? { ...user, password } : user);
    localStorage.setItem('mednotify-users', JSON.stringify(updatedUsers));
    return null;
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

  const showHelp = () => setNotice('Add a medicine, enable notifications in Settings, then keep this app open for reminders.');

  if (isBooting) {
    return <main className="boot-screen"><div className="boot-logo">+</div><div className="boot-wordmark">med<span>notify</span></div><div className="boot-loader" aria-label="Loading local data"><i /><i /><i /></div><p>Preparing your care space</p></main>;
  }

  if (currentUser && isDashboardLoading) {
    return <main className="dashboard-skeleton"><div className="skeleton-sidebar" /><section className="skeleton-content"><div className="skeleton-line title" /><div className="skeleton-line subtitle" /><div className="skeleton-cards"><div /><div /></div><div className="skeleton-line section" /><div className="skeleton-rows"><i /><i /><i /></div></section></main>;
  }

  if (!currentUser) {
    return authView === 'reset' ? <ResetPassword onBack={() => setAuthView('login')} onResetPassword={resetPassword} /> : <Login onLogin={login} onCreateAccount={createAccount} onForgotPassword={() => setAuthView('reset')} />;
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
            <span>▦</span> Overview
          </button>
          <button className={`nav-item ${activeSection === 'history' ? 'active' : ''}`} onClick={() => setActiveSection('history')}>
            <span>◷</span> History
          </button>
          <button className={`nav-item ${activeSection === 'settings' ? 'active' : ''}`} onClick={() => setActiveSection('settings')}>
            <span>⚙</span> Settings
          </button>
        </nav>
        <div className="sidebar-footer">
          <div className="avatar">AM</div>
          <div>
            <strong>{currentUser.name}</strong>
            <small>Personal plan</small>
          </div>
          <button className="more" aria-label="Sign out" onClick={() => { localStorage.removeItem('mednotify-session'); setCurrentUser(null); }}>•••</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="mobile-brand brand">
            <span className="brand-mark">+</span>
            <span>med<span>notify</span></span>
          </div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Enable notifications" onClick={enableNotifications}>
              ♧<i />
            </button>
            <button className="help-button" onClick={showHelp} aria-label="Help">?</button>
          </div>
        </header>
        <section className="content-wrap">
          {activeSection === 'settings' && <div className="settings-view"><p className="eyebrow">Preferences</p><h1>Settings</h1><p className="subheading">Control how mednotify keeps you on track.</p><div className="settings-card"><div><h2>Mobile notifications</h2><p>{notificationsEnabled ? 'Enabled. You will be notified up to 10 minutes before a dose.' : 'Enable browser notifications to receive dose reminders.'}</p></div><button className="primary-button" onClick={enableNotifications}>{notificationsEnabled ? 'Notifications enabled' : 'Enable notifications'}</button></div><div className="settings-card"><div><h2>Local account</h2><p>{currentUser.email}</p></div><button className="secondary-button" onClick={() => { localStorage.removeItem('mednotify-session'); setCurrentUser(null); }}>Sign out</button></div></div>}
          {activeSection === 'history' && <div className="history-view"><p className="eyebrow">Your routine</p><h1>Medicine history</h1><p className="subheading">A quick look at your current dose records.</p><div className="history-card">{reminders.filter((reminder) => reminder.status === 'taken').length > 0 ? reminders.filter((reminder) => reminder.status === 'taken').map((reminder) => <div className="history-item" key={reminder.id}><span className="success-icon">✓</span><div><strong>{reminder.name}</strong><small>{reminder.dose} · Taken today at {reminder.time} {reminder.period}</small></div></div>) : <div className="empty-state"><div className="empty-icon">◷</div><h3>No doses recorded yet</h3><p>Mark a scheduled medicine as taken and it will appear here.</p></div>}</div></div>}
          {activeSection === 'overview' && <>
          <div className="page-heading">
            <div>
              <p className="eyebrow">{formatDate()}</p>
              <h1>Good morning, {currentUser.name.split(' ')[0]}</h1>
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
            {visibleReminders.length === 0 ? <div className="empty-state"><div className="empty-icon">+</div><h3>Your schedule is ready to begin</h3><p>Add your first medicine and choose when you want to be reminded.</p><button className="primary-button" onClick={openAddModal}><b>+</b> Add your first medicine</button></div> : visibleReminders.map((reminder) => (
              <article className={`medicine-row ${reminder.status}`} key={reminder.id}>
                <div className={`medicine-icon ${reminder.color}`}>✚</div>
                <div className="medicine-info">
                  <h3>{reminder.name}</h3>
                  <p>{reminder.dose}</p>
                </div>
                <div className="medicine-time">
                  <strong>{reminder.time}</strong>
                  <span>{reminder.period}</span>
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
                <button className="delete-button" aria-label={`Remove ${reminder.name}`} onClick={() => removeReminder(reminder.id)}>×</button>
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
            <label>Search medicine
              <div className="medicine-picker">
                <input type="search" value={medicineSearch} onChange={(event) => setMedicineSearch(event.target.value)} placeholder="Search 100 medicines..." aria-label="Search medicines" />
                <div className="medicine-options" role="listbox" aria-label="Medicine choices">
                  {filteredMedicines.length > 0 ? filteredMedicines.map((medicine) => <button type="button" key={medicine} className={selectedMedicine === medicine ? 'chosen' : ''} onClick={() => { setSelectedMedicine(medicine); setMedicineSearch(medicine); }}>{medicine}<span>+</span></button>) : <p>No matching medicine. You can enter a custom name below.</p>}
                </div>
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
              Time
              <input name="time" type="time" defaultValue="09:00" required />
            </label>
            <button className="primary-button full-width" type="submit">
              Save reminder
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;