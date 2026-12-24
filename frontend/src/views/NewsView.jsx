import NewsCard from '../components/cards/NewsCard';
import { NEWS_NAMED_TAGS, NEWS_TAGS } from '../constants/content';
import { openAdminAt } from '../store/actions/ui';
import { setState, useStore } from '../store/store';

const PILL_ACTIVE = 'news-pill px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white';
const PILL_IDLE = 'news-pill apna-card px-4 py-2 rounded-xl text-xs font-semibold bg-darkcard border border-darkborder text-slate-300';
const PILLS = [{ tag: 'ALL', label: 'All News' }, ...NEWS_TAGS.map((tag) => ({ tag, label: tag }))];

export default function NewsView({ hidden }) {
  const newsItems = useStore((s) => s.newsItems);
  const filter = useStore((s) => s.newsFilter);
  const filtered =
    filter === 'ALL'
      ? newsItems
      : filter === 'Others'
        ? newsItems.filter((n) => !NEWS_NAMED_TAGS.includes(n.tag))
        : newsItems.filter((n) => n.tag === filter);

  return (
    <section id="view-news" className={`${hidden ? 'hidden ' : ''}fade-in max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7`}>
      <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-6 mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <span className="bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[11px] font-extrabold px-3 py-0.5 rounded-full uppercase">Tinsukia Bulletin</span>
          <h1 className="apna-text-main text-xl sm:text-3xl font-extrabold text-white mt-2">📰 City News, Notices & Headlines</h1>
          <p className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">Curated local news links, civic updates, job notifications, and weather alerts managed by the Admin.</p>
        </div>
        <button onClick={() => openAdminAt('news')} className="apna-card bg-darkcard hover:border-emerald-500 border border-darkborder text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl transition shrink-0">
          ➕ Admin: Add News Link
        </button>
      </div>
      <div className="flex flex-wrap gap-2 mb-6">
        {PILLS.map(({ tag, label }) => (
          <button key={tag} onClick={() => setState({ newsFilter: tag })} id={`news-pill-${tag}`} className={filter === tag ? PILL_ACTIVE : PILL_IDLE}>{label}</button>
        ))}
      </div>
      <div id="news-full-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-darkcard p-8 rounded-2xl border border-darkborder text-center text-sm text-slate-400">No news items available yet.</div>
        ) : (
          filtered.map((n) => <NewsCard key={n.id} news={n} />)
        )}
      </div>
    </section>
  );
}
