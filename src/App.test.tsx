import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

vi.mock('../test-3d/test-3d', () => ({
  DEFAULT_MODEL_URL: '/Auscultation_Torso_v1.glb',
  Torso3DViewer: class MockTorso3DViewer {
    registerButtonElement = vi.fn();
    selectAuscultationPoint = vi.fn();
    destroy = vi.fn();
    toggleDarkMode = vi.fn(() => false);
  },
}));

describe('App', () => {
  afterEach(() => {
    cleanup();
    window.history.pushState({}, '', '/');
  });

  it('renders the heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Learn to hear the heart/i,
    );
  });

  it('reaches the audio tuner through Instructor tools', () => {
    render(<App />);
    expect(screen.queryByTestId('nav-tuner')).toBeNull();

    fireEvent.click(screen.getByTestId('nav-instructor'));
    fireEvent.click(screen.getByTestId('nav-tuner'));
    expect(screen.getByRole('heading', { name: /Audio Filter & Sound Tuner/i })).toBeDefined();
    expect(screen.getByTestId('nav-tuner').getAttribute('aria-current')).toBe('page');

    fireEvent.click(screen.getByTestId('nav-main'));
    expect(screen.getByRole('heading', { name: /Learn to hear the heart/i })).toBeDefined();
  });

  it('keeps the student sections and theme switch in the header on the 3D page', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('nav-3d'));

    expect(screen.getByTestId('torso-3d-page')).toBeDefined();
    expect(screen.getByTestId('nav-3d').getAttribute('aria-current')).toBe('page');
    expect(screen.getByTestId('nav-quiz')).toBeDefined();
    expect(screen.getByTestId('nav-instructor')).toBeDefined();
    expect(screen.getByRole('group', { name: 'Theme' })).toBeDefined();

    fireEvent.click(screen.getByTestId('nav-main'));
    expect(screen.getByRole('heading', { name: /Learn to hear the heart/i })).toBeDefined();
  });

  it('shows the staff tools only in the instructor area', () => {
    render(<App />);
    expect(screen.queryByRole('navigation', { name: 'Instructor tools' })).toBeNull();

    fireEvent.click(screen.getByTestId('nav-instructor'));
    expect(screen.getByRole('navigation', { name: 'Instructor tools' })).toBeDefined();
    expect(screen.getByTestId('nav-builder').getAttribute('aria-current')).toBe('page');
  });

  it('navigates from the phone tab bar', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('tab-quiz'));
    expect(screen.getByTestId('tab-quiz').getAttribute('aria-current')).toBe('page');
    expect(screen.getByTestId('nav-quiz').getAttribute('aria-current')).toBe('page');

    fireEvent.click(screen.getByTestId('tab-home'));
    expect(screen.getByRole('heading', { name: /Learn to hear the heart/i })).toBeDefined();
  });

  it('links each section to its real address so it can open in a new tab', () => {
    render(<App />);
    expect(screen.getByTestId('nav-quiz').getAttribute('href')).toBe('/quiz');
    expect(screen.getByTestId('tab-listen').getAttribute('href')).toBe('/3d');
  });

  it('hides the header section links below the md breakpoint so the phone header fits', () => {
    render(<App />);
    // The tab bar takes over on phones; a display class on these would undo `hidden`.
    for (const id of ['nav-main', 'nav-3d', 'nav-quiz']) {
      expect(screen.getByTestId(id).closest('nav')?.className).toMatch(/(^|\s)hidden(\s|$)/);
    }
    const instructor = screen.getByTestId('nav-instructor').className.split(/\s+/);
    expect(instructor).toContain('hidden');
    expect(instructor).not.toContain('inline-flex');
  });
});
