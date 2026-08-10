import { useEffect } from 'react';

/**
 * Replicates the navbar scroll behavior from main.js:
 * - Adds .active class 100ms after mount (for entrance animation)
 * - Toggles .scrolled class when scrollY > 50 (glassmorphic navbar)
 * - skipScrollToggle: if true, navbar starts with .scrolled and never removes it
 *   (used on servicios.html where navbar is always scrolled)
 */
export default function useScrollNavbar(navRef, { skipScrollToggle = false } = {}) {
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    // Slight delay for entrance animation, matching original setTimeout(100)
    const activateTimer = setTimeout(() => {
      nav.classList.add('active');
    }, 100);

    if (skipScrollToggle) {
      nav.classList.add('scrolled');
      return () => clearTimeout(activateTimer);
    }

    const handleScroll = () => {
      if (window.scrollY > 50) {
        nav.classList.add('scrolled');
      } else {
        nav.classList.remove('scrolled');
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      clearTimeout(activateTimer);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [navRef, skipScrollToggle]);
}
