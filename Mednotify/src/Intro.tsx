import { useRef, useState, type UIEvent } from 'react';

type IntroProps = {
  onComplete: () => void;
};

const slides = [
  {
    icon: '＋',
    eyebrow: 'WELCOME TO MEDNOTIFY',
    title: 'A calmer way to remember each dose.',
    description: 'Bring your daily medicine routine together in one clear, friendly place.',
    details: ['Add medicines and set a daily time', 'Keep dosage instructions close at hand'],
  },
  {
    icon: '◷',
    eyebrow: 'YOUR ROUTINE, AT A GLANCE',
    title: 'Know what is coming up.',
    description: 'See your next reminder and check off doses as you take them.',
    details: ['Mark a dose taken or snooze it', 'Search your schedule when you need it'],
  },
  {
    icon: '✓',
    eyebrow: 'SMALL STEPS ADD UP',
    title: 'See your progress over time.',
    description: 'Review your recent dose history and keep your routine moving forward.',
    details: ['Track today’s progress', 'Review recently completed doses'],
  },
];

export default function Intro({ onComplete }: IntroProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const goToSlide = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: index * track.clientWidth, behavior: 'smooth' });
    setActiveIndex(index);
  };

  const updateActiveSlide = (event: UIEvent<HTMLDivElement>) => {
    const track = event.currentTarget;
    if (track.clientWidth === 0) return;
    setActiveIndex(Math.round(track.scrollLeft / track.clientWidth));
  };

  return (
    <main className="intro-page">
      <section className="intro-shell" aria-label="Introduction to MedNotify">
        <header className="intro-header">
          <div className="brand intro-brand">
            <span className="brand-mark">+</span>
            <span>med<span>notify</span></span>
          </div>
          <button type="button" className="intro-skip" onClick={onComplete}>Skip intro</button>
        </header>

        <div
          ref={trackRef}
          className="intro-track"
          onScroll={updateActiveSlide}
          aria-label="Swipe left to learn about MedNotify"
        >
          {slides.map((slide, index) => (
            <article className="intro-slide" key={slide.eyebrow} aria-label={`Introduction ${index + 1} of ${slides.length}`}>
              <div className="intro-art">
                <span className="intro-icon">{slide.icon}</span>
                <span className="intro-orbit intro-orbit-one" />
                <span className="intro-orbit intro-orbit-two" />
              </div>
              <p className="eyebrow">{slide.eyebrow}</p>
              <h1>{slide.title}</h1>
              <p className="intro-description">{slide.description}</p>
              <ul className="intro-details">
                {slide.details.map((detail) => <li key={detail}>{detail}</li>)}
              </ul>
            </article>
          ))}
        </div>

        <footer className="intro-footer">
          <div className="intro-pagination" aria-label={`Slide ${activeIndex + 1} of ${slides.length}`}>
            {slides.map((slide, index) => (
              <button
                key={slide.eyebrow}
                type="button"
                className={`intro-dot${index === activeIndex ? ' active' : ''}`}
                aria-label={`Go to introduction ${index + 1}`}
                aria-current={index === activeIndex ? 'step' : undefined}
                onClick={() => goToSlide(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className="primary-button intro-next"
            onClick={() => activeIndex === slides.length - 1 ? onComplete() : goToSlide(activeIndex + 1)}
          >
            {activeIndex === slides.length - 1 ? 'Continue to sign in' : 'Next'}
            <span>→</span>
          </button>
        </footer>
        <p className="intro-safety">For personal tracking only. Follow your healthcare provider’s instructions.</p>
      </section>
    </main>
  );
}
