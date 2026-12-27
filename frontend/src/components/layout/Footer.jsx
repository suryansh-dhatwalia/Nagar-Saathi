import { openAdvertiseModal, openLegalModal, openLoginModal, searchDirectory, switchTab } from '../../store/actions/ui';
import { parseQuickSearch } from '../../lib/cms';
import { sanitizeUrl } from '../../lib/urls';
import { useStore } from '../../store/store';

const NAV_LINKS = [
  ['home', 'Home Categories'],
  ['directory', 'Find Services (All Categories)'],
  ['home#home-blood-donors', 'Blood Donors'],
  ['market', 'Sell Used Items / 2nd Hand Items'],
  ['jobs', 'Job Seekers Portal'],
  ['centres', 'Authorised Service Centres'],
  ['news', 'City News'],
  ['cityguide', 'Famous Places, Markets & Govt Offices'],
];


const YEAR = new Date().getFullYear();

/** 'tab' opens a page; 'tab#section' opens it and scrolls to that section (e.g. the donor list). */
function openFooterLink(target) {
  const [tab, section] = target.split('#');
  switchTab(tab);
  if (section) setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
}

export default function Footer() {
  const user = useStore((s) => s.loggedInUser);
  const content = useStore((s) => s.siteContent);
  const quickSearches = useStore((s) => s.lists.quickSearches).map(parseQuickSearch).filter(([q]) => q);
  const socials = [
    ['facebook', 'Facebook'],
    ['instagram', 'Instagram'],
    ['youtube', 'YouTube'],
    ['twitter', 'X (Twitter)'],
  ].map(([key, label]) => [label, sanitizeUrl(content[key])]).filter(([, url]) => url);
  const whatsappDigits = String(content.whatsapp || '').replace(/\D/g, '');

  return (
    <footer className="apna-surface bg-[#0d1117] text-slate-400 border-t border-darkborder mt-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">🏙️</span>
              <span className="font-display font-extrabold text-lg text-emerald-400">{content.siteName}</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              {content.footerAbout}
            </p>
            <button onClick={openAdvertiseModal} className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm sm:text-xs font-extrabold px-4 py-2.5 rounded-xl transition">
              📢 Advertise With Us
            </button>
          </div>
          <div>
            <h4 className="text-white font-bold text-sm mb-2 sm:mb-3">Navigation</h4>
            <ul className="space-y-0.5 sm:space-y-1 text-[13px] sm:text-xs">
              {NAV_LINKS.map(([tab, label]) => (
                <li key={tab}><button onClick={() => openFooterLink(tab)} className="text-left py-1.5 sm:py-1 hover:text-emerald-400 transition">{label}</button></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-white font-bold text-sm mb-2 sm:mb-3">Quick Searches</h4>
            <ul className="space-y-0.5 sm:space-y-1 text-[13px] sm:text-xs">
              {quickSearches.map(([query, label]) => (
                <li key={query}><button onClick={() => searchDirectory(query)} className="text-left py-1.5 sm:py-1 hover:text-emerald-400 transition">{label}</button></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-white font-bold text-sm mb-2 sm:mb-3">Terms & Policies</h4>
            <ul className="space-y-0.5 sm:space-y-1 text-[13px] sm:text-xs">
              <li><a href="/terms" className="inline-block text-left py-1.5 sm:py-1 hover:text-emerald-400 transition">Terms & Conditions</a></li>
              <li><a href="/privacy" className="inline-block text-left py-1.5 sm:py-1 hover:text-emerald-400 transition">Privacy Policy</a></li>
              <li><button onClick={() => openLegalModal('verification')} className="text-left py-1.5 sm:py-1 hover:text-emerald-400 transition">Verification & Safety Policy</button></li>
              {content.helpdeskEmail && (
                <li className="pt-1 text-slate-500">Helpdesk: <a href={`mailto:${content.helpdeskEmail}`} className="hover:text-emerald-400 break-all">{content.helpdeskEmail}</a></li>
              )}
              {content.helpdeskPhone && (
                <li className="text-slate-500">Phone: <a href={`tel:${content.helpdeskPhone.replace(/[^0-9+]/g, '')}`} className="hover:text-emerald-400">{content.helpdeskPhone}</a></li>
              )}
              {whatsappDigits.length >= 10 && (
                <li className="text-slate-500">WhatsApp: <a href={`https://wa.me/${whatsappDigits}`} target="_blank" rel="noopener noreferrer" className="hover:text-emerald-400">{content.whatsapp}</a></li>
              )}
              {content.address && <li className="text-slate-500 whitespace-pre-line">{content.address}</li>}
              {socials.length > 0 && (
                <li className="pt-2 flex flex-wrap gap-2">
                  {socials.map(([label, url]) => (
                    <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg border border-slate-700 hover:border-emerald-500 hover:text-emerald-400">{label}</a>
                  ))}
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {YEAR} {content.copyright}</p>
          <p>{content.footerNote}</p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">Account</span>
        <button onClick={openLoginModal} id="user-auth-btn" className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold px-3 py-2 min-h-[36px] rounded-lg transition flex items-center gap-1 whitespace-nowrap">
          <span>👤 {user && user.email ? user.email.split('@')[0] : 'Email Login'}</span>
        </button>
      </div>
    </footer>
  );
}
