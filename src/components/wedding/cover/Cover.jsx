import { useEffect, useRef, useState } from 'react';
import gardenPhoto from '../../../assets/images/cover-garden.jpg';
import './cover.css';
import { couple, wedding } from '../../../data/wedding.js';

export default function Cover({ onReady }) {
  const photo = useRef(null);
  const [showHint, setShowHint] = useState(true);

  useEffect(() => {
    const image = photo.current;
    let active = true;
    async function ready() {
      try {
        if (image.naturalWidth && image.decode) await image.decode();
      } catch { /* A decode failure must not leave the intro blocking the page. */ }
      if (active) onReady?.();
    }
    if (image.complete) ready();
    else {
      image.addEventListener('load', ready, { once: true });
      image.addEventListener('error', ready, { once: true });
    }
    return () => {
      active = false;
      image.removeEventListener('load', ready);
      image.removeEventListener('error', ready);
    };
  }, [onReady]);

  useEffect(() => {
    function hideAfterScroll() {
      if (window.scrollY <= 12) return;
      setShowHint(false);
      window.removeEventListener('scroll', hideAfterScroll);
    }

    window.addEventListener('scroll', hideAfterScroll, { passive: true });
    hideAfterScroll();
    return () => window.removeEventListener('scroll', hideAfterScroll);
  }, []);

  return (
    <header className="wedding-cover">
      <div className="wedding-cover__poster">
        <img ref={photo} src={gardenPhoto} width="1200" height="1800" fetchPriority="high"
          alt="초록 잎과 벽돌 담장 사이에서 함께 웃는 승훈과 지은" />
        <div className="wedding-cover__editorial">
          <time className="wedding-cover__eyebrow" dateTime={wedding.date}
            aria-label={wedding.dateLabel}>
            {wedding.posterDateLabel}
          </time>
          <p className="wedding-cover__editorial-title">Our Wedding Day</p>
          <div className="wedding-cover__editorial-signature">
            <h1>{couple.groom.name} <span>&amp;</span> {couple.bride.name}</h1>
          </div>
        </div>
        {showHint && (
          <a className="wedding-cover__scroll" href="#invitation-title"
            aria-label="아래로 내려 초대 문구 보기">
            <span>아래로 보기</span>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </a>
        )}
      </div>
      <div className="wedding-cover__details">
        <p className="wedding-cover__date">
          <time dateTime={wedding.dateTime}>{wedding.dateLabel}</time>
        </p>
        <p className="wedding-cover__venue">{wedding.venue}</p>
      </div>
    </header>
  );
}
