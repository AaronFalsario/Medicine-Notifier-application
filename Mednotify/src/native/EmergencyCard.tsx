import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getErrorMessage } from './errors';

const FIELDS = [
  { id: 'fullName', label: 'Full name', placeholder: 'e.g. Maria Santos' },
  { id: 'bloodType', label: 'Blood type', placeholder: 'e.g. O+' },
  { id: 'allergies', label: 'Allergies', placeholder: 'e.g. Penicillin, aspirin' },
  { id: 'conditions', label: 'Health conditions', placeholder: 'e.g. Hypertension, diabetes' },
  { id: 'contactName', label: 'Emergency contact name', placeholder: 'e.g. Juan Santos' },
  { id: 'contactPhone', label: 'Emergency contact phone', placeholder: 'e.g. +63 917 000 0000' },
] as const;

type FieldId = (typeof FIELDS)[number]['id'];
type CardData = Partial<Record<FieldId, string>>;

type EmergencyCardProps = {
  userId: string;
  medicines: string[];
};

export default function EmergencyCard({ userId, medicines }: EmergencyCardProps) {
  const storageKey = `mednotify:emergency:${userId}`;
  const [card, setCard] = useState<CardData>({});
  const [status, setStatus] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (!active) return;
        if (raw) {
          const parsed: unknown = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            setCard(parsed as CardData);
          }
        } else {
          setCard({});
        }
      } catch {
        if (active) setCard({});
      } finally {
        if (active) setIsLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [storageKey]);

  const updateField = (id: FieldId, value: string) => {
    setCard((current) => ({ ...current, [id]: value }));
    setStatus('');
  };

  const saveCard = async () => {
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(card));
      setStatus('Card saved on this device.');
    } catch (error: unknown) {
      setStatus(`Could not save card: ${getErrorMessage(error)}`);
    }
  };

  const callNumber = async (rawNumber: string, label: string) => {
    const cleaned = rawNumber.replace(/[^\d+*#]/g, '');
    if (!cleaned) {
      Alert.alert('No phone number', `Enter a valid number for ${label} first.`);
      return;
    }
    const url = `tel:${cleaned}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert('Cannot start call', `This device cannot place a call to ${rawNumber}.`);
        return;
      }
      await Linking.openURL(url);
    } catch (error: unknown) {
      Alert.alert('Cannot start call', getErrorMessage(error));
    }
  };

  const contactPhone = card.contactPhone?.trim() ?? '';

  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>IN CASE OF EMERGENCY</Text>
      <Text style={styles.title}>Emergency card</Text>
      <Text style={styles.subtitle}>
        Show this to a nurse or doctor. It is saved only on this device.
      </Text>

      <View style={styles.callsRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => void callNumber('911', '911')}
          style={[styles.callButton, styles.urgentCallButton]}
        >
          <Text style={styles.callButtonText}>Call 911 (Philippines)</Text>
        </Pressable>

        {contactPhone ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void callNumber(contactPhone, card.contactName?.trim() || 'emergency contact')}
            style={styles.callButton}
          >
            <Text style={styles.callButtonText}>Call {card.contactName?.trim() || 'my contact'}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.card}>
        {FIELDS.map((field) => (
          <View key={field.id} style={styles.fieldGroup}>
            <Text style={styles.label}>{field.label}</Text>
            <TextInput
              value={card[field.id] ?? ''}
              onChangeText={(value) => updateField(field.id, value)}
              placeholder={field.placeholder}
              placeholderTextColor="#95a59e"
              keyboardType={field.id === 'contactPhone' ? 'phone-pad' : 'default'}
              editable={isLoaded}
              style={styles.input}
            />
          </View>
        ))}

        <Pressable accessibilityRole="button" onPress={() => void saveCard()} style={styles.saveButton}>
          <Text style={styles.saveButtonText}>Save card</Text>
        </Pressable>

        {status ? <Text style={styles.statusText}>{status}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionHeading}>My current medicines</Text>
        <Text style={styles.medicinesText}>
          {medicines.length ? medicines.join(', ') : 'No medicines saved yet.'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  eyebrow: { color: '#287f68', fontSize: 9, letterSpacing: 1.2, fontWeight: '700', marginBottom: 5 },
  title: { color: '#203b34', fontSize: 24, lineHeight: 30, fontWeight: '700' },
  subtitle: { color: '#6e7d79', fontSize: 13, lineHeight: 18, marginTop: 4, marginBottom: 14 },
  callsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  callButton: {
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#2d725a',
    justifyContent: 'center',
  },
  urgentCallButton: { backgroundColor: '#b64e43' },
  callButtonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e8eeea',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  fieldGroup: { marginBottom: 12 },
  label: { color: '#263d36', fontSize: 12, fontWeight: '700', marginBottom: 5 },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: '#d9e4dc',
    borderRadius: 9,
    paddingHorizontal: 11,
    color: '#21312f',
    fontSize: 13,
    backgroundColor: '#fff',
  },
  saveButton: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#287f68',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveButtonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  statusText: { color: '#287f68', fontSize: 12, fontWeight: '600', marginTop: 10 },
  sectionHeading: { color: '#203b34', fontSize: 15, fontWeight: '700', marginBottom: 6 },
  medicinesText: { color: '#536a63', fontSize: 13, lineHeight: 19 },
});
