import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatReminderTime, type Reminder } from './reminders';
import { speakText, stopSpeaking } from './speech';

function clockTime24(now: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hour = parts.find((part) => part.type === 'hour')?.value ?? '00';
    const minute = parts.find((part) => part.type === 'minute')?.value ?? '00';
    return `${hour === '24' ? '00' : hour}:${minute}`;
  } catch {
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
}

function describeReminder(reminder: Reminder): string {
  const formattedTime = formatReminderTime(reminder.time);
  const instructions = reminder.instructions ? `. Your note says: ${reminder.instructions}` : '';
  return `${reminder.name}, ${reminder.dose}, at ${formattedTime}${instructions}.`;
}

type NurseAssistantProps = {
  name: string;
  reminders: Reminder[];
  timeZone: string;
};

export default function NurseAssistant({ name, reminders, timeZone }: NurseAssistantProps) {
  const firstName = name.split(' ')[0] || 'there';
  const [message, setMessage] = useState(
    `Hi ${firstName}, I'm your MedNotify nurse. Tap a question and I'll answer.`,
  );
  const [talking, setTalking] = useState(false);
  const [mouthScaleY] = useState(() => new Animated.Value(1));

  useEffect(() => {
    return () => {
      void stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!talking) {
      mouthScaleY.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(mouthScaleY, { toValue: 2.5, duration: 240, useNativeDriver: true }),
        Animated.timing(mouthScaleY, { toValue: 1, duration: 240, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [mouthScaleY, talking]);

  const say = (text: string) => {
    setMessage(text);
    setTalking(true);
    speakText(text, () => setTalking(false));
  };

  const handleStop = () => {
    setTalking(false);
    void stopSpeaking();
  };

  const pending = [...reminders]
    .filter((reminder) => reminder.status !== 'taken')
    .sort((a, b) => a.time.localeCompare(b.time));
  const lowStock = reminders.filter(
    (reminder) => reminder.stockRemaining !== null && reminder.stockRemaining <= reminder.lowStockThreshold,
  );
  const currentTime = clockTime24(new Date(), timeZone);

  const questions = [
    {
      label: 'What is next?',
      answer: () => {
        if (!reminders.length) return 'You have no medicines saved yet.';
        if (!pending.length) return 'All your doses are marked as taken today. Well done.';
        const next = pending[0];
        const prefix = next.time <= currentTime ? 'This one is due now' : 'Next is';
        return `${prefix}: ${describeReminder(next)}`;
      },
    },
    {
      label: "Read today's list",
      answer: () => (
        pending.length
          ? `Still to take today. ${pending.map(describeReminder).join(' ')}`
          : 'Nothing is left on your list today.'
      ),
    },
    {
      label: 'Is my supply low?',
      answer: () => (
        lowStock.length
          ? `Please refill soon. ${lowStock
              .map((item) => `${item.name} has ${item.stockRemaining} ${item.stockUnit} left.`)
              .join(' ')}`
          : 'None of your tracked medicines are low.'
      ),
    },
    {
      label: 'I missed a dose',
      answer: () =>
        'Do not take a double dose unless your doctor or pharmacist tells you to. Check the medicine label, or call them to ask what to do.',
    },
    {
      label: 'How do I use this app?',
      answer: () =>
        'Press Add medicine, enter the name and dose, and choose a time. When you take it, press Taken on the Today page.',
    },
  ];

  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>VOICE HELPER</Text>
      <Text style={styles.title}>Ask your nurse</Text>
      <Text style={styles.subtitle}>
        A voice helper for your schedule. It is not a real nurse and cannot give medical advice.
      </Text>

      <View style={styles.stageCard}>
        <View style={styles.avatarWrap} accessible accessibilityLabel="Illustration of a smiling nurse">
          {/* Cap */}
          <View style={styles.cap}>
            <View style={styles.capCrossV} />
            <View style={styles.capCrossH} />
          </View>
          {/* Hair & Head */}
          <View style={styles.hairBack} />
          <View style={styles.face}>
            <View style={styles.bangs} />
            <View style={styles.eyesRow}>
              <View style={styles.eye} />
              <View style={styles.eye} />
            </View>
            <Animated.View style={[styles.mouth, { transform: [{ scaleY: mouthScaleY }] }]} />
          </View>
          {/* Scrubs & Collar */}
          <View style={styles.shoulders}>
            <View style={styles.collar} />
          </View>
        </View>

        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>{message}</Text>
        </View>
      </View>

      <View style={styles.questionsWrap}>
        {questions.map((question) => (
          <Pressable
            key={question.label}
            accessibilityRole="button"
            onPress={() => say(question.answer())}
            style={({ pressed }) => [styles.questionButton, pressed && styles.questionPressed]}
          >
            <Text style={styles.questionText}>{question.label}</Text>
          </Pressable>
        ))}

        {talking ? (
          <Pressable
            accessibilityRole="button"
            onPress={handleStop}
            style={styles.stopButton}
          >
            <Text style={styles.stopButtonText}>Stop talking</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  eyebrow: { color: '#287f68', fontSize: 9, letterSpacing: 1.2, fontWeight: '700', marginBottom: 5 },
  title: { color: '#203b34', fontSize: 24, lineHeight: 30, fontWeight: '700' },
  subtitle: { color: '#6e7d79', fontSize: 13, lineHeight: 18, marginTop: 4, marginBottom: 16 },
  stageCard: {
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e8eeea',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  avatarWrap: {
    width: 140,
    height: 148,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  cap: {
    position: 'absolute',
    top: 2,
    zIndex: 4,
    width: 54,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#dce8df',
    alignItems: 'center',
    justifyContent: 'center',
  },
  capCrossV: { position: 'absolute', width: 5, height: 14, backgroundColor: '#e87861', borderRadius: 1 },
  capCrossH: { position: 'absolute', width: 14, height: 5, backgroundColor: '#e87861', borderRadius: 1 },
  hairBack: {
    position: 'absolute',
    top: 18,
    zIndex: 1,
    width: 82,
    height: 78,
    borderRadius: 41,
    backgroundColor: '#4a2f26',
  },
  face: {
    position: 'absolute',
    top: 26,
    zIndex: 2,
    width: 64,
    height: 68,
    borderRadius: 32,
    backgroundColor: '#e8b08a',
    alignItems: 'center',
    overflow: 'hidden',
  },
  bangs: {
    width: 66,
    height: 18,
    backgroundColor: '#4a2f26',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 26,
  },
  eyesRow: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 14,
  },
  eye: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#1f332e',
  },
  mouth: {
    width: 18,
    height: 6,
    borderRadius: 6,
    backgroundColor: '#9c3d34',
    marginTop: 14,
  },
  shoulders: {
    width: 108,
    height: 52,
    borderTopLeftRadius: 44,
    borderTopRightRadius: 44,
    backgroundColor: '#2d725a',
    alignItems: 'center',
    zIndex: 0,
  },
  collar: {
    width: 0,
    height: 0,
    borderLeftWidth: 14,
    borderRightWidth: 14,
    borderTopWidth: 20,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#fff',
  },
  bubble: {
    alignSelf: 'stretch',
    padding: 15,
    borderRadius: 14,
    backgroundColor: '#e0f0e6',
  },
  bubbleText: {
    color: '#203b34',
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '500',
  },
  questionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  questionButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d9e3dd',
    backgroundColor: '#fff',
    justifyContent: 'center',
  },
  questionPressed: {
    backgroundColor: '#edf6f0',
    borderColor: '#9cc9ad',
  },
  questionText: {
    color: '#203b34',
    fontSize: 13,
    fontWeight: '600',
  },
  stopButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#b64e43',
    justifyContent: 'center',
  },
  stopButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
});
