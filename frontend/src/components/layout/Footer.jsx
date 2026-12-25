import { openAdvertiseModal, openLegalModal, openLoginModal, searchDirectory, switchTab } from '../../store/actions/ui';
import { pendingCounts } from '../../store/selectors';
import { useStore } from '../../store/store';

const NAV_LINKS = [
  ['home', 'Home Categories'],
  ['directory', 'Find Services (All Categories)'],
  ['jobs', 'Job Seekers Portal'],
  ['centres', 'Authorised Service Centres'],
  ['news', 'City News'],
  ['cityguide', 'Famous Places, Markets & Govt Offices'],
];

const QUICK_SEARCHES = [
  ['doctor in tinsukia', 'Doctors in Tinsukia'],
  ['dentist', 'Dentist & Dental Clinics'],
  ['physiotherapist', 'Physiotherapists'],
  ['rent a car', 'Rent a Car & Drivers'],
  ['servant', 'Domestic Servants & Helpers'],
];

export default function Footer() {
  const user = useStore((s) => s.loggedInUser);
  const pendingTotal = useStore((s) => pendingCounts(s).total);

  return (
    <footer className="apna-surface bg-[#0d1117] text-slate-400 border-t border-darkborder mt-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">🏙️</span>
              <span className="font-display font-extrabold text-lg text-emerald-400">NagarSaathi</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Your hyperlocal city information portal starting in <strong className="text-slate-200">Tinsukia, Assam</strong> and built to scale across cities. Find verified Doctors, Physiotherapists, Rent a Car, Car Drivers, Technicians, Authorised Service Centres, City News, and Job Seekers.
            </p>
            <button onClick={openAdvertiseModal} className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm sm:text-xs font-extrabold px-4 py-2.5 rounded-xl transition">
              📢 Advertise With Us
            </button>
          </div>
          <div>
            <h4 className="text-white font-bold text-sm mb-2 sm:mb-3">Navigation</h4>
            <ul className="space-y-0.5 sm:space-y-1 text-[13px] sm:text-xs">
              {NAV_LINKS.map(([tab, label]) => (
                <li key={tab}><button onClick={() => switchTab(tab)} className="text-left py-1.5 sm:py-1 hover:text-emerald-400 transition">{label}</button></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-white font-bold text-sm mb-2 sm:mb-3">Quick Searches</h4>
            <ul className="space-y-0.5 sm:space-y-1 text-[13px] sm:text-xs">
              {QUICK_SEARCHES.map(([query, label]) => (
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
              <li className="pt-1 text-slate-500">Helpdesk: support@nagarsaathi.in</li>
            </ul>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© 2026 NagarSaathi City Portal (Default: Tinsukia). All rights reserved.</p>
          <p>Built for Citizens, Employers & Local Businesses.</p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">Account</span>
        <button onClick={openLoginModal} id="user-auth-btn" className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold px-3 py-2 min-h-[36px] rounded-lg transition flex items-center gap-1 whitespace-nowrap">
          <span>👤 {user && user.email ? user.email.split('@')[0] : 'Email Login'}</span>
        </button>
        <button onClick={() => switchTab('admin')} id="nav-admin" className="relative bg-darkcard hover:bg-slate-700 text-slate-200 border border-darkborder text-xs font-bold px-3 py-2 min-h-[36px] rounded-lg transition flex items-center gap-1 whitespace-nowrap">
          <span>🛡️ Admin</span>
          <span id="pending-badge" className={`${pendingTotal > 0 ? '' : 'hidden '}absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center`}>{pendingTotal}</span>
        </button>
      </div>
    </footer>
  );
}
