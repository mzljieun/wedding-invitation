import { useEffect, useState } from 'react';
import coverPhoto from './assets/cover-pearl.jpg';
import gardenPhoto from './assets/cover-garden.jpg';
import './cover.css';

export default function Cover({ variant = 'pearl' }) {
  const isGarden = variant === 'garden';
  const [showHint, setShowHint] = useState(true);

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
    <header className={`wedding-cover${isGarden ? ' wedding-cover--garden' : ''}`}>
      {!isGarden && <div className="wedding-cover__masthead">
        <p className="wedding-cover__label">2027. 03. 06.</p>
        <h1>이승훈 <span>·</span> 이지은</h1>
      </div>}
      <div className={`wedding-cover__poster${isGarden ? ' wedding-cover__poster--garden' : ''}`}>
        <img src={isGarden ? gardenPhoto : coverPhoto} width="1200" height="1800" fetchPriority="high"
          alt={isGarden ? '초록 잎과 벽돌 담장 사이에서 함께 웃는 승훈과 지은' : '부케를 들고 나란히 웃는 승훈과 흰 드레스를 입은 지은'} />
        {isGarden && (
          <div className="wedding-cover__editorial">
            <time className="wedding-cover__eyebrow" dateTime="2027-03-06"
              aria-label="2027년 3월 6일">
              2027. 03. 06. SAT
            </time>
            <p className="wedding-cover__editorial-title">Our Wedding Day</p>
            <div className="wedding-cover__editorial-signature">
              <h1>이승훈 <span>&amp;</span> 이지은</h1>
            </div>
          </div>
        )}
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
          <time dateTime="2027-03-06T13:00:00+09:00">2027년 3월 6일 토요일 오후 1시</time>
        </p>
        <p className="wedding-cover__venue">더 화이트 베일 4층 W Hall</p>
      </div>
    </header>
  );
}
