import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** localStorage key that holds the chosen theme. index.html reads it before first paint. */
export const THEME_STORAGE_KEY = 'cardiac-trainer-theme';

export const ThemePreferenceSchema = z.enum(['light', 'dark', 'system']);
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>;

export interface ThemeState {
  /** What the person picked. "system" follows the device's light or dark setting. */
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

/** Whether the page should be dark, given the preference and the device setting. */
export function resolveDark(preference: ThemePreference, systemPrefersDark: boolean): boolean {
  return preference === 'dark' || (preference === 'system' && systemPrefersDark);
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      preference: 'system',
      setPreference: (preference) => {
        set({ preference });
      },
    }),
    {
      name: THEME_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ preference: state.preference }),
      merge: (persisted, current) => {
        const parsed = z.object({ preference: ThemePreferenceSchema }).safeParse(persisted);
        return parsed.success ? { ...current, preference: parsed.data.preference } : current;
      },
    },
  ),
);
