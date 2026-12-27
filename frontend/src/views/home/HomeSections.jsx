import { inCity, cityNewsOf } from '../../lib/city';
import { useMemo } from 'react';
import JobSeekerCard from '../../components/cards/JobSeekerCard';
import ListingCard from '../../components/cards/ListingCard';
import MarketCard from '../../components/cards/MarketCard';
import NewsCard from '../../components/cards/NewsCard';
import ServiceCentreCard from '../../components/cards/ServiceCentreCard';
import { shuffle, telDigits } from '../../lib/format';
import { liveMarketItems } from '../../store/actions/market';
import { filterByCategory, openServiceModal } from '../../store/actions/ui';
import { useStore } from '../../store/store';


/** Emergency pills in the red strip; the built-in Police/Fire/Ambulance pills until contacts exist. */
export function EmergencyPills() {
  const contacts = useStore((s) => s.emergencyContacts);
  if (contacts.length === 0) {
    return (
      <>
        <a href="tel:112" className="bg-sky-600/25 hover:bg-sky-600/40 border border-sky-400/50 text-sky-200 text-xs font-extrabold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5">
          <span>🚓 Police: 112</span>
        </a>
        <a href="tel:101" className="bg-rose-600/25 hover:bg-rose-600/40 border border-rose-400/50 text-rose-200 text-xs font-extrabold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5">
          <span>🚒 Fire Brigade: 101</span>
        </a>
        <a href="tel:108" className="bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5">
          <span>🚑 Ambulance: 108</span>
        </a>
      </>
    );
  }
  return contacts.slice(0, 4).map((em) => (
    <a key={em.id} href={`tel:${telDigits(em.number)}`} className="bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5">
      <span>📞 {em.label}: <span className="text-amber-300">{em.number}</span></span>
    </a>
  ));
}

const EMERGENCY_ACCENTS = {
  rose: 'border-rose-500/40 text-rose-400',
  blue: 'border-sky-500/40 text-sky-400',
  emerald: 'border-emerald-500/40 text-emerald-400',
  amber: 'border-amber-500/40 text-amber-400',
};

export function EmergencyCards() {
  const contacts = useStore((s) => s.emergencyContacts);
  return contacts.map((em) => (
    <a key={em.id} href={`tel:${telDigits(em.number)}`} className={`apna-card bg-darkcard border ${EMERGENCY_ACCENTS[em.color] || EMERGENCY_ACCENTS.rose} rounded-xl p-3.5 transition-all flex flex-col justify-between h-full hover:scale-[1.01]`}>
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider block">{em.label}</span>
        <span className="apna-text-main text-xl sm:text-2xl font-display font-extrabold text-white mt-0.5 block">{em.number}</span>
      </div>
      <div className="mt-2 pt-2 border-t border-darkborder flex items-center justify-between gap-1 text-[10px] text-slate-400">
        <span className="break-words [overflow-wrap:anywhere]">{em.dept}</span>
        <span className="text-emerald-400 font-bold shrink-0">📞 Call</span>
      </div>
    </a>
  ));
}

/** The admin's chosen home categories first (in their order), then the rest when expanded. */
export function CategoryTiles({ showAll = false }) {
  const categories = useStore((s) => s.categories);
  const homeKeys = useStore((s) => s.homeCategories);
  const featured = homeKeys.map((key) => categories.find((c) => c.key === key)).filter(Boolean);
  const list = showAll ? [...featured, ...categories.filter((c) => !featured.includes(c))] : featured.length ? featured : categories;
  return list.map((cat) => (
    <button key={cat.key} onClick={() => filterByCategory(cat.name)} className="apna-card group bg-darkcard hover:bg-[#242e3b] border border-darkborder hover:border-emerald-500/60 rounded-xl py-6 px-3 text-center transition-all shadow-sm flex flex-col items-center justify-center gap-3">
      <span className="text-4xl sm:text-[42px] leading-none group-hover:scale-110 transition-transform select-none">{cat.emoji}</span>
      <span className="apna-text-main font-medium text-slate-100 text-sm sm:text-[15px] tracking-tight leading-snug">{cat.name}</span>
    </button>
  ));
}

export function HomeMarketItems() {
  const market = useStore((s) => s.market);
  const list = liveMarketItems(market).slice(0, 4);
  if (list.length === 0) {
    return <div className="col-span-full text-center text-sm text-slate-400 py-6">No items for sale yet. Be the first to sell something!</div>;
  }
  return list.map((item) => <MarketCard key={item.id} item={item} />);
}

function EmptyNote({ children }) {
  return <div className="col-span-full bg-darkcard border border-dashed border-darkborder rounded-xl p-6 text-center text-xs text-slate-400">{children}</div>;
}

export function HomeJobSeekers() {
  const jobSeekers = useStore((s) => s.jobSeekers);
  const activeCity = useStore((s) => s.activeCity);
  const approved = jobSeekers.filter((j) => j.status === 'approved' && inCity(activeCity)(j)).slice(0, 3);
  if (approved.length === 0) {
    return (
      <EmptyNote>
        No verified job seekers listed in {activeCity} yet. Click <strong className="text-amber-400">Are you searching job?</strong> to submit the first candidate form!
      </EmptyNote>
    );
  }
  return approved.map((js) => <JobSeekerCard key={js.id} js={js} />);
}

export function HomeNews() {
  const newsItems = useStore((s) => s.newsItems);
  const activeCity = useStore((s) => s.activeCity);
  const cityNews = cityNewsOf(newsItems, activeCity).slice(0, 3);
  if (cityNews.length === 0) {
    return <EmptyNote>No news links added for {activeCity} yet. Admin can add news links from the Admin Panel.</EmptyNote>;
  }
  return cityNews.map((n) => <NewsCard key={n.id} news={n} />);
}

export function HomeCentres() {
  const centres = useStore((s) => s.serviceCentres);
  const activeCity = useStore((s) => s.activeCity);
  const cityCentres = centres.filter(inCity(activeCity)).slice(0, 4);
  if (cityCentres.length === 0) {
    return <EmptyNote>No authorised service centres added for {activeCity} yet. Admin can add official brand centres in Admin Panel.</EmptyNote>;
  }
  return cityCentres.map((sc) => <ServiceCentreCard key={sc.id} sc={sc} />);
}

/** Six random approved listings, reshuffled whenever the listings or the city change. */
export function HomeFeatured() {
  const listings = useStore((s) => s.listings);
  const activeCity = useStore((s) => s.activeCity);
  const featured = useMemo(
    () => shuffle(listings.filter((l) => l.status === 'approved' && inCity(activeCity)(l))).slice(0, 6),
    [listings, activeCity],
  );
  if (featured.length === 0) {
    return (
      <div className="col-span-full bg-darkcard border border-dashed border-darkborder rounded-xl p-8 text-center">
        <p className="text-sm font-bold text-white">No verified service listings in {activeCity} yet</p>
        <p className="text-xs text-slate-400 mt-1 mb-4">Start building the {activeCity} directory by clicking List Service or registering as a Contributor!</p>
        <button onClick={openServiceModal} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl">➕ List First Service</button>
      </div>
    );
  }
  return featured.map((item) => <ListingCard key={item.id} item={item} />);
}
