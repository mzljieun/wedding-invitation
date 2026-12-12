import { useEffect, useRef, useState } from 'react';

const INTRO_MINIMUM_MS = 700;
// Keep this in sync with the loading background fade.
const INTRO_EXIT_MS = 400;

export default function useIntroTransition(ready) {
  const [phase, setPhase] = useState('intro');
  const [reduced, setReduced] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const shownAt = useRef(null);
  if (shownAt.current === null) shownAt.current = performance.now();

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(motion.matches);
    motion.addEventListener('change', update);
    return () => motion.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    let timer;
    if (phase === 'complete') return;

    if (ready && reduced) {
      setPhase('complete');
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
