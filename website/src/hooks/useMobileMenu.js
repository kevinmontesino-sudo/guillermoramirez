import { useState, useCallback } from 'react';

/**
 * Replicates the mobile menu toggle logic from main.js:
 * - Toggles .active on the menu button and overlay
 * - Locks/unlocks body scroll (overflow: hidden)
 */
export default function useMobileMenu() {
  const [isOpen, setIsOpen] = useState(false);

  const toggleMenu = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      document.body.style.overflow = next ? 'hidden' : '';
      return next;
    });
  }, []);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
    document.body.style.overflow = '';
  }, []);

  return { isOpen, toggleMenu, closeMenu };
}
