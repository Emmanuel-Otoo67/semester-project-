import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { BrandLogo } from '../components/BrandLogo';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  RefreshCw,
  UsersRound,
} from 'lucide-react';

const featureAreas = [
  { title: 'Books and copies', detail: 'Add titles, record copy barcodes, edit catalogue details, and check availability.', icon: BookOpen },
  { title: 'Student accounts', detail: 'Students sign up with their details; LibTrack creates the member profile used by staff.', icon: UsersRound },
  { title: 'Entrance attendance', detail: 'Students scan the printed entrance QR from their phone to check in and scan again to check out.', icon: Check },
  { title: 'Loans and returns', detail: 'Staff check out a copy to a student, renew a loan, and record its return and due date.', icon: RefreshCw },
];

export default function HomePage() {
  const [featureCount, setFeatureCount] = useState(0);
  const countRef = useRef<HTMLSpanElement>(null);
  const parallaxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const revealItems = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (reducedMotion || !('IntersectionObserver' in window)) {
      revealItems.forEach(item => item.classList.add('is-visible'));
      setFeatureCount(featureAreas.length);
      return;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          (entry.target as HTMLElement).classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach(item => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = countRef.current;
    if (!element) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !('IntersectionObserver' in window)) {
      setFeatureCount(featureAreas.length);
      return;
    }

    let interval: number | undefined;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      let current = 0;
      interval = window.setInterval(() => {
        current += 1;
        setFeatureCount(current);
        if (current >= featureAreas.length) {
          window.clearInterval(interval);
          observer.disconnect();
        }
      }, 90);
    }, { threshold: 0.6 });
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (interval !== undefined) window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const updateParallax = () => {
      if (parallaxRef.current) {
        parallaxRef.current.style.setProperty('--scroll-shift', `${Math.min(window.scrollY, 500) * 0.08}px`);
      }
    };
    window.addEventListener('scroll', updateParallax, { passive: true });
    return () => window.removeEventListener('scroll', updateParallax);
  }, []);

  return <div className="site-shell">
    <SiteHeader />
    <section className="site-hero" id="home">
      <div className="hero-glow hero-glow-one" aria-hidden="true" />
      <div className="hero-glow hero-glow-two" aria-hidden="true" />
      <div className="hero-orbit hero-orbit-one" aria-hidden="true" />
      <div className="hero-orbit hero-orbit-two" aria-hidden="true" />
      <div className="hero-parallax" ref={parallaxRef} aria-hidden="true" />
      <div className="hero-content">
        <div className="hero-copy" data-reveal>
          <h1>From the library door to the <span>loan desk.</span></h1>
          <p className="hero-description">LibTrack connects student accounts, entrance attendance, book checkouts, renewals, and returns in one library system.</p>
          <div className="hero-actions">
            <Link className="button button-gold" to="/create-account">Create student account <ArrowRight size={17} /></Link>
            <a className="button button-outline" href="#features">Explore features <ArrowDown size={16} /></a>
          </div>
          <div className="hero-proof"><span><Check size={14} /> Students create accounts and track their books</span><span className="proof-divider" /><span>Staff manage the collection, visits, and loans</span></div>
        </div>

        <div className="hero-visual" data-reveal>
          <div className="preview-halo" aria-hidden="true" />
          <DashboardPreview />
          <div className="floating-tag tag-catalog"><span className="floating-icon"><BookOpen size={15} /></span><span>Catalog<small>Collection records</small></span></div>
          <div className="floating-tag tag-circulation"><span className="floating-icon"><RefreshCw size={15} /></span><span>Circulation<small>Daily activity</small></span></div>
          <div className="preview-spark" aria-hidden="true"><span /><span /><span /></div>
        </div>
      </div>

      <div className="hero-bottom-row">
        <div className="hero-count"><strong aria-label="Core LibTrack workflows" ref={countRef}>{featureCount}</strong><span>core library workflows</span></div>
        <span className="bottom-rule" />
        <p>Students · books · attendance · loans</p>
        <a className="scroll-cue" href="#features" aria-label="Scroll to features"><span>Scroll to explore</span><span className="scroll-cue-icon"><ArrowDown size={14} /></span></a>
      </div>
    </section>

    <main>
      <section id="features" className="section section-features">
        <div className="section-heading" data-reveal>
          <p className="section-overline">WHAT LIBTRACK HANDLES</p>
          <h2>Everyday library work, <span>kept together.</span></h2>
          <p>Student accounts, catalogue records, attendance, and book circulation in one shared workspace.</p>
        </div>
        <div className="feature-grid">
          {featureAreas.map(({ title, detail, icon: Icon }, index) => <article className="feature-card" data-reveal key={title} style={{ '--reveal-order': index } as CSSProperties}>
            <div className="feature-icon"><Icon size={19} strokeWidth={1.8} /></div>
            <span className="feature-index">0{index + 1}</span>
            <h3>{title}</h3>
            <p>{detail}</p>
            <span className="feature-arrow" aria-hidden="true"><ArrowUpRight size={16} /></span>
          </article>)}
        </div>
      </section>

      <section id="how-it-works" className="section section-workflow">
        <div className="workflow-heading" data-reveal>
          <p className="section-overline">HOW THE WORKFLOW RUNS</p>
          <h2>From student sign-up <span>to book return.</span></h2>
          <p>Each step updates the same records used by students and library staff.</p>
        </div>
        <div className="workflow-steps">
          <article className="workflow-step" data-reveal><span className="step-number">01</span><div className="workflow-step-copy"><h3>Students create accounts</h3><p>A student enters their index number, name, programme, level, email, and password. LibTrack creates their member profile with the account.</p></div></article>
          <article className="workflow-step" data-reveal><span className="step-number">02</span><div className="workflow-step-copy"><h3>Staff prepare books</h3><p>Staff add titles and copies, assign a barcode to each copy, and check which copies are available.</p></div></article>
          <article className="workflow-step" data-reveal><span className="step-number">03</span><div className="workflow-step-copy"><h3>Students record library visits</h3><p>Students scan the entrance QR posted at the library with their phone. The first scan checks them in; scanning again records checkout.</p></div></article>
          <article className="workflow-step" data-reveal><span className="step-number">04</span><div className="workflow-step-copy"><h3>Staff lend and receive books</h3><p>Staff select the student and book copy, then record checkout, renewal, or return. Students can review due dates and borrowing history in their portal.</p></div></article>
        </div>
      </section>

      <section id="about" className="section section-about">
        <div className="about-heading" data-reveal>
          <p className="section-overline">ABOUT LIBTRACK</p>
          <h2>One library. Shared, up-to-date records.</h2>
        </div>
        <div className="about-copy" data-reveal>
          <p>Library attendance and book circulation are often recorded across handwritten lists, sign-out sheets, and separate notes. These records take time to search and can be difficult to keep current. LibTrack brings student accounts, the catalogue, library visits, loans, and returns into one shared system.</p>
          <p>Students create their own accounts and can review their library activity. Library staff maintain student and book records, process loans and returns, and manage attendance. At the entrance, students use the posted QR code to check in and check out; staff can record a visit manually when a student cannot scan.</p>
          <div className="about-roles" aria-label="LibTrack interfaces"><span>Student portal</span><span>Staff workspace</span><span>Entrance kiosk</span></div>
          <p className="founder-credit">Built for the library community by <strong>Emmanuel Otoo</strong>.</p>
          <a href="#features" className="text-link">Explore the workspace <ArrowRight size={16} /></a>
        </div>
      </section>

      <section id="faq" className="section section-faq">
        <div className="faq-intro" data-reveal><p className="section-overline">HELP AND ACCESS</p><h2>Using LibTrack.</h2><p>How students, staff, and the entrance kiosk fit into the library workflow.</p></div>
        <div className="faq-list" data-reveal>
          <details><summary>What can I manage in LibTrack?<ChevronDown size={17} /></summary><p>The current workspace includes the catalogue, members, loans, holds, audit log, settings, and staff areas.</p></details>
          <details><summary>How do students and staff access LibTrack?<ChevronDown size={17} /></summary><p>Students can create an account from the student sign-up page. Staff sign in with accounts created by library management.</p></details>
          <details><summary>How is a library visit recorded?<ChevronDown size={17} /></summary><p>Students scan the single entrance QR code posted at the library using their phone. Their first scan checks them in and the next scan checks them out. A librarian can record attendance manually for students without a phone.</p></details>
        </div>
      </section>

      <section className="final-cta" data-reveal>
        <div className="cta-glow" aria-hidden="true" />
        <p className="section-overline">STUDENT ACCESS</p>
        <h2>Keep your library activity in view.</h2>
        <p>Create a student account to browse the catalogue, check due dates, review your loans, and see recorded library visits.</p>
        <Link className="button button-gold" to="/create-account">Create student account <ArrowRight size={17} /></Link>
      </section>
    </main>

    <SiteFooter />
  </div>;
}

