import { createRoot } from 'react-dom/client';
import ComingSoon from './ComingSoon.jsx';

const root = createRoot(document.getElementById('root'));

const preview = new URLSearchParams(window.location.search).get('preview');
const isPreview = preview === 'cover' || preview === 'garden';

if (isPreview) {
  import('./WeddingPreview.jsx').then(({ default: WeddingPreview }) => {
    document.title = '이승훈 · 이지은 청첩장 미리보기';
    root.render(<WeddingPreview variant={preview === 'garden' ? 'garden' : 'pearl'} />);
  });
} else {
  root.render(<ComingSoon />);
}