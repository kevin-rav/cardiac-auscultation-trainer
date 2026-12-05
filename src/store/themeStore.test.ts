import { beforeEach, describe, expect, it } from 'vitest';
import { resolveDark, THEME_STORAGE_KEY, useThemeStore } from './themeStore';

describe('themeStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState({ preference: 'system' });
  });

  it.each([
    ['light', false, false],
    ['light', true, false],
    ['dark', false, true],
    ['system', false, false],
    ['system', true, true],
  ] as const)('resolveDark(%s, device dark %s) is %s', (preference, systemDark, expected) => {
    expect(resolveDark(preference, systemDark)).toBe(expected);
  });

  it('defaults to following the device', () => {
    expect(useThemeStore.getState().preference).toBe('system');
  });

  it('saves the preference where index.html reads it', () => {
    useThemeStore.getState().setPreference('dark');
    const saved = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? '{}') as {
      state?: { preference?: string };
    };
    expect(saved.state?.preference).toBe('dark');
  });

  it('ignores a saved preference it does not recognize', async () => {
    localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ state: { preference: 'sepia' }, version: 1 }),
    );
    await useThemeStore.persist.rehydrate();
    expect(useThemeStore.getState().preference).toBe('system');
  });
});
