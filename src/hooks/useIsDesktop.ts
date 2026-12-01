import { useEffect, useState } from 'react';

/**
 * Matches Tailwind's `md` breakpoint (768px) so heavy 3D WebGL viewports
 * mount automatically on laptop/desktop screens while phones render a
 * fast, touch-first mobile layout by default.
 */
export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(min-width: 768px)').matches;
  });

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const update = () => setIsDesktop(media.matches);
    update();

    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return isDesktop;
}
