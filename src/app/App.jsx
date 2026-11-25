import { useEffect } from 'react';
import ComingSoonPage from '../pages/ComingSoonPage.jsx';
import WeddingExperience from './WeddingExperience.jsx';

export default function App() {
  const preview = new URLSearchParams(window.location.search).get('preview');
  const isPreview = preview === 'garden' || preview === 'cover';

  useEffect(() => {
    document.title = isPreview
      ? '이승훈 · 이지은 청첩장 미리보기'
      : '모바일 청첩장을 준비하고 있습니다';
  }, [isPreview]);

  return isPreview ? <WeddingExperience /> : <ComingSoonPage />;
}
