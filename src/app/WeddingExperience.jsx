import { lazy, Suspense, useCallback, useState } from 'react';
import { preload } from 'react-dom';
import gardenPhoto from '../assets/images/cover-garden.jpg';
import WeddingLoading from '../components/wedding/loading/WeddingLoading.jsx';
import useIntroTransition from '../hooks/useIntroTransition.js';
import './experience.css';

const WeddingPage = lazy(() => import('../pages/WeddingPage.jsx'));

export default function WeddingExperience({ galleryApi, detailsApi }) {
  preload(gardenPhoto, { as: 'image', fetchPriority: 'high' });
  const [coverReady, setCoverReady] = useState(false);
  const onCoverReady = useCallback(() => setCoverReady(true), []);
  const phase = useIntroTransition(coverReady);
  const complete = phase === 'complete';
  const revealing = phase === 'exiting' || complete;

  return (
    <div className="wedding-experience">
      <div className={`wedding-experience__page${revealing ? ' is-revealed' : ''}`}
        inert={!complete} aria-hidden={!complete}>
        <Suspense fallback={null}>
          <WeddingPage onCoverReady={onCoverReady} revealed={complete}
            galleryApi={galleryApi} detailsApi={detailsApi} />
        </Suspense>
      </div>
      {!complete && <WeddingLoading visible leaving={phase === 'exiting'} />}
    </div>
  );
}
