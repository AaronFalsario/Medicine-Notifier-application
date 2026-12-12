import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  useWindowDimensions,
  View,
} from 'react-native';

export type AuthView = 'login' | 'signup' | 'reset' | 'update-password';

type AuthScreenProps = {
  initialView: AuthView;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<string | null>;
  onRequestPasswordReset: (email: string) => Promise<string | null>;
  onUpdatePassword: (password: string) => Promise<string | null>;
};

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';

export default function AuthScreen({
  initialView,
  onSignIn,
  onSignUp,
  onRequestPasswordReset,
  onUpdatePassword,
}: AuthScreenProps) {
  const [view, setView] = useState(initialView);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const { height } = useWindowDimensions();
  const compactLayout = keyboardVisible || height < 700;

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSubscription = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSubscription = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const title =
    view === 'signup'
      ? 'Build a calmer routine.'
      : view === 'reset'
        ? 'Reset your password.'
        : view === 'update-password'
          ? 'Choose a new password.'
          : 'Welcome back.';

  const transitionToView = (nextView: AuthView, clearMessages = true) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (clearMessages) {
      setError('');
      setMessage('');
    }
    setView(nextView);
  };

  const handleSubmit = async () => {
    setError('');
    setMessage('');
    setIsSubmitting(true);

    try {
      if (view === 'signup') {
        if (!name.trim() || !email.trim()) throw new Error('Enter your name and email address to continue.');
        if (password.length < 8) throw new Error('Use a password with at least 8 characters.');
        const result = await onSignUp(name.trim(), email.trim(), password);
        Keyboard.dismiss();
        setMessage(result ?? '');
        if (result) transitionToView('login', false);
      } else if (view === 'login') {
        if (!email.trim() || !password) throw new Error('Enter your email and password to continue.');
        await onSignIn(email.trim(), password);
      } else if (view === 'reset') {
        if (!email.trim()) throw new Error('Enter your email address to continue.');
        const result = await onRequestPasswordReset(email.trim());
        Keyboard.dismiss();
        setMessage(result ?? '');
      } else {
        if (password.length < 8) throw new Error('Use a password with at least 8 characters.');
        const result = await onUpdatePassword(password);
        Keyboard.dismiss();
        setMessage(result ?? '');
        setPassword('');
        transitionToView('login', false);
      }
    } catch (submitError) {
      Keyboard.dismiss();
      setError(errorText(submitError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.content}>
      {!keyboardVisible && (
        <View style={[styles.artPanel, compactLayout && styles.artPanelCompact]}>
          <View pointerEvents="none" style={styles.artGlow} />
          <View style={styles.brandRow}>
            <View style={styles.brandMark}><Text style={styles.brandPlus}>+</Text></View>
            <Text style={styles.brand}>med<Text style={styles.brandAccent}>notify</Text></Text>
          </View>
          {!compactLayout && (
            <>
              <Text style={styles.heroEyebrow}>A LITTLE SUPPORT, EVERY DAY</Text>
              <Text style={styles.heroHeadline}>Your routine, made easier.</Text>
            </>
          )}
        </View>
      )}

      <View style={[
        styles.formPanel,
        compactLayout && styles.formPanelCompact,
        keyboardVisible && styles.formPanelKeyboard,
      ]}>
        {!compactLayout && (
          <Text style={styles.eyebrow}>
            {view === 'signup' ? 'GET STARTED' : view === 'reset' ? 'ACCOUNT RECOVERY' : 'WELCOME'}
          </Text>
        )}
        <Text style={[styles.title, compactLayout && styles.titleCompact]}>{title}</Text>
        {!compactLayout && (
          <Text style={styles.subtitle}>
            {view === 'signup'
              ? 'Create an account to securely sync your schedule.'
              : view === 'reset'
                ? 'We will email you a secure password reset link.'
                : view === 'update-password'
                  ? 'Enter a new password for your account.'
                  : 'Sign in to pick up where you left off with today’s care routine.'}
          </Text>
        )}

        {view === 'signup' && (
          <Field
            label="Your name"
            value={name}
            onChangeText={setName}
            placeholder="Alex Morgan"
            autoComplete="name"
            compact={compactLayout}
          />
        )}
        {view !== 'update-password' && (
          <Field
            label="Email address"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            compact={compactLayout}
          />
        )}
        {(view === 'login' || view === 'signup' || view === 'update-password') && (
          <Field
            label={view === 'update-password' ? 'New password' : 'Password'}
            value={password}
            onChangeText={setPassword}
            placeholder={view === 'login' ? 'Enter your password' : 'At least 8 characters'}
            secureTextEntry
            showPassword={showPassword}
            onTogglePassword={() => setShowPassword((current) => !current)}
            autoCapitalize="none"
            autoComplete={view === 'login' ? 'current-password' : 'new-password'}
            compact={compactLayout}
          />
        )}

        {message ? <Text style={styles.message}>{message}</Text> : null}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={isSubmitting}
          onPress={handleSubmit}
          style={({ pressed }) => [
            styles.submitButton,
            compactLayout && styles.submitButtonCompact,
            pressed && styles.pressed,
            isSubmitting && styles.disabled,
          ]}
        >
          {isSubmitting
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.submitText}>
                {view === 'signup' ? 'Create account' : view === 'reset' ? 'Send reset link' : view === 'update-password' ? 'Update password' : 'Sign in'}
              </Text>}
        </Pressable>

        {!keyboardVisible && view === 'login' && (
          <>
            <Pressable
              onPress={() => transitionToView('reset')}
              style={compactLayout && styles.compactLink}
            >
              <Text style={[styles.textLink, compactLayout && styles.textLinkCompact]}>Forgot password?</Text>
            </Pressable>
            <Text style={[styles.switchText, compactLayout && styles.switchTextCompact]}>
              New to mednotify?{' '}
              <Text style={styles.textLink} onPress={() => transitionToView('signup')}>
                Create an account
              </Text>
            </Text>
          </>
        )}
        {!keyboardVisible && view === 'signup' && (
          <Text style={[styles.switchText, compactLayout && styles.switchTextCompact]}>
            Already have an account?{' '}
            <Text style={styles.textLink} onPress={() => transitionToView('login')}>
              Sign in
            </Text>
          </Text>
        )}
        {!keyboardVisible && view === 'reset' && (
          <Text style={[styles.switchText, compactLayout && styles.switchTextCompact]}>
            Remember your password?{' '}
            <Text style={styles.textLink} onPress={() => transitionToView('login')}>
              Sign in
            </Text>
          </Text>
        )}
        {!keyboardVisible && view === 'update-password' && (
          <Text style={[styles.switchText, compactLayout && styles.switchTextCompact]}>
            Open the password reset link from your email to change your password.
          </Text>
        )}
        {!compactLayout && (
          <Text style={styles.privacyNote}>
            Your medicine schedule is stored in your Supabase account and protected by account-level access rules.
          </Text>
        )}
      </View>
      </View>
    </KeyboardAvoidingView>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'email-address';
  autoCapitalize?: 'none' | 'sentences';
  autoComplete?: 'name' | 'email' | 'current-password' | 'new-password';
  secureTextEntry?: boolean;
  showPassword?: boolean;
  onTogglePassword?: () => void;
  compact?: boolean;
};

function Field({ label, secureTextEntry, showPassword, onTogglePassword, compact, ...inputProps }: FieldProps) {
  return (
    <View style={[styles.field, compact && styles.fieldCompact]}>
      <Text style={[styles.fieldLabel, compact && styles.fieldLabelCompact]}>{label}</Text>
      <View style={secureTextEntry ? styles.passwordField : undefined}>
        <TextInput
          {...inputProps}
          style={[styles.input, compact && styles.inputCompact, secureTextEntry && styles.passwordInput]}
          placeholderTextColor="#94a3a0"
          autoCorrect={false}
          secureTextEntry={secureTextEntry && !showPassword}
        />
        {secureTextEntry && (
          <Pressable accessibilityRole="button" onPress={onTogglePassword} style={styles.passwordToggle}>
            <Text style={styles.passwordToggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f8f5' },
  content: { flex: 1 },
  artPanel: { minHeight: 154, paddingHorizontal: 20, paddingTop: 15, paddingBottom: 17, backgroundColor: '#e4f2eb', borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden' },
  artPanelCompact: { minHeight: 52, paddingHorizontal: 16, paddingTop: 7, paddingBottom: 7, borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  artGlow: { position: 'absolute', width: 160, height: 160, borderRadius: 80, right: -64, top: -72, backgroundColor: '#d2e8dc' },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  brandMark: { width: 28, height: 28, borderRadius: 9, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center' },
  brandPlus: { color: '#fff', fontSize: 22, lineHeight: 25, fontWeight: '700' },
  brand: { color: '#1e3933', fontSize: 18, fontWeight: '800', letterSpacing: -0.5, marginLeft: 8 },
  brandAccent: { color: '#287f68' },
  heroEyebrow: { color: '#558071', fontSize: 8, letterSpacing: 1.4, fontWeight: '800', marginTop: 13 },
  heroHeadline: { maxWidth: 310, color: '#203b34', fontSize: 21, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4, marginTop: 4 },
  formPanel: { flex: 1, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20 },
  formPanelCompact: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  formPanelKeyboard: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4 },
  eyebrow: { color: '#287f68', fontSize: 10, letterSpacing: 1.3, fontWeight: '700' },
  title: { color: '#203b34', fontSize: 23, lineHeight: 28, fontWeight: '700', marginTop: 6 },
  titleCompact: { fontSize: 20, lineHeight: 24, marginTop: 0 },
  subtitle: { color: '#6e7d79', fontSize: 13, lineHeight: 18, marginTop: 6, marginBottom: 14 },
  field: { marginBottom: 11 },
  fieldCompact: { marginBottom: 7 },
  fieldLabel: { color: '#30453f', fontSize: 12, fontWeight: '600', marginBottom: 5 },
  fieldLabelCompact: { fontSize: 11, marginBottom: 4 },
  input: { height: 44, borderWidth: 1, borderColor: '#dce6e1', borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 12, color: '#21312f', fontSize: 14 },
  inputCompact: { height: 40, fontSize: 13 },
  passwordField: { position: 'relative', justifyContent: 'center' },
  passwordInput: { paddingRight: 60 },
  passwordToggle: { position: 'absolute', right: 12, paddingVertical: 8 },
  passwordToggleText: { color: '#287f68', fontSize: 12, fontWeight: '600' },
  submitButton: { minHeight: 46, borderRadius: 11, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center', marginTop: 3 },
  submitButtonCompact: { minHeight: 42, marginTop: 0 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  pressed: { opacity: 0.84 },
  disabled: { opacity: 0.65 },
  message: { color: '#23644f', backgroundColor: '#e5f4ec', borderRadius: 9, padding: 11, lineHeight: 19, marginBottom: 12 },
  error: { color: '#b34343', backgroundColor: '#fff0ef', borderRadius: 9, padding: 11, lineHeight: 19, marginBottom: 12 },
  textLink: { color: '#287f68', fontWeight: '700', textAlign: 'center', marginTop: 11 },
  compactLink: { marginTop: -3 },
  textLinkCompact: { fontSize: 11, marginTop: 5 },
  switchText: { color: '#71817c', fontSize: 12, textAlign: 'center', marginTop: 14 },
  switchTextCompact: { fontSize: 11, marginTop: 8 },
  privacyNote: { color: '#82908b', fontSize: 10, lineHeight: 14, textAlign: 'center', marginTop: 'auto', paddingTop: 17 },
});
