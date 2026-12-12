import { useEffect } from 'react';
import ComingSoonPage from '../pages/ComingSoonPage.jsx';
import WeddingExperience from './WeddingExperience.jsx';
import { invitationSharing } from '../../config/sharing.js';

export default function App() {
  const preview = new URLSearchParams(window.location.search).get('preview');
  const isPreview = import.meta.env.MODE !== 'rollback' && (preview === 'garden' || preview === 'cover');
  const isPublicInvitation = import.meta.env.MODE === 'invitation';

  useEffect(() => {
    document.title = isPublicInvitation ? invitationSharing.title : isPreview
      ? '이승훈 · 이지은 청첩장 미리보기'
      : '모바일 청첩장을 준비하고 있습니다';
  }, [isPreview, isPublicInvitation]);

  return isPublicInvitation || isPreview ? <WeddingExperience /> : <ComingSoonPage />;
}
