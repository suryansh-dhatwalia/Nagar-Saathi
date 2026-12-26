import { telDigits } from '../../lib/format';

export default function ServiceCentreCard({ sc }) {
  return (
    <div className="apna-card bg-darkcard rounded-2xl border border-darkborder hover:border-emerald-500/60 p-5 shadow-sm transition-all flex flex-col justify-between h-full">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg bg-slate-800 text-white border border-slate-700">{sc.brand}</span>
          <span className="text-[10px] font-extrabold text-emerald-400 bg-emerald-500/15 px-2.5 py-0.5 rounded-full shrink-0">✔ Official</span>
        </div>
        <h3 className="apna-text-main font-extrabold text-white text-base leading-snug mb-1">{sc.name}</h3>
        <p className="text-xs font-semibold text-emerald-400 mb-2">{sc.category}</p>
        <p className="apna-text-sub text-xs text-slate-300 mb-2 leading-relaxed">📍 {sc.address}</p>
        <p className="apna-subbox text-[11px] text-slate-400 bg-darksurface px-3 py-1.5 rounded-lg border border-darkborder mb-4">🕒 {sc.hours}</p>
      </div>
      <div className="pt-3 border-t border-darkborder flex items-center justify-between gap-2">
        <span className="apna-text-main text-xs font-extrabold text-slate-200 break-words [overflow-wrap:anywhere]">{sc.phone}</span>
        <a href={`tel:${telDigits(sc.phone)}`} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2 px-3 rounded-xl transition shrink-0">
          📞 Call
        </a>
      </div>
    </div>
  );
}
