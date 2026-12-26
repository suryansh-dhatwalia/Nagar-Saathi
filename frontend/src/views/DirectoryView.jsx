import { useEffect, useMemo, useRef } from 'react';
import ListingCard from '../components/cards/ListingCard';
import { CAT } from '../constants/categories';
import { trackAnalytics } from '../lib/analytics';
import { inCity } from '../lib/city';
import { subCategoriesOf } from '../lib/cms';
import { shuffle } from '../lib/format';
import { reshuffleDirectory, resetDirectoryFilters, setDirectoryFilters, openServiceModal } from '../store/actions/ui';
import { useCatKey, useFeature } from '../store/selectors';
import { useStore } from '../store/store';

const SEARCH_TRACK_DELAY_MS = 900;

function useFilteredListings() {
  const listings = useStore((s) => s.listings);
  const activeCity = useStore((s) => s.activeCity);
  const { search, category, subCat, locality } = useStore((s) => s.directory);
  const shuffleSeed = useStore((s) => s.directoryShuffle);
  const catKey = useCatKey();

  return useMemo(() => {
    const searchVal = search.toLowerCase().trim();
    const selectedKey = catKey(category);
    const ofCity = inCity(activeCity);
    const matches = listings.filter((item) => {
      if (item.status !== 'approved' || !ofCity(item)) return false;
      const itemKey = catKey(item.category);
      const matchCat = selectedKey === 'ALL' || item.category === category;
      // Sub-category filter (Doctors' specialization, Garments' item type, ...). Older garment
      // listings have only the "What do you sell?" ticks, which also count.
      const matchSub = subCat === 'ALL' || item.subCategory === subCat || (item.garmentItems || []).includes(subCat);
      const matchLoc = locality === 'ALL' || String(item.locality || '').toLowerCase().includes(locality.toLowerCase());
      const subText = item.subCategory || '';
      const schoolText = `${item.schoolClasses || ''} ${item.playhouseAvailable || ''}`;
      const aliasText = itemKey === CAT.PHYSIO ? 'physio therapy' : '';
      const text = `${item.name} ${item.category} ${subText} ${schoolText} ${aliasText} ${item.locality} ${item.bio} ${(item.garmentItems || []).join(' ')}`.toLowerCase();
      const matchSearch = !searchVal || text.includes(searchVal);
      return matchCat && matchSub && matchLoc && matchSearch;
    });
    return shuffle(matches);
    // shuffleSeed is a deliberate dependency: bumping it reshuffles the same results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, activeCity, search, category, subCat, locality, catKey, shuffleSeed]);
}

export default function DirectoryView({ hidden }) {
  const activeCity = useStore((s) => s.activeCity);
  const categories = useStore((s) => s.categories);
  const directory = useStore((s) => s.directory);
  const mapsOn = useFeature('maps');
  const catKey = useCatKey();
  const filtered = useFilteredListings();
  const subCategories = useStore((s) => s.subCategories);
  const localities = useStore((s) => s.localities[activeCity]) || [];
  const selectedKey = catKey(directory.category);
  const subOptions = directory.category === 'ALL' ? [] : subCategoriesOf(subCategories, selectedKey);
  const isDoctors = selectedKey === CAT.DOCTORS;
  const searchTimer = useRef(null);

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const handleSearchInput = (e) => {
    const value = e.target.value;
    setDirectoryFilters({ search: value });
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      const term = value.trim().toLowerCase();
      if (term.length >= 2) trackAnalytics('search', term);
    }, SEARCH_TRACK_DELAY_MS);
  };

  const handleCategoryChange = (e) => {
    const value = e.target.value;
    if (value && catKey(value) !== 'ALL') trackAnalytics('category', value);
    setDirectoryFilters({ category: value });
  };

  const showMapBar = mapsOn && directory.category && directory.category !== 'ALL';

  return (
    <section id="view-directory" className={`${hidden ? 'hidden ' : ''}fade-in max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7`}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="apna-text-main text-xl sm:text-3xl font-extrabold text-white">🔍 Find Services & Professionals in {activeCity}</h1>
          <p className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-1">Filter across all categories, Doctor specializations, and {activeCity} localities.</p>
        </div>
        <button onClick={openServiceModal} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl self-start md:self-auto shrink-0">
          ➕ Register Your Service
        </button>
      </div>
      {/* Filter Bar */}
      <div className="apna-surface bg-darksurface p-4 rounded-2xl border border-darkborder mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <span className="absolute left-3.5 top-2.5 text-slate-400 text-sm">🔍</span>{' '}
          <input type="text" id="dir-search" value={directory.search} onChange={handleSearchInput} placeholder="Search name, ENT, veterinary, dentist..." className="apna-input w-full pl-10 pr-4 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500" />
        </div>
        <select id="dir-category" value={directory.category} onChange={handleCategoryChange} className="apna-input px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm font-medium text-slate-200 focus:outline-none focus:border-emerald-500">
          <option value="ALL">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.key} value={cat.name}>{`${cat.emoji} ${cat.name}`}</option>
          ))}
        </select>
        <div id="dir-subcat-wrapper" className={subOptions.length ? '' : 'hidden'}>
          <select id="dir-subcat" value={directory.subCat} onChange={(e) => setDirectoryFilters({ subCat: e.target.value })} className="apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm font-medium text-slate-200 focus:outline-none focus:border-emerald-500">
            <option value="ALL">{isDoctors ? 'All Doctor Specializations' : 'All Types'}</option>
            {subOptions.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <select id="dir-locality" value={directory.locality} onChange={(e) => setDirectoryFilters({ locality: e.target.value })} className="apna-input px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm font-medium text-slate-200 focus:outline-none focus:border-emerald-500">
          <option value="ALL">All {activeCity} Localities</option>
          {/* Each city's areas are set in Admin → Cities & Localities. */}
          {localities.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center justify-between mb-4">
        <p id="dir-count" className="apna-text-sub text-xs sm:text-sm font-semibold text-slate-400">
          Showing {filtered.length} profile{filtered.length === 1 ? '' : 's'}
        </p>
        <div className="flex items-center gap-3">
          <button onClick={reshuffleDirectory} className="text-xs font-bold text-amber-400 hover:underline">🔀 Shuffle Profiles</button>{' '}
          <button onClick={resetDirectoryFilters} className="text-xs font-bold text-emerald-400 hover:underline">Reset Filters</button>
        </div>
      </div>
      <div id="dir-map-bar" className={showMapBar ? 'mb-3' : 'hidden mb-3'}>
        {showMapBar && (
          <a href={`https://www.google.com/maps/search/${encodeURIComponent(directory.category + ' in ' + activeCity)}`} target="_blank" rel="noopener noreferrer" className="inline-block bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold px-4 py-2 rounded-xl">
            🗺️ View {directory.category} on Google Maps ↗
          </a>
        )}
      </div>
      <div id="directory-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-darkcard rounded-2xl border border-darkborder p-10 text-center">
            <p className="font-bold text-white text-lg">No matching profiles found</p>
            <p className="text-sm text-slate-400 mt-1 mb-4">Try resetting your filters or register a new service.</p>
            <button onClick={resetDirectoryFilters} className="bg-emerald-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl">Reset Filters</button>
          </div>
        ) : (
          filtered.map((item) => <ListingCard key={item.id} item={item} />)
        )}
      </div>
    </section>
  );
}
