import { lazy, Suspense, useEffect } from 'react';
import ComingSoonPage from '../pages/ComingSoonPage.jsx';
import WeddingLoading from '../components/wedding/loading/WeddingLoading.jsx';
import loadWeddingPage, { INTRO_DELAY_MS } from './loadWeddingPage.js';

const WeddingPage = lazy(loadWeddingPage);

export default function App() {
  const preview = new URLSearchParams(window.location.search).get('preview');
  const isPreview = preview === 'garden' || preview === 'cover';

  useEffect(() => {
    document.title = isPreview
      ? '이승훈 · 이지은 청첩장 미리보기'
      : '모바일 청첩장을 준비하고 있습니다';
  }, [isPreview]);

  return isPreview
    ? <Suspense fallback={<WeddingLoading delay={INTRO_DELAY_MS} />}><WeddingPage /></Suspense>
    : <ComingSoonPage />;
}
