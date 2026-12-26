import { inCity } from '../../lib/city';
import { BLOOD_GROUPS } from '../../constants/content';
import { useState } from 'react';
import { findMyDonorProfile, updateMyDonorProfile } from '../../store/actions/people';
import { useVerifiedUser } from '../../store/selectors';
import { setState, useStore } from '../../store/store';

const FILTERS = ['ALL', ...BLOOD_GROUPS];

/** '2026-11-15' → '15 Nov 2026' */
export const formatDonationDate = (iso) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the visitor's time zone

function DonationDateForm({ donor, ids }) {
  const [date, setDate] = useState(donor.lastDonationDate || '');
  const [saving, setSaving] = useState(false);
  const changed = date !== (donor.lastDonationDate || '');
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    await updateMyDonorProfile(donor.id, { lastDonationDate: date });
    setSaving(false);
  };
  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-2">
      <label className="flex-1 min-w-[10rem]">
        <span className="block text-xs font-bold text-slate-300 mb-1">Last blood donation date</span>
        <input type="date" id={ids ? 'my-donor-date' : undefined} max={today()} value={date} onChange={(e) => setDate(e.target.value)} className="apna-input w-full px-3 py-2 bg-darksurface border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-rose-500" />
      </label>
      <button type="submit" id={ids ? 'my-donor-date-save' : undefined} disabled={!changed || saving} className="min-h-[40px] bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-extrabold px-4 rounded-xl transition">
        {saving ? 'Saving…' : 'Save date'}
      </button>
    </form>
  );
}

/**
 * The signed-in donor's own profile: turn it off/on (hidden from patients while off) and update
 * the last donation date. Shows nothing for anyone without a donor profile.
 */
export function MyDonorProfile({ inModal = false }) {
  const ids = !inModal; // element ids only on the home page copy (no duplicates)
  const user = useVerifiedUser();
  const welfare = useStore((s) => s.welfareSubmissions);
  const [busy, setBusy] = useState(false);
  const mine = findMyDonorProfile(welfare, user);
  if (!mine) return null;
  const on = mine.active !== false;
  const toggle = async () => {
    setBusy(true);
    await updateMyDonorProfile(mine.id, { active: !on });
    setBusy(false);
  };
  return (
    <div id={ids ? 'my-donor-profile' : undefined} className="apna-card bg-darkcard border border-rose-500/40 rounded-xl p-3 sm:p-4 mb-3 space-y-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-400">🩸 My donor profile</p>
          <p className="apna-text-main text-sm font-extrabold text-white break-words [overflow-wrap:anywhere]">{mine.name} • {mine.bloodGroup}</p>
          <p id={ids ? 'my-donor-status' : undefined} className={`text-xs font-bold ${on ? 'text-emerald-400' : 'text-amber-300'}`}>
            {on ? '🟢 On: patients can see and call you' : '⏸️ Off: hidden from the donor list'}
          </p>
        </div>
        <button
          type="button"
          id={ids ? 'my-donor-toggle' : undefined}
          onClick={toggle}
          disabled={busy}
          className={`min-h-[40px] text-xs font-extrabold px-4 rounded-xl transition disabled:opacity-50 ${on ? 'bg-slate-700 hover:bg-slate-600 text-white' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}`}
        >
          {busy ? 'Saving…' : on ? 'Turn off my profile' : 'Turn on again'}
        </button>
      </div>
      <DonationDateForm key={mine.id + ':' + (mine.lastDonationDate || '')} donor={mine} ids={ids} />
    </div>
  );
}

export function BloodDonorsList() {
  const welfare = useStore((s) => s.welfareSubmissions);
  const activeCity = useStore((s) => s.activeCity);
  const filter = useStore((s) => s.bloodFilter);
  const donors = welfare.filter(
    (w) => w.type === 'donate_blood' && w.consent && w.approved !== false && w.active !== false && inCity(activeCity)(w),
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
                <p className="apna-text-main text-sm font-extrabold text-white break-words [overflow-wrap:anywhere]">{d.name}</p>
                <p className="text-[11px] text-slate-400 break-words [overflow-wrap:anywhere]">📍 {d.address}</p>
                {d.lastDonationDate && <p className="text-[11px] text-slate-400 leading-snug">🩸 Last donated {formatDonationDate(d.lastDonationDate)}</p>}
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
  const requests = welfare.filter((w) => w.type === 'need_help' && w.approved && inCity(activeCity)(w));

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
