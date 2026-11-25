import { useEffect, useState } from 'react';
import { couple } from '../../../data/wedding.js';
import './loading.css';

export default function WeddingLoading({ delay }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <main className="wedding-loading" aria-busy="true">
      <p className="wedding-loading__status" role="status">청첩장을 불러오고 있어요.</p>
      {visible && (
        <div className="wedding-loading__content" aria-hidden="true">
          <p className="wedding-loading__names">
            <span>{couple.groom.shortName}</span>
            <i>&amp;</i>
            <span>{couple.bride.shortName}</span>
          </p>
          <span className="wedding-loading__line" />
          <p className="wedding-loading__caption" lang="en">OUR WEDDING DAY</p>
        </div>
      )}
    </main>
  );
}
