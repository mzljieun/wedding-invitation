import { useEffect } from 'react';

export default function useScrollReveal(container, enabled = true) {
  useEffect(() => {
    const root = container.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!enabled || !root || motion.matches || !('IntersectionObserver' in window)) return;

    // Observe sections rather than every paragraph, so the reading rhythm stays calm.
    const sections = [...root.children].filter(element =>
      element.matches('section, footer'));
    const show = element => {
      element.dataset.reveal = 'shown';
      observer.unobserve(element);
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) show(entry.target);
      }
    }, { rootMargin: '0px 0px -80px 0px', threshold: 0 });

    for (const section of sections) {
      // Keep anything already on screen (or above it after a reload) readable.
      if (section.getBoundingClientRect().top < window.innerHeight - 80) continue;
      observer.observe(section);
      section.dataset.reveal = 'pending';
    }

    function showAll() {
      sections.forEach(show);
    }
    function onMotionChange(event) {
      if (event.matches) showAll();
    }
    function onFocus(event) {
      const section = event.target.closest('[data-reveal="pending"]');
      if (section && root.contains(section)) show(section);
    }

    motion.addEventListener('change', onMotionChange);
    root.addEventListener('focusin', onFocus);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', onMotionChange);
      root.removeEventListener('focusin', onFocus);
      sections.forEach(section => delete section.dataset.reveal);
    };
  }, [container, enabled]);
}
