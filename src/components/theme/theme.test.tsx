import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useThemeStore } from '../../store';
import { ThemeToggle } from './ThemeToggle';
import { useApplyTheme } from './useApplyTheme';

function Harness() {
  useApplyTheme();
  return <ThemeToggle />;
}

/** A controllable stand-in for the device's prefers-color-scheme setting. */
function mockDeviceTheme(dark: boolean) {
  const listeners = new Set<() => void>();
  const media = {
    matches: dark,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => media),
  );
  return {
    setDark(value: boolean) {
      media.matches = value;
      listeners.forEach((fn) => {
        fn();
      });
    },
  };
}

const isDark = () => document.documentElement.classList.contains('dark');

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState({ preference: 'system' });
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('switches the page between light and dark from the toggle', () => {
    mockDeviceTheme(false);
    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Dark theme' }));
    expect(isDark()).toBe(true);
    expect(screen.getByRole('button', { name: 'Dark theme' }).getAttribute('aria-pressed')).toBe(
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Light theme' }));
    expect(isDark()).toBe(false);
  });

  it('follows the device setting, including changes, when set to match it', () => {
    const device = mockDeviceTheme(true);
    render(<Harness />);
    expect(isDark()).toBe(true);

    act(() => {
      device.setDark(false);
    });
    expect(isDark()).toBe(false);
  });

  it('stops following the device once a fixed theme is picked', () => {
    const device = mockDeviceTheme(false);
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Light theme' }));

    act(() => {
      device.setDark(true);
    });
    expect(isDark()).toBe(false);
  });

  it('treats a browser without matchMedia as light', () => {
    vi.stubGlobal('matchMedia', undefined);
    render(<Harness />);
    expect(isDark()).toBe(false);
  });
});
