import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HomePage from './HomePage';

type ObserverRecord = { callback: IntersectionObserverCallback; observed: Element[] };
const observers: ObserverRecord[] = [];
class TestIntersectionObserver {
  private record: ObserverRecord;
  constructor(callback: IntersectionObserverCallback) { this.record = { callback, observed: [] }; observers.push(this.record); }
  observe(target: Element) { this.record.observed.push(target); }
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}
function renderHome() { return render(<MemoryRouter><HomePage /></MemoryRouter>); }

describe('LibTrack welcome page', () => {
  beforeEach(() => {
    observers.length = 0;
    vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it('explains the real library workflow and links to support', () => {
    renderHome();
    expect(screen.getByRole('heading', { name: /From the library door to the loan desk/i })).toBeTruthy();
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' });
    for (const section of ['Home', 'Features', 'How it works', 'About', 'FAQ', 'Contact']) {
      expect(within(navigation).getByRole('link', { name: section })).toBeTruthy();
    }
    expect(within(navigation).getByRole('link', { name: 'How it works' }).getAttribute('href')).toBe('#how-it-works');
    expect(within(navigation).getByRole('link', { name: 'Support' }).getAttribute('href')).toBe('/support');
    expect(screen.getByText(/handwritten lists, sign-out sheets/i)).toBeTruthy();
    expect(screen.getByText(/Emmanuel Otoo/i)).toBeTruthy();
    for (const heading of ['Students create accounts', 'Staff prepare books', 'Students record library visits', 'Staff lend and receive books']) {
      expect(screen.getByRole('heading', { name: heading })).toBeTruthy();
    }
    expect(within(navigation).getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/sign-in');
  });

  it('keeps the dashboard preview free of fabricated metric values', () => {
    renderHome();
    expect(screen.getByRole('img', { name: 'LibTrack dashboard preview' }).textContent).not.toMatch(/\b\d+\b/);
  });

  it('opens and closes the mobile navigation with its button and link selection', () => {
    renderHome();
    const menu = screen.getByRole('button', { name: 'Open navigation' });
    fireEvent.click(menu);
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: 'Features' }));
    expect(menu.getAttribute('aria-expanded')).toBe('false');
  });
});
