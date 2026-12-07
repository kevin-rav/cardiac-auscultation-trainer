import { useEffect, useSyncExternalStore } from 'react';
import { resolveDark, useThemeStore } from '../../store';

const DARK_QUERY = '(prefers-color-scheme: dark)';

// jsdom and very old browsers have no matchMedia; treat them as light.
const getMedia = (): MediaQueryList | null =>
  typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null;

function subscribeToDevice(onChange: () => void): () => void {
  const media = getMedia();
  media?.addEventListener('change', onChange);
  return () => {
    media?.removeEventListener('change', onChange);
  };
}

const deviceIsDark = (): boolean => getMedia()?.matches ?? false;

/** Whether the page is dark right now: the chosen theme, or the device's when set to match it. */
export function useIsDark(): boolean {
  const preference = useThemeStore((s) => s.preference);
  const systemDark = useSyncExternalStore(subscribeToDevice, deviceIsDark, () => false);
  return resolveDark(preference, systemDark);
}

/** Keeps the `dark` class on <html> in step with the chosen theme and the device. */
export function useApplyTheme(): void {
  const dark = useIsDark();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
}
