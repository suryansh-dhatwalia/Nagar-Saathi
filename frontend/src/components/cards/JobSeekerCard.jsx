import { openJobSeekerProfile } from '../../store/actions/ui';

export default function JobSeekerCard({ js }) {
  return (
    <div className="apna-card bg-darkcard rounded-2xl border border-darkborder hover:border-indigo-400 border-t-4 border-t-indigo-500 p-5 shadow-sm transition-all flex flex-col justify-between h-full">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 border border-indigo-300 dark:bg-indigo-500/25 dark:text-indigo-200 dark:border-indigo-500/40">
            {js.qualification} • {js.experienceYears} Yr Exp
          </span>
          {js.doingJobNow ? (
            <span className="text-[11px] font-bold text-sky-800 bg-sky-100 border border-sky-300 dark:text-sky-200 dark:bg-sky-500/20 dark:border-sky-500/40 px-2.5 py-0.5 rounded-full shrink-0">💼 Doing Job Now</span>
          ) : (
            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 dark:text-emerald-200 dark:bg-emerald-500/20 dark:border-emerald-500/40 px-2.5 py-0.5 rounded-full shrink-0">⚡ Idle / Available</span>
          )}
        </div>
        <h3 className="apna-text-main font-extrabold text-white text-base leading-snug mb-1">{js.name}</h3>
        <p className="apna-text-muted text-xs text-slate-400 mb-2.5 line-clamp-1">📍 {js.address}</p>
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          {js.drivingLicence === 'Yes' ? (
            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 dark:text-emerald-200 dark:bg-emerald-500/20 px-2 py-0.5 rounded">DL: Yes</span>
          ) : (
            <span className="text-[11px] font-semibold text-slate-700 bg-slate-200 dark:text-slate-300 dark:bg-slate-700 px-2 py-0.5 rounded">DL: No</span>
          )}
          <span className="apna-subbox text-[11px] font-semibold text-violet-800 bg-violet-100 border border-violet-300 dark:text-violet-200 dark:bg-violet-500/20 dark:border-violet-500/40 px-2 py-0.5 rounded line-clamp-1">
            🗣️ {js.languages}
          </span>
        </div>
        {/* The clamp sits on the inner text: on the padded box it would show part of a third line. */}
        <div className="apna-subbox text-xs text-slate-300 bg-darksurface p-2.5 rounded-xl border border-darkborder leading-relaxed mb-4">
          <p className="line-clamp-2">
            <strong>Past Job:</strong> {js.pastJobInfo}
          </p>
        </div>
      </div>
      <div className="pt-3 border-t border-darkborder flex items-center gap-2">
        <button onClick={() => openJobSeekerProfile(js.id)} className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold py-2.5 px-3 rounded-xl transition">
          Candidate Details
        </button>
        <a href={`tel:${js.phone}`} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2.5 px-3.5 rounded-xl transition shrink-0">
          📞 Hire / Call
        </a>
      </div>
    </div>
  );
}
