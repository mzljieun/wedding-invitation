import { useEffect, useRef, useState } from 'react';

const INTRO_DELAY_MS = 350;
const INTRO_MINIMUM_MS = 900;
// The loading background fades for 500ms after a 100ms delay.
const INTRO_EXIT_MS = 600;

export default function useIntroTransition(ready) {
  const [phase, setPhase] = useState('waiting');
  const [reduced, setReduced] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const shownAt = useRef(null);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(motion.matches);
    motion.addEventListener('change', update);
    return () => motion.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    let timer;
    if (phase === 'complete') return;

    if (ready && (reduced || phase === 'waiting')) {
      setPhase('complete');
    } else if (phase === 'waiting') {
      timer = setTimeout(() => {
        shownAt.current = performance.now();
        setPhase('intro');
      }, INTRO_DELAY_MS);
    } else if (phase === 'intro' && ready) {
      const remaining = Math.max(0, INTRO_MINIMUM_MS - (performance.now() - shownAt.current));
      timer = setTimeout(() => setPhase('exiting'), remaining);
    } else if (phase === 'exiting') {
      timer = setTimeout(() => setPhase('complete'), INTRO_EXIT_MS);
    }

    return () => clearTimeout(timer);
  }, [ready, reduced, phase]);

  return phase;
}
