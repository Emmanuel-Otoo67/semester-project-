import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider, ThemeToggleButton } from './ThemeProvider';

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('LibTrack theme preference', () => {
  it('defaults to dark mode and switches to light mode', () => {
    render(<ThemeProvider><ThemeToggleButton /></ThemeProvider>);
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeTruthy();
  });

  it('restores and persists the selected mode', () => {
    localStorage.setItem('libtrack.theme', 'light');
    const { unmount } = render(<ThemeProvider><ThemeToggleButton /></ThemeProvider>);
    expect(document.documentElement.dataset.theme).toBe('light');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(localStorage.getItem('libtrack.theme')).toBe('dark');
    unmount();
  });
});
