import { useEffect } from 'react';

/**
 * Replicates the IntersectionObserver reveal system from main.js.
 * Observes all .reveal-mask and .reveal-image elements, adds .active when 10% visible.
 * Unobserves after activation (one-shot reveal, identical to original behavior).
 */
export default function useRevealObserver(deps = []) {
  useEffect(() => {
    const revealElements = document.querySelectorAll('.reveal-mask, .reveal-image');

    const revealOptions = {
      threshold: 0.1,
      rootMargin: '0px 0px -100px 0px',
    };

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
          observer.unobserve(entry.target);
        }
      });
    }, revealOptions);

    revealElements.forEach((el) => revealObserver.observe(el));

    return () => {
      revealObserver.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
