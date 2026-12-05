import { useEffect } from 'react';
import { resolveDark, useThemeStore } from '../../store';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Keeps the `dark` class on <html> in step with the chosen theme. With
 * "system", it also follows the device when its light or dark setting changes.
 */
export function useApplyTheme(): void {
  const preference = useThemeStore((s) => s.preference);

  useEffect(() => {
    // jsdom and very old browsers have no matchMedia; treat them as light.
    const media = typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null;
    const apply = () => {
      document.documentElement.classList.toggle(
        'dark',
        resolveDark(preference, media?.matches ?? false),
      );
    };

    apply();
    if (preference !== 'system' || !media) return;
    media.addEventListener('change', apply);
    return () => {
      media.removeEventListener('change', apply);
    };
  }, [preference]);
}
