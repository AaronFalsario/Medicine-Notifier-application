import { useMemo, useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { medicineOptions } from '../data/medicineOptions';
import { formatReminderTime } from './reminders';

type AddReminderModalProps = {
  visible: boolean;
  onClose: () => void;
  onSave: (
    name: string,
    dose: string,
    time: string,
    details: {
      instructions: string | null;
      stockRemaining: number | null;
      stockUnit: string;
      unitsPerDose: number;
      lowStockThreshold: number;
    },
  ) => Promise<void>;
};

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not save this medicine. Please try again.';

export default function AddReminderModal({ visible, onClose, onSave }: AddReminderModalProps) {
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [instructions, setInstructions] = useState('');
  const [stockRemaining, setStockRemaining] = useState('');
  const [stockUnit, setStockUnit] = useState('tablets/capsules');
  const [customStockUnit, setCustomStockUnit] = useState('');
  const [unitsPerDose, setUnitsPerDose] = useState('1');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [time, setTime] = useState(() => {
    const value = new Date();
    value.setHours(9, 0, 0, 0);
    return value;
  });
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredMedicines = useMemo(
    () => medicineOptions.filter((medicine) => medicine.toLowerCase().includes(search.toLowerCase())).slice(0, 15),
    [search],
  );

  const save = async () => {
    setError('');
    if (!name.trim() || !dose.trim()) {
      setError('Enter a medicine name and dosage.');
      return;
    }

    const remaining = stockRemaining.trim() ? Number(stockRemaining) : null;
    const units = Number(unitsPerDose);
    const threshold = Number(lowStockThreshold);
    if (remaining !== null && (!Number.isInteger(remaining) || remaining < 0)) {
      setError('Enter a whole number of units remaining, or leave it blank to skip stock tracking.');
      return;
    }
    if (!Number.isInteger(units) || units < 1) {
      setError('Units per dose must be a whole number greater than zero.');
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 0) {
      setError('The low-stock warning level must be zero or a positive whole number.');
      return;
    }
    const unit = stockUnit === 'custom' ? customStockUnit.trim() : stockUnit;
    if (remaining !== null && !unit) {
      setError('Enter a name for the custom stock unit.');
      return;
    }

    setSaving(true);
    try {
      const timeString = `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;
      await onSave(name.trim(), dose.trim(), timeString, {
        instructions: instructions.trim() || null,
        stockRemaining: remaining,
        stockUnit: unit || 'tablets/capsules',
        unitsPerDose: units,
        lowStockThreshold: threshold,
      });
      setName('');
      setDose('');
      setSearch('');
      setInstructions('');
      setStockRemaining('');
      setStockUnit('tablets/capsules');
      setCustomStockUnit('');
      setUnitsPerDose('1');
      setLowStockThreshold('5');
      onClose();
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>NEW REMINDER</Text>
              <Text style={styles.title}>Add a medicine</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text style={styles.label}>Search medicine</Text>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search the medicine list"
              placeholderTextColor="#94a3a0"
              style={styles.input}
            />
            {search.length > 0 && (
              <View style={styles.options}>
                {filteredMedicines.length > 0
                  ? filteredMedicines.map((medicine) => (
                      <Pressable
                        key={medicine}
                        onPress={() => { setName(medicine); setSearch(medicine); }}
                        style={styles.option}
                      >
                        <Text style={styles.optionText}>{medicine}</Text>
                        {name === medicine && <Text style={styles.selected}>✓</Text>}
                      </Pressable>
                    ))
                  : <Text style={styles.noMatches}>No matching medicine. Enter a custom name below.</Text>}
              </View>
            )}

            <Text style={styles.label}>Medicine name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Select above or enter a custom name"
              placeholderTextColor="#94a3a0"
              style={styles.input}
            />
            <Text style={styles.label}>Dosage</Text>
            <TextInput
              value={dose}
              onChangeText={setDose}
              placeholder="e.g. 1 tablet"
              placeholderTextColor="#94a3a0"
              style={styles.input}
            />
            <Text style={styles.label}>Instructions or notes (optional)</Text>
            <TextInput
              value={instructions}
              onChangeText={setInstructions}
              placeholder="For example: take with food"
              placeholderTextColor="#94a3a0"
              style={[styles.input, styles.notesInput]}
              multiline
              maxLength={400}
              textAlignVertical="top"
            />
            <Text style={styles.label}>Units remaining (optional)</Text>
            <TextInput
              value={stockRemaining}
              onChangeText={setStockRemaining}
              placeholder="Leave blank to skip stock tracking"
              placeholderTextColor="#94a3a0"
              style={styles.input}
              keyboardType="number-pad"
            />
            <Text style={styles.label}>Stock unit</Text>
            <View style={styles.unitOptions}>
              {['tablets/capsules', 'doses', 'custom'].map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected: stockUnit === option }}
                  onPress={() => setStockUnit(option)}
                  style={[styles.unitOption, stockUnit === option && styles.unitOptionSelected]}
                >
                  <Text style={[styles.unitOptionText, stockUnit === option && styles.unitOptionTextSelected]}>
                    {option === 'custom' ? 'Other' : option}
                  </Text>
                </Pressable>
              ))}
            </View>
            {stockUnit === 'custom' && (
              <TextInput
                value={customStockUnit}
                onChangeText={setCustomStockUnit}
                placeholder="e.g. mL or puffs"
                placeholderTextColor="#94a3a0"
                style={styles.input}
              />
            )}
            <View style={styles.numberRow}>
              <View style={styles.numberColumn}>
                <Text style={styles.label}>Units per dose</Text>
                <TextInput
                  value={unitsPerDose}
                  onChangeText={setUnitsPerDose}
                  placeholder="1"
                  placeholderTextColor="#94a3a0"
                  style={styles.input}
                  keyboardType="number-pad"
                />
              </View>
              <View style={styles.numberColumn}>
                <Text style={styles.label}>Low-stock alert at</Text>
                <TextInput
                  value={lowStockThreshold}
                  onChangeText={setLowStockThreshold}
                  placeholder="5"
                  placeholderTextColor="#94a3a0"
                  style={styles.input}
                  keyboardType="number-pad"
                />
              </View>
            </View>
            <Text style={styles.label}>Reminder time</Text>
            <Pressable onPress={() => setShowTimePicker(true)} style={styles.timeButton}>
              <Text style={styles.timeText}>{formatReminderTime(`${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`)}</Text>
              <Text style={styles.timeEdit}>Change</Text>
            </Pressable>
            {showTimePicker && (
              <DateTimePicker
                value={time}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(_, selectedTime) => {
                  setShowTimePicker(Platform.OS === 'ios');
                  if (selectedTime) setTime(selectedTime);
                }}
              />
            )}
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={save}
              style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, saving && styles.disabled]}
            >
              <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save reminder'}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(24, 43, 37, 0.35)' },
  sheet: { maxHeight: '88%', backgroundColor: '#f7faf8', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#e5ece8' },
  eyebrow: { color: '#287f68', fontSize: 9, letterSpacing: 1.2, fontWeight: '700' },
  title: { color: '#243c36', fontSize: 19, fontWeight: '700', marginTop: 3 },
  closeButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#eaf1ed', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#49615a', fontSize: 24, lineHeight: 27 },
  content: { padding: 18, paddingBottom: 28 },
  label: { color: '#30453f', fontSize: 12, fontWeight: '600', marginTop: 10, marginBottom: 5 },
  input: { minHeight: 42, borderWidth: 1, borderColor: '#dce6e1', borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 11, color: '#21312f', fontSize: 13 },
  notesInput: { minHeight: 62, paddingTop: 9 },
  unitOptions: { flexDirection: 'row', gap: 5, marginBottom: 4 },
  unitOption: { flex: 1, minHeight: 36, borderWidth: 1, borderColor: '#dce6e1', borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  unitOptionSelected: { borderColor: '#287f68', backgroundColor: '#e7f3ed' },
  unitOptionText: { color: '#60766f', fontSize: 11, fontWeight: '600', textAlign: 'center' },
  unitOptionTextSelected: { color: '#287f68' },
  numberRow: { flexDirection: 'row', gap: 8 },
  numberColumn: { flex: 1 },
  options: { maxHeight: 200, borderWidth: 1, borderColor: '#e2eae5', borderRadius: 11, marginTop: 5, backgroundColor: '#fff' },
  option: { minHeight: 39, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#eef2ef' },
  optionText: { flex: 1, color: '#42564f', fontSize: 13 },
  selected: { color: '#287f68', fontWeight: '700', marginLeft: 8 },
  noMatches: { color: '#788985', fontSize: 12, padding: 12 },
  timeButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce6e1', borderRadius: 10, paddingHorizontal: 11 },
  timeText: { color: '#263d36', fontWeight: '700', fontSize: 14 },
  timeEdit: { color: '#287f68', fontSize: 12, fontWeight: '600' },
  error: { color: '#b34343', backgroundColor: '#fff0ef', borderRadius: 9, padding: 11, lineHeight: 18, marginTop: 13 },
  saveButton: { minHeight: 46, borderRadius: 11, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center', marginTop: 15 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  pressed: { opacity: 0.84 },
  disabled: { opacity: 0.65 },
});
