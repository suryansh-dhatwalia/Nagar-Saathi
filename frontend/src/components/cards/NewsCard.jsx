export default function NewsCard({ news }) {
  return (
    <a href={news.url} target="_blank" rel="noopener noreferrer" className="apna-card group bg-darkcard rounded-2xl border border-darkborder hover:border-emerald-500/60 p-5 shadow-sm transition-all flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">{news.tag}</span>
          <span className="text-[11px] text-slate-400">{news.date || 'Latest'}</span>
        </div>
        <h3 className="apna-text-main font-extrabold text-white text-base leading-snug group-hover:text-emerald-400 transition-colors mb-2">{news.title}</h3>
        <p className="apna-text-sub text-xs text-slate-400 leading-relaxed mb-4">{news.summary || 'Read full article on ' + news.source}</p>
      </div>
      <div className="pt-3 border-t border-darkborder flex items-center justify-between text-xs">
        <span className="font-bold text-slate-300 break-words [overflow-wrap:anywhere]">📰 {news.source}</span>
        <span className="font-bold text-emerald-400 shrink-0">Read Link ↗</span>
      </div>
    </a>
  );
}
