import { useState, type FormEvent } from 'react';
import './careExtras.css';

const fields = [
    ['fullName', 'Full name'],
    ['bloodType', 'Blood type'],
    ['allergies', 'Allergies'],
    ['conditions', 'Health conditions'],
    ['contactName', 'Emergency contact name'],
    ['contactPhone', 'Emergency contact phone'],
] as const;

type Card = Partial<Record<(typeof fields)[number][0], string>>;

export default function EmergencyCard({ userId, medicines }: { userId: string; medicines: string[] }) {
    const key = `mednotify-emergency-${userId}`;
    const [card, setCard] = useState<Card>(() => {
        try { return JSON.parse(localStorage.getItem(key) ?? '{}') as Card; } catch { return {}; }
    });
    const [status, setStatus] = useState('');

    const save = (event: FormEvent) => {
        event.preventDefault();
        try {
            localStorage.setItem(key, JSON.stringify(card));
            setStatus('Card saved on this device.');
        } catch {
            setStatus('Could not save. Check your browser storage settings.');
        }
    };

    return (
        <div className="emergency-view">
            <h1>Emergency card</h1>
            <p className="subheading">Show this to a nurse or doctor. It is saved only on this device.</p>
            <div className="emergency-calls">
                <a className="call-button urgent" href="tel:911">Call 911 (Philippines)</a>
                {card.contactPhone && <a className="call-button" href={`tel:${card.contactPhone}`}>Call {card.contactName || 'my contact'}</a>}
            </div>
            <form className="help-section-card emergency-form" onSubmit={save}>
                {fields.map(([id, label]) => (
                    <label key={id}>{label}
                        <input type={id === 'contactPhone' ? 'tel' : 'text'} value={card[id] ?? ''} onChange={(e) => { setCard({ ...card, [id]: e.target.value }); setStatus(''); }} />
                    </label>
                ))}
                <button className="primary-button" type="submit">Save card</button>
                <p role="status">{status}</p>
            </form>
            <div className="help-section-card">
                <h2>My current medicines</h2>
                <p>{medicines.length ? medicines.join(', ') : 'No medicines saved yet.'}</p>
            </div>
        </div>
    );
}