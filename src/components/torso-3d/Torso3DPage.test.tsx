import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useThemeStore, useTorsoAudioStore } from '@/store';
import { Torso3DPage } from './Torso3DPage';

const selectAuscultationPointMock = vi.fn();
const resetCameraMock = vi.fn();
const clearPinMock = vi.fn();
const destroyMock = vi.fn();
const togglePinDropMock = vi.fn(() => false);
const toggleStethoscopeModeMock = vi.fn(() => false);
const toggleWireframeMock = vi.fn(() => true);
// Mirrors the real viewer: it starts dark and each toggle flips it.
let viewerIsDark = true;
const toggleDarkModeMock = vi.fn(() => (viewerIsDark = !viewerIsDark));

vi.mock('../../../test-3d/test-3d', () => ({
  DEFAULT_MODEL_URL: '/Auscultation_Torso_v1.glb',
  Torso3DViewer: class MockTorso3DViewer {
    registerButtonElement = vi.fn();
    selectAuscultationPoint = selectAuscultationPointMock;
    resetCamera = resetCameraMock;
    clearPin = clearPinMock;
    togglePinDrop = togglePinDropMock;
    toggleStethoscopeMode = toggleStethoscopeModeMock;
    toggleWireframe = toggleWireframeMock;
    toggleAutoRotate = vi.fn(() => true);
    toggleRotationLock = vi.fn(() => true);
    toggleDarkMode = toggleDarkModeMock;
    destroy = destroyMock;
  },
}));

describe('Torso3DPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    viewerIsDark = true;
    useThemeStore.setState({ preference: 'light' });
    useTorsoAudioStore.setState({
      isPlaying: false,
      soundSetId: 'normal-s1-s2',
      bpm: 72,
      volume: 80,
      spatialMetrics: null,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders controls and destroys viewer on unmount', () => {
    const { unmount } = render(<Torso3DPage />);

    expect(screen.getByTestId('torso-3d-page')).toBeDefined();
    expect(screen.getByRole('button', { name: /Auscultate/i })).toBeDefined();

    unmount();
    expect(destroyMock).toHaveBeenCalledOnce();
  });

  it('triggers landmark shortcuts on plain keys but ignores modifier chords like Ctrl+R', () => {
    render(<Torso3DPage />);

    fireEvent.keyDown(window, { key: 'r', ctrlKey: true });
    expect(resetCameraMock).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'c', metaKey: true });
    expect(clearPinMock).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'r' });
    expect(resetCameraMock).toHaveBeenCalledOnce();

    fireEvent.keyDown(window, { key: '2' });
    expect(selectAuscultationPointMock).toHaveBeenCalledWith('pulmonic');
  });

  it('updates condition, BPM, and volume in torso store', () => {
    render(<Torso3DPage />);

    fireEvent.change(screen.getByLabelText(/Condition:/i), {
      target: { value: 'aortic-stenosis' },
    });
    expect(useTorsoAudioStore.getState().soundSetId).toBe('aortic-stenosis');

    fireEvent.change(screen.getByLabelText(/BPM:/i), {
      target: { value: '110' },
    });
    expect(useTorsoAudioStore.getState().bpm).toBe(110);

    fireEvent.change(screen.getByLabelText(/Vol:/i), {
      target: { value: '50' },
    });
    expect(useTorsoAudioStore.getState().volume).toBe(50);
  });

  describe('app theme', () => {
    it('turns the dark-starting viewer light when the app is light', () => {
      render(<Torso3DPage />);
      expect(toggleDarkModeMock).toHaveBeenCalledOnce();
      expect(viewerIsDark).toBe(false);
      expect(screen.getByTestId('torso-3d-page').className).not.toMatch(/(^|\s)dark(\s|$)/);
    });

    it('follows the header theme switch', () => {
      render(<Torso3DPage />);
      act(() => {
        useThemeStore.getState().setPreference('dark');
      });
      expect(viewerIsDark).toBe(true);
      expect(screen.getByTestId('torso-3d-page').className).toMatch(/(^|\s)dark(\s|$)/);
    });

    it('leaves a dark viewer alone when the app is dark', () => {
      useThemeStore.setState({ preference: 'dark' });
      render(<Torso3DPage />);
      expect(toggleDarkModeMock).not.toHaveBeenCalled();
    });

    it('switches the whole app theme from its own dock button', () => {
      render(<Torso3DPage />);
      fireEvent.click(screen.getByRole('button', { name: 'Toggle Theme' }));
      expect(useThemeStore.getState().preference).toBe('dark');
      expect(viewerIsDark).toBe(true);
    });
  });
});
