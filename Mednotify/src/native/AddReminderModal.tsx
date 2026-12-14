import { useMemo, useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { medicineOptions } from '../data/medicineOptions';
import { getErrorMessage } from './errors';
import { formatReminderTime } from './reminders';

type AddReminderModalProps = {
  visible: boolean;
  timeZoneLabel: string;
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
      repeatDaily: boolean;
    },
  ) => Promise<void>;
};

export default function AddReminderModal({ visible, timeZoneLabel, onClose, onSave }: AddReminderModalProps) {
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [instructions, setInstructions] = useState('');
  const [stockRemaining, setStockRemaining] = useState('');
  const [stockUnit, setStockUnit] = useState('tablets/capsules');
  const [customStockUnit, setCustomStockUnit] = useState('');
  const [unitsPerDose, setUnitsPerDose] = useState('1');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [repeatDaily, setRepeatDaily] = useState(true);
  const [time, setTime] = useState(() => {
    const value = new Date();
    value.setHours(9, 0, 0, 0);
    return value;
  });
  const [draftTime, setDraftTime] = useState(() => new Date(time));
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const formattedTime = formatReminderTime(
    `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`,
  );

  const openTimePicker = () => {
    setDraftTime(new Date(time));
    setShowTimePicker(true);
  };

  const closeModal = () => {
    setShowTimePicker(false);
    onClose();
  };

  const handleRequestClose = () => {
    if (showTimePicker) {
      setShowTimePicker(false);
      return;
    }
    closeModal();
  };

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
        repeatDaily,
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
      setRepeatDaily(true);
      closeModal();
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Medicine could not be saved because the service returned no error details. Check your connection and account settings.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal visible={visible} animationType="slide" transparent onRequestClose={handleRequestClose}>
        <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <View>
                <Text style={styles.eyebrow}>NEW REMINDER</Text>
                <Text style={styles.title}>Add a medicine</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={closeModal} style={styles.closeButton}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            <ScrollView
              style={styles.formScroll}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.content}
            >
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
              <View style={styles.repeatCard}>
                <View style={styles.repeatCopy}>
                  <Text style={styles.repeatTitle}>Is this a daily intake?</Text>
                  <Text style={styles.repeatDescription}>
                    {repeatDaily
                      ? 'A phone reminder will repeat at this time every day.'
                      : 'Daily repetition is off for this reminder.'}
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Repeat this medicine reminder every day"
                  value={repeatDaily}
                  onValueChange={setRepeatDaily}
                  trackColor={{ false: '#dce6e1', true: '#9dc9b8' }}
                  thumbColor={repeatDaily ? '#287f68' : '#f4f4f4'}
                />
              </View>
              <Text style={styles.label}>Reminder time · {timeZoneLabel}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${repeatDaily ? 'Daily reminder' : 'Reminder'} at ${formattedTime}`}
                accessibilityHint="Opens the time picker"
                onPress={openTimePicker}
                style={({ pressed }) => [styles.timeCard, pressed && styles.pressed]}
              >
                <View style={styles.timeIcon}>
                  <Ionicons name="time-outline" size={20} color="#287f68" />
                </View>
                <View style={styles.timeCopy}>
                  <Text style={styles.timeCaption}>PHONE REMINDER</Text>
                  <Text style={styles.timeSummary}>{repeatDaily ? 'Repeats every day' : 'Daily repeat is off'}</Text>
                </View>
                <View style={styles.timeValue}>
                  <Text style={styles.timeText}>{formattedTime}</Text>
                  <Text style={styles.timeEdit}>Edit time</Text>
                </View>
              </Pressable>
              <Text style={styles.timeHint}>
                {repeatDaily
                  ? 'A daily notification will be scheduled on this phone when you allow notifications.'
                  : 'No recurring phone notification will be scheduled for this medicine.'}
              </Text>
              {showTimePicker && Platform.OS === 'android' && (
                <DateTimePicker
                  value={time}
                  mode="time"
                  display="default"
                  onChange={(_, selectedTime) => {
                    setShowTimePicker(false);
                    if (selectedTime) setTime(selectedTime);
                  }}
                />
              )}
            </ScrollView>
            <View style={styles.footer}>
              {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={save}
                style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, saving && styles.disabled]}
              >
                <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save reminder'}</Text>
              </Pressable>
            </View>
          </View>
          {Platform.OS === 'ios' && showTimePicker && (
            <View style={styles.timePickerBackdrop}>
              <View style={styles.timePickerSheet}>
                <View style={styles.timePickerHandle} />
                <Text style={styles.eyebrow}>REMINDER TIME</Text>
                <Text style={styles.timePickerTitle}>Choose a time</Text>
                <Text style={styles.timePickerValue}>
                  {formatReminderTime(`${String(draftTime.getHours()).padStart(2, '0')}:${String(draftTime.getMinutes()).padStart(2, '0')}`)}
                </Text>
                <DateTimePicker
                  value={draftTime}
                  mode="time"
                  display="spinner"
                  onChange={(_, selectedTime) => {
                    if (selectedTime) setDraftTime(selectedTime);
                  }}
                />
                <View style={styles.timePickerActions}>
                  <Pressable onPress={() => setShowTimePicker(false)} style={[styles.timePickerButton, styles.timePickerCancel]}>
                    <Text style={styles.timePickerCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setTime(draftTime);
                      setShowTimePicker(false);
                    }}
                    style={[styles.timePickerButton, styles.timePickerDone]}
                  >
                    <Text style={styles.timePickerDoneText}>Done</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(24, 43, 37, 0.35)' },
  sheet: { height: '88%', maxHeight: '88%', flexShrink: 1, backgroundColor: '#f7faf8', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#e5ece8' },
  eyebrow: { color: '#287f68', fontSize: 9, letterSpacing: 1.2, fontWeight: '700' },
  title: { color: '#243c36', fontSize: 19, fontWeight: '700', marginTop: 3 },
  closeButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#eaf1ed', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#49615a', fontSize: 24, lineHeight: 27 },
  formScroll: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 16 },
  footer: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 16, borderTopWidth: 1, borderTopColor: '#e5ece8', backgroundColor: '#f7faf8' },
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
  repeatCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 16, paddingHorizontal: 12, paddingVertical: 11, borderWidth: 1, borderColor: '#dce6e1', borderRadius: 12, backgroundColor: '#fff' },
  repeatCopy: { flex: 1 },
  repeatTitle: { color: '#30453f', fontSize: 12, fontWeight: '700' },
  repeatDescription: { color: '#71817c', fontSize: 10, lineHeight: 14, marginTop: 4 },
  options: { maxHeight: 200, borderWidth: 1, borderColor: '#e2eae5', borderRadius: 11, marginTop: 5, backgroundColor: '#fff' },
  option: { minHeight: 39, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#eef2ef' },
  optionText: { flex: 1, color: '#42564f', fontSize: 13 },
  selected: { color: '#287f68', fontWeight: '700', marginLeft: 8 },
  noMatches: { color: '#788985', fontSize: 12, padding: 12 },
  timeCard: { minHeight: 68, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce6e1', borderRadius: 13, paddingHorizontal: 11, paddingVertical: 9 },
  timeIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e7f3ed' },
  timeCopy: { flex: 1, marginLeft: 10 },
  timeCaption: { color: '#71817c', fontSize: 8, letterSpacing: 0.9, fontWeight: '700' },
  timeSummary: { color: '#536a63', fontSize: 11, marginTop: 4 },
  timeValue: { alignItems: 'flex-end' },
  timeText: { color: '#263d36', fontWeight: '700', fontSize: 14 },
  timeEdit: { color: '#287f68', fontSize: 10, fontWeight: '700', marginTop: 3 },
  timeHint: { color: '#788985', fontSize: 10, lineHeight: 14, marginTop: 7 },
  timePickerBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end', backgroundColor: 'rgba(24, 43, 37, 0.35)' },
  timePickerSheet: { backgroundColor: '#f7faf8', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 24 },
  timePickerHandle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', backgroundColor: '#cbd8d1', marginBottom: 15 },
  timePickerTitle: { color: '#243c36', fontSize: 21, fontWeight: '700', marginTop: 3 },
  timePickerValue: { color: '#287f68', fontSize: 16, fontWeight: '700', marginTop: 8 },
  timePickerActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  timePickerButton: { flex: 1, minHeight: 46, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  timePickerCancel: { borderWidth: 1, borderColor: '#dce6e1', backgroundColor: '#fff' },
  timePickerCancelText: { color: '#536a63', fontSize: 13, fontWeight: '700' },
  timePickerDone: { backgroundColor: '#287f68' },
  timePickerDoneText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  error: { color: '#b34343', backgroundColor: '#fff0ef', borderRadius: 9, padding: 11, lineHeight: 18, marginTop: 13 },
  saveButton: { minHeight: 46, borderRadius: 11, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  pressed: { opacity: 0.84 },
  disabled: { opacity: 0.65 },
});
