import { BLOOD_GROUPS } from '../../constants/content';
import { setState, useStore } from '../../store/store';

const FILTERS = ['ALL', ...BLOOD_GROUPS];

export function BloodDonorsList() {
  const welfare = useStore((s) => s.welfareSubmissions);
  const activeCity = useStore((s) => s.activeCity);
  const filter = useStore((s) => s.bloodFilter);
  const donors = welfare.filter(
    (w) => w.type === 'donate_blood' && w.consent && w.approved !== false && (!w.city || w.city === activeCity),
  );
  const shown = donors.filter((d) => filter === 'ALL' || d.bloodGroup === filter);

  return (
    <>
      <div id="home-blood-filters" className="flex flex-wrap gap-1.5 mb-3">
        {FILTERS.map((g) => (
          <button
            key={g}
            onClick={() => setState({ bloodFilter: g })}
            className={`px-3 py-1 rounded-full text-[11px] font-bold border ${filter === g ? 'bg-rose-600 text-white border-rose-500' : 'bg-darkcard text-slate-300 border-darkborder'}`}
          >
            {g === 'ALL' ? 'All' : g}
          </button>
        ))}
      </div>
      <div id="home-blood-list" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {shown.length === 0 ? (
          <div className="col-span-full text-center text-xs text-slate-400 border border-dashed border-darkborder rounded-xl p-5">
            No blood donors listed{filter === 'ALL' ? '' : ' for ' + filter} yet. Be the first to register!
          </div>
        ) : (
          shown.map((d) => (
            <div key={d.id} className="apna-card bg-darkcard border border-rose-500/30 rounded-xl p-3 flex items-center gap-3">
              <div className="shrink-0 w-12 h-12 rounded-full bg-rose-600 text-white font-extrabold flex items-center justify-center text-sm">{d.bloodGroup}</div>
              <div className="min-w-0 flex-1">
                <p className="apna-text-main text-sm font-extrabold text-white truncate">{d.name}</p>
                <p className="text-[11px] text-slate-400 truncate">📍 {d.address}</p>
              </div>
              <a href={`tel:${d.phone}`} className="shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2 px-3 rounded-xl">📞 Call</a>
            </div>
          ))
        )}
      </div>
    </>
  );
}

export function HelpRequestsSection() {
  const welfare = useStore((s) => s.welfareSubmissions);
  const activeCity = useStore((s) => s.activeCity);
  const requests = welfare.filter((w) => w.type === 'need_help' && w.approved && (!w.city || w.city === activeCity));

  return (
    <div id="home-help-section" className={`${requests.length === 0 ? 'hidden ' : ''}max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-6`}>
      <div className="apna-surface bg-darksurface border border-emerald-500/30 rounded-2xl p-4 sm:p-5 shadow-md">
        <h2 className="apna-text-main text-base sm:text-lg font-extrabold text-white">🤝 People Who Need Help <span className="text-xs font-bold text-emerald-400">(for Social Workers)</span></h2>
        <p className="apna-text-sub text-xs text-slate-400 mb-3">Verified requests from citizens. Social workers can contact them directly.</p>
        <div id="home-help-list" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {requests.map((r) => (
            <div key={r.id} className="apna-card bg-darkcard border border-emerald-500/30 rounded-xl p-3">
              <p className="text-[11px] font-bold text-emerald-400">{r.extra}</p>
              <p className="apna-text-main text-sm font-extrabold text-white mt-0.5">{r.name}</p>
              <p className="text-[11px] text-slate-400">📍 {r.address}</p>
              {r.notes && <p className="text-[11px] text-slate-300 mt-1">{r.notes}</p>}
              <a href={`tel:${r.phone}`} className="inline-block mt-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-1.5 px-3 rounded-lg">📞 {r.phone}</a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
