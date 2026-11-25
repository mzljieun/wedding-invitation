import './coming-soon.css';

export default function ComingSoonPage() {
  return (
    <main className="invitation">
      <p className="eyebrow">A LITTLE NOTE FOR YOU</p>

      <div className="illustration" aria-hidden="true">
        <svg viewBox="0 0 260 280" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M40 257V111a90 90 0 0 1 180 0v146" stroke="#deded0" />
          <path d="M55 257V113a75 75 0 0 1 150 0v144" stroke="#e9e7dc" />
          <ellipse cx="130" cy="253" rx="72" ry="6" fill="#ebe7dc" opacity=".6" />
          <path d="M126 239c9-42 15-86 8-138M130 204c-16-24-30-43-46-57M134 174c17-17 31-36 40-54M133 137c-12-13-22-27-25-42" stroke="#7d8c72" strokeWidth="2" strokeLinecap="round" />
          <path d="M128 206c-26-2-37-16-38-34 21 1 34 12 38 34Z" fill="#9ba78c" />
          <path d="M134 181c25-1 39-15 41-34-23 1-35 16-41 34Z" fill="#b0baa0" />
          <path d="M133 150c-19-3-29-16-29-29 17 2 26 13 29 29Z" fill="#bac2a9" />
          <path d="M133 120c14-7 21-20 18-34-13 7-20 19-18 34Z" fill="#9ba78c" />
          <g fill="#eee3d5" stroke="#cfbba2" strokeWidth=".7">
            <ellipse cx="133" cy="78" rx="12" ry="20" transform="rotate(-13 133 78)" />
            <ellipse cx="116" cy="87" rx="12" ry="20" transform="rotate(-58 116 87)" />
            <ellipse cx="119" cy="104" rx="12" ry="20" transform="rotate(-112 119 104)" />
            <ellipse cx="139" cy="106" rx="12" ry="20" transform="rotate(137 139 106)" />
            <ellipse cx="150" cy="88" rx="12" ry="20" transform="rotate(66 150 88)" />
          </g>
          <circle cx="133" cy="94" r="8" fill="#c2ad83" />
          <g fill="#f1e9df" stroke="#d3c3b0" strokeWidth=".7">
            <ellipse cx="80" cy="130" rx="8" ry="13" transform="rotate(-22 80 130)" />
            <ellipse cx="70" cy="140" rx="8" ry="13" transform="rotate(-85 70 140)" />
            <ellipse cx="80" cy="149" rx="8" ry="13" transform="rotate(-150 80 149)" />
            <ellipse cx="92" cy="141" rx="8" ry="13" transform="rotate(80 92 141)" />
          </g>
          <circle cx="81" cy="140" r="5" fill="#c6b38c" />
          <path d="M171 124c-10-8-10-17-5-24 9 1 13 9 5 24Z" fill="#e4d5c5" stroke="#cbb79e" strokeWidth=".7" />
          <path d="M171 124c-1-13 5-19 13-20 4 8 0 16-13 20Z" fill="#f0e6da" stroke="#cbb79e" strokeWidth=".7" />
          <path d="m112 226 27 4m-25-10 25 5" stroke="#c3ae91" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      <p className="prelude">소중한 분들께 전할</p>
      <h1>모바일 청첩장을<br />준비하고 있습니다</h1>
      <span className="divider" aria-hidden="true"></span>
      <p className="message">설레는 마음을 정성껏 담아<br />이곳에서 인사드릴게요.<br /><span>조금만 기다려 주세요.</span></p>
      <p className="signature">With love,</p>
      <footer>우리의 새로운 시작, 함께해 주세요</footer>
    </main>
  );
}
