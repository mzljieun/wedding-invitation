import { useRef } from 'react';
import useScrollReveal from './useScrollReveal.js';
import Cover from './Cover.jsx';
import Invitation from './Invitation.jsx';
import WeddingSchedule from './WeddingSchedule.jsx';
import WeddingGallery from './WeddingGallery.jsx';
import WeddingLocation from './WeddingLocation.jsx';
import WeddingGifts from './WeddingGifts.jsx';
import WeddingFooter from './WeddingFooter.jsx';
import './wedding-theme.css';

export default function WeddingPreview({ variant = 'pearl' }) {
  const container = useRef(null);
  useScrollReveal(container, variant === 'garden');
  return (
    <main className="wedding-preview" ref={container}>
      <Cover variant={variant} />
      <Invitation />
      <WeddingSchedule />
      <WeddingGallery />
      <WeddingLocation />
      <WeddingGifts />
      <WeddingFooter />
    </main>
  );
}
