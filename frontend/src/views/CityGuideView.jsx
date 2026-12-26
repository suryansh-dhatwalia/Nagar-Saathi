import { inCity } from '../lib/city';
import { setState, useStore } from '../store/store';

const TAB_ACTIVE = 'cg-tab px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 text-white';
const TAB_IDLE = 'cg-tab apna-card px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-darkcard border border-darkborder text-slate-300';
const TABS = [
  { type: 'all', label: 'All Information' },
  { type: 'places', label: 'Famous Places' },
  { type: 'markets', label: 'Markets & Bazaars' },
  { type: 'govt', label: 'Government Offices' },
];

export default function CityGuideView({ hidden }) {
  const filter = useStore((s) => s.cityGuideFilter);
  const activeCity = useStore((s) => s.activeCity);
  const guide = useStore((s) => s.cityGuide).filter((i) => i.active !== false && inCity(activeCity)(i));
  const items = filter === 'all' ? guide : guide.filter((i) => i.type === filter);

  return (
    <section id="view-cityguide" className={`${hidden ? 'hidden ' : ''}fade-in max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7`}>
      <div className="mb-6">
        <h1 className="apna-text-main text-xl sm:text-3xl font-extrabold text-white">🗺️ {activeCity} City Information Guide</h1>
        <p className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-1">Famous tourist places, local markets & bazaars, and government office contact details.</p>
      </div>
      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map(({ type, label }) => (
          <button key={type} onClick={() => setState({ cityGuideFilter: type })} id={`cg-tab-${type}`} className={filter === type ? TAB_ACTIVE : TAB_IDLE}>{label}</button>
        ))}
      </div>
      <div id="cityguide-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.length === 0 && (
          <p className="apna-text-sub md:col-span-2 lg:col-span-3 bg-darkcard border border-darkborder rounded-2xl p-6 text-center text-sm text-slate-400">
            No City Guide entries for {activeCity} yet. The admin can add them in Admin → City Guide.
          </p>
        )}
        {items.map((item) => (
          <div key={item.id || item.title} className="apna-card bg-darkcard rounded-2xl border border-darkborder p-5 shadow-sm flex flex-col justify-between h-full">
            <div>
              <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 mb-3">{item.badge}</span>
              <h3 className="apna-text-main text-base sm:text-lg font-extrabold text-white mb-2">{item.title}</h3>
              <p className="apna-text-sub text-xs text-slate-300 leading-relaxed mb-4">{item.desc}</p>
            </div>
            <div className="pt-3 border-t border-darkborder space-y-1 text-xs text-slate-400">
              {item.location && <p>📍 <strong>Location:</strong> {item.location}</p>}
              {item.timing && <p>🕒 <strong>Timings:</strong> {item.timing}</p>}
              {item.contact && <p>📞 <strong>Info:</strong> {item.contact}</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
