import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Mail, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/http';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';

type Values = { name: string; email: string; subject: string; message: string; website: string };
type Field = keyof Omit<Values, 'website'>;
const initialValues: Values = { name: '', email: '', subject: '', message: '', website: '' };

function validate(values: Values): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if (!values.name.trim()) errors.name = 'Enter your name.';
  else if (values.name.length > 120) errors.name = 'Name must be 120 characters or fewer.';
  if (!values.email.trim()) errors.email = 'Enter your email address.';
  else if (values.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  if (!values.subject.trim()) errors.subject = 'Enter a subject.';
  else if (values.subject.includes('\n') || values.subject.includes('\r')) errors.subject = 'Subject must be a single line.';
  else if (values.subject.length > 160) errors.subject = 'Subject must be 160 characters or fewer.';
  if (!values.message.trim()) errors.message = 'Tell us how we can help.';
  else if (values.message.length > 5000) errors.message = 'Message must be 5,000 characters or fewer.';
  return errors;
}

export default function SupportPage() {
  const [values, setValues] = useState<Values>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  function update(field: keyof Values, value: string) {
    setValues(current => ({ ...current, [field]: value }));
    if (field !== 'website' && errors[field]) setErrors(current => ({ ...current, [field]: undefined }));
    setStatus(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    setStatus(null);
    if (Object.keys(nextErrors).length) {
      const firstInvalid = Object.keys(nextErrors)[0];
      document.getElementById(`support-${firstInvalid}`)?.focus();
      return;
    }
    setSending(true);
    try {
      await apiFetch<{ accepted: boolean }>('/api/v1/public/support', {
        method: 'POST',
        body: JSON.stringify({ ...values, name: values.name.trim(), email: values.email.trim(), subject: values.subject.trim(), message: values.message.trim() }),
      });
      setStatus({ type: 'success', text: 'Your message was sent to LibTrack support. Thank you for reaching out.' });
      setValues(initialValues);
    } catch (error) {
      setStatus({ type: 'error', text: error instanceof Error ? error.message : 'We could not send your message. Please try again.' });
    } finally {
      setSending(false);
    }
  }

  return <div className="site-shell support-site-shell">
    <SiteHeader activePage="Support" />
    <main className="support-main">
      <section className="support-intro" aria-labelledby="support-title">
        <span className="support-icon"><Mail size={22} /></span>
        <p className="section-overline">LIBTRACK SUPPORT</p>
        <h1 id="support-title">How can we <span>help?</span></h1>
        <p>Send a message about your LibTrack account or library workflow. Add enough detail for us to understand what you need.</p>
      </section>
      <section className="support-card" aria-label="Contact LibTrack support">
        {status?.type === 'success' ? <div className="support-success" role="status"><span className="support-success-mark">✓</span><h2>Message received</h2><p>{status.text}</p><button className="button button-gold" type="button" onClick={() => setStatus(null)}>Send another message <ArrowRight size={16} /></button></div> : <form noValidate onSubmit={submit}>
          <div className="support-form-heading"><div><h2>Send us a message</h2><p>We’ll reply to the email address you provide.</p></div><span className="support-required-note">All fields required</span></div>
          <div className="support-field-grid">
            <div className="support-field"><label htmlFor="support-name">Your name</label><input id="support-name" name="name" autoComplete="name" maxLength={120} required value={values.name} onChange={event => update('name', event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'support-name-error' : undefined} />{errors.name && <span id="support-name-error" className="support-field-error">{errors.name}</span>}</div>
            <div className="support-field"><label htmlFor="support-email">Email address</label><input id="support-email" name="email" type="email" autoComplete="email" maxLength={254} required value={values.email} onChange={event => update('email', event.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'support-email-error' : undefined} />{errors.email && <span id="support-email-error" className="support-field-error">{errors.email}</span>}</div>
            <div className="support-field support-field-full"><label htmlFor="support-subject">Subject</label><input id="support-subject" name="subject" maxLength={160} required value={values.subject} onChange={event => update('subject', event.target.value)} aria-invalid={Boolean(errors.subject)} aria-describedby={errors.subject ? 'support-subject-error' : undefined} />{errors.subject && <span id="support-subject-error" className="support-field-error">{errors.subject}</span>}</div>
            <div className="support-field support-field-full"><label htmlFor="support-message">Message</label><textarea id="support-message" name="message" rows={6} maxLength={5000} required value={values.message} onChange={event => update('message', event.target.value)} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'support-message-error' : 'support-message-hint'} /><span id="support-message-hint" className="support-hint">Please don’t include passwords or other sensitive account details.</span>{errors.message && <span id="support-message-error" className="support-field-error">{errors.message}</span>}</div>
          </div>
          <div className="support-honeypot" aria-hidden="true"><label htmlFor="support-website">Website</label><input id="support-website" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={event => update('website', event.target.value)} /></div>
          {status?.type === 'error' && <p className="support-status support-status-error" role="alert">{status.text}</p>}
          <div className="support-form-actions"><p>Messages are sent directly to the LibTrack support team.</p><button className="button button-gold support-submit" type="submit" disabled={sending}>{sending ? <>Sending… <span className="support-button-loader" aria-hidden="true" /></> : <>Send message <Send size={16} /></>}</button></div>
        </form>}
      </section>
      <Link to="/" className="support-back-link"><ArrowLeft size={15} /> Back to LibTrack home</Link>
    </main>
    <SiteFooter />
  </div>;
}