function DashboardPreview() {
  return <div className="dashboard-preview" role="img" aria-label="LibTrack dashboard preview">
    <div className="preview-sidebar">
      <div className="preview-brand"><BrandLogo className="brand-logo-preview" /></div>
      <small>LIBRARY</small>
      <div className="preview-nav-item selected"><span className="preview-nav-dot" />Overview</div>
      <div className="preview-nav-item"><BookOpen size={13} />Catalog</div>
      <div className="preview-nav-item"><UsersRound size={13} />Members</div>
      <div className="preview-nav-item"><RefreshCw size={13} />Loan desk</div>
      <div className="preview-nav-item"><Bookmark size={13} />Hold queue</div>
      <div className="preview-profile"><span>LD</span><i>Library staff</i></div>
    </div>
    <div className="preview-main">
      <div className="preview-topbar"><span>LIBRARY WORKSPACE</span><span className="preview-avatar">L</span></div>
      <div className="preview-content">
        <div className="preview-heading"><div><small>OVERVIEW</small><h3>Library overview</h3></div><span className="preview-date"><i /> Workspace</span></div>
        <div className="preview-cards">
          <div><span>Catalogue</span><b><i /><i /><i /></b></div>
          <div><span>Members</span><b><i /><i /><i /></b></div>
          <div><span>Circulation</span><b><i /><i /><i /></b></div>
        </div>
        <div className="preview-panel">
          <div className="preview-panel-head"><span>LIBRARY ACTIVITY</span><span>Recent</span></div>
          <div className="preview-activity"><i /><span><b /><small /></span><em /></div>
          <div className="preview-activity"><i /><span><b /><small /></span><em /></div>
          <div className="preview-activity"><i /><span><b /><small /></span><em /></div>
        </div>
      </div>
    </div>
  </div>;
}
