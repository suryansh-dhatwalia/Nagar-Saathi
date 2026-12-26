import { useState } from 'react';
import ServiceCentreCard from '../components/cards/ServiceCentreCard';
import { inCity } from '../lib/city';
import { useStore } from '../store/store';

export default function CentresView({ hidden }) {
  const activeCity = useStore((s) => s.activeCity);
  const centres = useStore((s) => s.serviceCentres).filter(inCity(activeCity));
  const centreCategories = useStore((s) => s.lists.centreCategories);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const searchVal = search.toLowerCase().trim();
  const filtered = centres.filter((sc) => {
    const matchCat = category === 'ALL' || sc.category === category;
    const text = `${sc.name} ${sc.brand} ${sc.category} ${sc.address}`.toLowerCase();
    return matchCat && (!searchVal || text.includes(searchVal));
  });

  return (
    <section id="view-centres" className={`${hidden ? 'hidden ' : ''}fade-in max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7`}>
      <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-6 mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[11px] font-extrabold px-3 py-0.5 rounded-full uppercase">Official Warranty & Care</span>
          <h1 className="apna-text-main text-xl sm:text-3xl font-extrabold text-white mt-2">🏢 Authorised Service Centres in {activeCity}</h1>
          <p className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Official brand-authorised service centres for laptops, printers, smartphones, appliances, and vehicles. Maintained strictly by City Admin.
          </p>
        </div>
      </div>
      <div className="apna-surface bg-darksurface p-4 rounded-2xl border border-darkborder mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="text" id="centre-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 Search brand (HP, Lenovo, Epson, Canon, Samsung, Maruti)..." className="apna-input px-4 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500" />{' '}
        <select id="centre-category-filter" value={category} onChange={(e) => setCategory(e.target.value)} className="apna-input px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm font-medium text-slate-200 focus:outline-none focus:border-emerald-500">
          <option value="ALL">All Brand Categories</option>
          {centreCategories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <div id="centres-full-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-darkcard p-8 rounded-2xl border border-darkborder text-center text-sm text-slate-400">No matching authorised service centres found.</div>
        ) : (
          filtered.map((sc) => <ServiceCentreCard key={sc.id} sc={sc} />)
        )}
      </div>
    </section>
  );
}
