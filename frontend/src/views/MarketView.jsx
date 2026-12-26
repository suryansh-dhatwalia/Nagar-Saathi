import { openDeleteAccount } from '../store/actions/cms';
import { inCity } from '../lib/city';
import { useState } from 'react';
import MarketCard from '../components/cards/MarketCard';
import { logout } from '../store/actions/auth';
import { liveMarketItems, openSellFlow } from '../store/actions/market';
import { openLoginModal, switchTab } from '../store/actions/ui';
import { useVerifiedUser } from '../store/selectors';
import { useStore } from '../store/store';

export default function MarketView({ hidden }) {
  const market = useStore((s) => s.market);
  const activeCity = useStore((s) => s.activeCity);
  const user = useVerifiedUser();
  const [search, setSearch] = useState('');
  const mine = user ? market.filter((x) => x.email === user.email) : [];
  const q = search.toLowerCase().trim();
  const list = liveMarketItems(market).filter(inCity(activeCity)).filter((x) => !q || (x.name + ' ' + x.details).toLowerCase().includes(q));

  return (
    <section id="view-market" className={`${hidden ? 'hidden ' : ''}fade-in max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="apna-text-main text-xl sm:text-2xl font-extrabold text-white">🛍️ Used Items for Sale</h2>
          <p className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-0.5">Second-hand items posted by people in your city. Posts go live after admin approval.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => switchTab('home')} className="apna-card bg-darkcard border border-darkborder text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl">← Home</button>{' '}
          <button onClick={openSellFlow} className="bg-violet-600 hover:bg-violet-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl">➕ Sell Your Item</button>
        </div>
      </div>
      <div id="mk-auth" className="mb-4">
        {user ? (
          <div className="apna-surface bg-darksurface border border-emerald-500/40 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-emerald-400 font-semibold">✔ Signed in as {user.name} ({user.email}). Your items are highlighted and show a Delete button.</span>
            <span className="flex flex-wrap gap-3">
              <button onClick={() => logout()} className="text-rose-400 font-bold hover:underline">Sign out</button>
              <button id="mk-delete-profile" onClick={openDeleteAccount} className="text-slate-400 font-bold hover:text-rose-300 hover:underline">🗑️ Delete my profile</button>
            </span>
          </div>
        ) : (
          <div className="apna-surface bg-darksurface border border-darkborder rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-300">Sign in with your Google email to sell items and to manage or delete your own posts.</span>
            <button onClick={openLoginModal} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl">👤 Sign in</button>
          </div>
        )}
      </div>
      <div id="mk-mine-wrap" className={mine.length ? 'mb-6' : 'hidden mb-6'}>
        <h3 className="apna-text-main text-base font-extrabold text-white mb-2">📦 My Items</h3>
        <div id="mk-mine" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {mine.map((item) => <MarketCard key={item.id} item={item} />)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <input id="mk-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 Search items..." className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-violet-500 flex-1 min-w-[180px]" />{' '}
        <span id="mk-count" className="text-xs font-bold text-slate-300">{list.length} item{list.length === 1 ? '' : 's'} for sale</span>
      </div>
      <div id="mk-grid" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {list.length ? (
          list.map((item) => <MarketCard key={item.id} item={item} />)
        ) : (
          <div className="col-span-full bg-darkcard border border-darkborder rounded-2xl p-10 text-center text-sm text-slate-400">No items found.</div>
        )}
      </div>
      <p className="apna-text-muted text-[11px] text-slate-500 mt-6">Safety tip: meet in a safe public place and check the item before paying. NagarSaathi does not handle payments or deliveries.</p>
    </section>
  );
}
