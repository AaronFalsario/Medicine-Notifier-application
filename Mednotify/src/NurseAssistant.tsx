import { useEffect, useState } from 'react';
import './careExtras.css';

type NurseReminder = {
    name: string;
    dose: string;
    time: string;
    period: string;
    status: 'upcoming' | 'due' | 'taken';
    instructions: string | null;
    stockRemaining: number | null;
    stockUnit: string;
    lowStockThreshold: number;
};

const femaleVoice = /female|zira|aria|jenny|samantha|karen|moira|rosa|google us english/i;

export const canSpeak = () => 'speechSynthesis' in window;

// Load the voice list as soon as the app opens, so the first tap is ready
if (canSpeak()) window.speechSynthesis.getVoices();

let session = 0;
let queue: SpeechSynthesisUtterance[] = []; // keeps speech from being dropped mid-answer

export function speak(text: string, onDone?: () => void) {
    if (!canSpeak()) { onDone?.(); return; }
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) synth.cancel();
    synth.resume();
    const mySession = ++session;
    const finish = () => { if (mySession === session) onDone?.(); };

    const female = synth.getVoices().filter((v) => v.lang.startsWith('en') && femaleVoice.test(v.name));
    const voice = female.find((v) => v.localService) ?? female[0]; // device voices start faster

    // Make the text sound natural
    const clean = text
        .replace(/·/g, ',')
        .replace(/tablets\/capsules/g, 'tablets or capsules')
        .replace(/\b0(\d:)/g, '$1');
    const sentences = clean.match(/.+?(?:[.!?](?=\s|$)|$)/g) ?? [clean];

    // Join short sentences so there are fewer pauses between them
    const chunks: string[] = [];
    for (const sentence of sentences) {
        const last = chunks.length - 1;
        if (last >= 0 && chunks[last].length + sentence.length <= 180) chunks[last] += sentence;
        else chunks.push(sentence);
    }

    queue = chunks.map((chunk) => {
        const utterance = new SpeechSynthesisUtterance(chunk.trim());
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang ?? 'en-US';
        utterance.pitch = 1.15;
        utterance.rate = 1.1; // raise to talk faster, lower to talk slower
        utterance.onerror = finish;
        return utterance;
    });
    queue[queue.length - 1].onend = finish;
    queue.forEach((utterance) => synth.speak(utterance));
}

const minutesOfDay = (r: NurseReminder) => {
    const [h, m] = r.time.split(':').map(Number);
    return ((h % 12) + (r.period === 'PM' ? 12 : 0)) * 60 + m;
};

const describe = (r: NurseReminder) =>
    `${r.name}, ${r.dose}, at ${r.time} ${r.period}${r.instructions ? `. Your note says: ${r.instructions}` : ''}.`;

export default function NurseAssistant({ name, reminders }: { name: string; reminders: NurseReminder[] }) {
    const [message, setMessage] = useState(`Hi ${name}, I'm your MedNotify nurse. Tap a question and I'll answer.`);
    const [talking, setTalking] = useState(false);

    // Stop talking when you leave the page
    useEffect(() => () => { if (canSpeak()) window.speechSynthesis.cancel(); }, []);

    const say = (text: string) => {
        setMessage(text);
        setTalking(canSpeak());
        speak(text, () => setTalking(false));
    };

    const pending = reminders.filter((r) => r.status !== 'taken').sort((a, b) => minutesOfDay(a) - minutesOfDay(b));
    const low = reminders.filter((r) => r.stockRemaining !== null && r.stockRemaining <= r.lowStockThreshold);

    const questions = [
        {
            label: 'What is next?',
            answer: () => !reminders.length ? 'You have no medicines saved yet.'
                : pending.length ? `${pending[0].status === 'due' ? 'This one is due now' : 'Next is'}: ${describe(pending[0])}`
                    : 'All your doses are marked as taken today. Well done.',
        },
        {
            label: "Read today's list",
            answer: () => pending.length ? `Still to take today. ${pending.map(describe).join(' ')}` : 'Nothing is left on your list today.',
        },
        {
            label: 'Is my supply low?',
            answer: () => low.length
                ? `Please refill soon. ${low.map((r) => `${r.name} has ${r.stockRemaining} ${r.stockUnit} left.`).join(' ')}`
                : 'None of your tracked medicines are low.',
        },
        {
            label: 'I missed a dose',
            answer: () => 'Do not take a double dose unless your doctor or pharmacist tells you to. Check the medicine label, or call them to ask what to do.',
        },
        {
            label: 'How do I use this app?',
            answer: () => 'Press Add medicine, enter the name and dose, and choose a time. When you take it, press Mark taken on the Today page.',
        },
    ];

    return (
        <div className="nurse-view">
            <h1>Ask your nurse</h1>
            <p className="subheading">A voice helper for your schedule. It is not a real nurse and cannot give medical advice.</p>
            <div className="nurse-stage">
                <svg className={`nurse${talking ? ' talking' : ''}`} viewBox="0 0 200 220" role="img" aria-label="Illustration of a smiling nurse">
                    <path d="M30 220c0-55 30-72 70-72s70 17 70 72z" fill="#2d725a" />
                    <path d="M80 150l20 30 20-30z" fill="#fff" />
                    <circle cx="100" cy="95" r="58" fill="#4a2f26" />
                    <ellipse cx="100" cy="103" rx="44" ry="48" fill="#e8b08a" />
                    <path d="M56 85q40-5 62-30 8 22 28 32-4-45-46-45T56 85z" fill="#4a2f26" />
                    <path d="M66 50l6-30h56l6 30q-34-12-68 0z" fill="#fff" stroke="#dce8df" strokeWidth="2" />
                    <path d="M96 24h8v7h7v8h-7v7h-8v-7h-7v-8h7z" fill="#e87861" />
                    <circle cx="83" cy="103" r="5" fill="#1f332e" />
                    <circle cx="117" cy="103" r="5" fill="#1f332e" />
                    <ellipse className="mouth" cx="100" cy="128" rx="13" ry="4" fill="#9c3d34" />
                </svg>
                <p className="nurse-bubble" aria-live="polite">{message}</p>
            </div>
            <div className="nurse-questions">
                {questions.map((q) => <button key={q.label} className="secondary-button" onClick={() => say(q.answer())}>{q.label}</button>)}
                {talking && <button className="danger-button" onClick={() => { window.speechSynthesis.cancel(); setTalking(false); }}>Stop talking</button>}
            </div>
            {!canSpeak() && <p className="subheading">This browser has no voice support, so answers appear as text.</p>}
        </div>
    );
}