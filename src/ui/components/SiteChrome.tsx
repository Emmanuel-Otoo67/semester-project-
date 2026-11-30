import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { BookOpen, CircleHelp, Home, Info, LogIn, Mail, Menu, Route, X } from 'lucide-react';

const navigation = [
  ['Home', '#home', Home],
  ['Features', '#features', BookOpen],
  ['How it works', '#how-it-works', Route],
  ['About', '#about', Info],
  ['FAQ', '#faq', CircleHelp],
  ['Contact', '#contact', Mail],
] as const;

export function SiteHeader({ activePage }: { activePage?: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const closeMenu = () => setMenuOpen(false);

  return <header className="site-header">
    <Link className="site-brand" to="/" aria-label="LibTrack home" onClick={closeMenu}>
      <BrandLogo className="brand-logo-site" />
    </Link>
    <button className="site-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="site-navigation" onClick={() => setMenuOpen(value => !value)}>
      {menuOpen ? <X size={21} /> : <Menu size={21} />}
    </button>
    <nav id="site-navigation" className={`site-navigation${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation" onKeyDown={event => { if (event.key === 'Escape') closeMenu(); }}>
      {navigation.map(([label, href, Icon]) => <a key={label} className="site-nav-link" href={isHome ? href : `/${href}`} onClick={closeMenu} aria-current={activePage === label ? 'page' : undefined}><Icon size={14} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span></a>)}
      <Link className={`site-nav-link site-support-link${activePage === 'Support' ? ' is-active' : ''}`} to="/support" onClick={closeMenu} aria-current={activePage === 'Support' ? 'page' : undefined}><Mail size={14} strokeWidth={1.8} aria-hidden="true" /><span>Support</span></Link>
      <Link className="site-sign-in" to="/sign-in" onClick={closeMenu}><LogIn size={14} aria-hidden="true" /><span>Sign in</span></Link>
    </nav>
  </header>;
}

export function SiteFooter() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const sectionHref = (section: string) => isHome ? `#${section}` : `/#${section}`;
  return <footer id="contact" className="site-footer">
    <div className="footer-main">
      <div className="footer-brand-block"><Link className="site-brand footer-brand" to="/" aria-label="LibTrack home"><BrandLogo className="brand-logo-footer" /></Link><p>A shared workspace for students and library staff to manage everyday library activity.</p></div>
      <div className="footer-links"><span>Explore</span><a href={sectionHref('features')}>Features</a><a href={sectionHref('how-it-works')}>How it works</a><a href={sectionHref('about')}>About</a><a href={sectionHref('faq')}>FAQ</a></div>
      <div className="footer-links"><span>Account and support</span><Link to="/sign-in">Sign in</Link><Link to="/create-account">Create student account</Link><Link to="/support">Contact support</Link><a href="mailto:otooprof@gmail.com">otooprof@gmail.com</a></div>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} LibTrack</span><span>Library workspace</span></div>
  </footer>;
}
