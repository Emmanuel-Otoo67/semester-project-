import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SupportPage from './SupportPage';
import { apiFetch } from '../api/http';

vi.mock('../api/http', () => ({ apiFetch: vi.fn() }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });
function renderSupport() { return render(<MemoryRouter initialEntries={['/support']}><SupportPage /></MemoryRouter>); }

function fillForm() {
  fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ama Mensah' } });
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ama@example.com' } });
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Catalogue question' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'I need help with my account.' } });
}

describe('Support page', () => {
  it('renders required fields and validates an invalid email before sending', async () => {
    renderSupport();
    expect(document.querySelector('#support-website')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ama' } });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'not-an-email' } });
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Help' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Please help.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findByText(/enter a valid email/i)).toBeTruthy();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('submits to public endpoint and confirms successful delivery', async () => {
    vi.mocked(apiFetch).mockResolvedValue({ accepted: true });
    renderSupport();
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/api/v1/public/support', expect.objectContaining({ method: 'POST' })));
    expect((await screen.findByRole('status')).textContent).toMatch(/sent to LibTrack support/i);
  });

  it('disables the submit button while sending', async () => {
    let resolveRequest!: (value: { accepted: boolean }) => void;
    vi.mocked(apiFetch).mockReturnValue(new Promise(resolve => { resolveRequest = resolve; }));
    renderSupport();
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(screen.getByRole('button', { name: /sending/i }).hasAttribute('disabled')).toBe(true);
    resolveRequest({ accepted: true });
  });

  it('keeps entered values when the request fails so the visitor can retry', async () => {
    vi.mocked(apiFetch).mockRejectedValue(new Error('Try again later.'));
    renderSupport();
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Try again later.');
    expect((screen.getByLabelText('Your name') as HTMLInputElement).value).toBe('Ama Mensah');
  });
});
