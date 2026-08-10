import { useEffect } from 'react';

/**
 * Replicates the scroll progress bar from main.js.
 * Updates the width of the .scroll-progress element based on scroll position.
 */
export default function useScrollProgress(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        const progress = (window.scrollY / totalHeight) * 100;
        el.style.width = `${progress}%`;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [ref]);
}
