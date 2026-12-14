import * as Speech from 'expo-speech';

const FEMALE_VOICE_PATTERN = /female|zira|aria|jenny|samantha|karen|moira|rosa|tessa|serena|victoria|ava|allison|google us english/i;

let speechSession = 0;
let cachedVoiceId: string | undefined;
let voiceLookupAttempted = false;

async function resolvePreferredVoice(): Promise<string | undefined> {
  if (voiceLookupAttempted) return cachedVoiceId;
  voiceLookupAttempted = true;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const english = voices.filter((voice) => voice.language.toLowerCase().startsWith('en'));
    const female = english.filter((voice) => FEMALE_VOICE_PATTERN.test(voice.name));
    cachedVoiceId = (female[0] ?? english[0])?.identifier;
  } catch {
    cachedVoiceId = undefined;
  }
  return cachedVoiceId;
}

function cleanSpeechText(text: string): string {
  return text
    .replace(/·/g, ',')
    .replace(/tablets\/capsules/g, 'tablets or capsules')
    .replace(/\b0(\d:)/g, '$1');
}

export async function stopSpeaking(): Promise<void> {
  speechSession += 1;
  try {
    await Speech.stop();
  } catch {
    // Ignore stop errors if no speech engine is active.
  }
}

export function speakText(text: string, onDone?: () => void): void {
  const mySession = ++speechSession;
  const finish = () => {
    if (mySession === speechSession) onDone?.();
  };

  void (async () => {
    try {
      await Speech.stop();
    } catch {
      // Ignore stop errors before starting a new utterance.
    }
    if (mySession !== speechSession) return;

    const voice = await resolvePreferredVoice();
    if (mySession !== speechSession) return;

    try {
      Speech.speak(cleanSpeechText(text), {
        language: 'en-US',
        voice,
        pitch: 1.15,
        rate: 1.05,
        onDone: finish,
        onStopped: finish,
        onError: finish,
      });
    } catch {
      finish();
    }
  })();
}
