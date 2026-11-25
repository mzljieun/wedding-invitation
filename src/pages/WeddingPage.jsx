import { useRef } from 'react';
import useScrollReveal from '../hooks/useScrollReveal.js';
import Cover from '../components/wedding/cover/Cover.jsx';
import Invitation from '../components/wedding/invitation/Invitation.jsx';
import WeddingSchedule from '../components/wedding/schedule/WeddingSchedule.jsx';
import WeddingGallery from '../components/wedding/gallery/WeddingGallery.jsx';
import WeddingLocation from '../components/wedding/location/WeddingLocation.jsx';
import WeddingGifts from '../components/wedding/gifts/WeddingGifts.jsx';
import WeddingFooter from '../components/wedding/footer/WeddingFooter.jsx';
import '../styles/wedding.css';

export default function WeddingPage({ onCoverReady, revealed }) {
  const container = useRef(null);
  useScrollReveal(container, revealed);
  return (
    <main className="wedding-preview" ref={container}>
      <Cover onReady={onCoverReady} />
      <Invitation />
      <WeddingSchedule />
      <WeddingGallery />
      <WeddingLocation />
      <WeddingGifts />
      <WeddingFooter />
    </main>
  );
}
