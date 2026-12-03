import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

vi.mock('../test-3d/test-3d', () => ({
  DEFAULT_MODEL_URL: '/Auscultation_Torso_v1.glb',
  Torso3DViewer: class MockTorso3DViewer {
    registerButtonElement = vi.fn();
    selectAuscultationPoint = vi.fn();
    destroy = vi.fn();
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
      /Cardiac Auscultation Trainer/i,
    );
  });

  it('navigates to Audio Tuner on nav link click', () => {
    render(<App />);
    const tunerNavBtn = screen.getByTestId('nav-tuner');
    fireEvent.click(tunerNavBtn);

    expect(screen.getByRole('heading', { name: /Audio Filter & Sound Tuner/i })).toBeDefined();

    const mainNavBtn = screen.getByTestId('nav-main');
    fireEvent.click(mainNavBtn);

    expect(screen.getByText(/Choose a module below to begin/i)).toBeDefined();
  });

  it('navigates to 3D Model while keeping the shared navbar', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('nav-3d'));

    expect(screen.getByTestId('torso-3d-page')).toBeDefined();
    expect(screen.getByTestId('nav-main')).toBeDefined();
    expect(screen.getByTestId('nav-tuner')).toBeDefined();
    expect(screen.getByTestId('nav-quiz')).toBeDefined();
    expect(screen.getByTestId('nav-builder')).toBeDefined();

    fireEvent.click(screen.getByTestId('nav-main'));
    expect(screen.getByText(/Choose a module below to begin/i)).toBeDefined();
  });
});
