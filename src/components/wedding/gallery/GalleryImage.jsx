import { useEffect, useRef, useState } from 'react';

export default function GalleryImage({ src, alt, thumbnail = false, landscape, onOpen }) {
  const frame = useRef(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [nearby, setNearby] = useState(!thumbnail);

  useEffect(() => {
    if (!thumbnail || !('IntersectionObserver' in window)) { setNearby(true); return; }
    const observer = new window.IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setNearby(true); observer.disconnect(); }
    }, { rootMargin: '200px' });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [thumbnail]);

  useEffect(() => {
    if (!nearby || status !== 'loading') return;
    const timer = setTimeout(() => setStatus('error'), 8000);
    return () => clearTimeout(timer);
  }, [nearby, status, attempt]);

  function retry() { setStatus('loading'); setAttempt(value => value + 1); }

  const image = <>
    <img key={attempt} className={landscape ? 'wedding-gallery__landscape' : undefined}
      src={src} alt={thumbnail ? '' : alt} loading={thumbnail ? 'lazy' : 'eager'}
      draggable={false} hidden={status === 'error'}
      onLoad={() => setStatus('loaded')} onError={() => setStatus('error')} />
    {status === 'loading' && <span className="wedding-gallery__image-note" role="status">사진을 불러오고 있어요.</span>}
  </>;

  if (thumbnail) return (
    <button ref={frame} type="button" className="wedding-gallery__image" data-state={status}
      aria-label={status === 'error' ? `${alt} 다시 불러오기` : `${alt} 크게 보기`}
      aria-disabled={status === 'loading' || undefined}
      onClick={event => {
        if (status === 'error') retry();
        else if (status === 'loaded') onOpen(event.currentTarget);
      }}>
      {image}
      {status === 'error' && <span className="wedding-gallery__image-note">사진을 불러오지 못했어요.<br /><span className="wedding-gallery__retry-label">다시 불러오기</span></span>}
    </button>
  );

  return <div ref={frame} className="wedding-gallery__full-image" data-state={status}>
    {image}
    {status === 'error' && <div className="wedding-gallery__image-note" role="status">
      <p>사진을 불러오지 못했어요.</p>
      <button type="button" className="wedding-gallery__retry" onClick={retry}>다시 불러오기</button>
    </div>}
  </div>;
}
