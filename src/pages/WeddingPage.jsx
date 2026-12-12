import { useRef } from 'react';
import useScrollReveal from '../hooks/useScrollReveal.js';
import useFocusInput from '../hooks/useFocusInput.js';
import Cover from '../components/wedding/cover/Cover.jsx';
import Invitation from '../components/wedding/invitation/Invitation.jsx';
import WeddingSchedule from '../components/wedding/schedule/WeddingSchedule.jsx';
import WeddingGallery from '../components/wedding/gallery/WeddingGallery.jsx';
import WeddingLocation from '../components/wedding/location/WeddingLocation.jsx';
import WeddingGifts from '../components/wedding/gifts/WeddingGifts.jsx';
import WeddingFooter from '../components/wedding/footer/WeddingFooter.jsx';
import '../styles/wedding.css';

export default function WeddingPage({ onCoverReady, revealed, galleryApi, detailsApi }) {
  const container = useRef(null);
  const focusInput = useFocusInput();
  useScrollReveal(container, revealed);
  return (
    <main className="wedding-preview" ref={container} data-focus-input={focusInput}>
      <Cover onReady={onCoverReady} />
      <Invitation api={detailsApi} />
      <WeddingSchedule />
      <WeddingGallery api={galleryApi} />
      <WeddingLocation />
      <WeddingGifts api={detailsApi} />
      <WeddingFooter />
    </main>
  );
}
