import { inCity } from '../lib/city';
import { submitCommunityPost, upvoteCommunityPost } from '../store/actions/people';
import { openLoginModal, switchTab } from '../store/actions/ui';
import { useFeature } from '../store/selectors';
import { useStore } from '../store/store';

function PostForm() {
  const user = useStore((s) => s.loggedInUser);
  const forumCategories = useStore((s) => s.lists.forumCategories);
  const signedIn = !!(user && user.email);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const el = form.elements;
    const posted = await submitCommunityPost({
      title: el['forum-title'].value,
      category: el['forum-category'].value,
      area: el['forum-area'].value,
      desc: el['forum-desc'].value,
    });
    if (posted) form.reset();
  };

  return (
    <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-5 h-fit">
      <h2 className="apna-text-main text-base font-extrabold text-white mb-1">Post a City Problem</h2>
      {signedIn ? (
        <p id="forum-logged-email-note" className="text-xs text-emerald-400 font-semibold mb-4">✔ Logged in as {user.name} ({user.email})</p>
      ) : (
        <p id="forum-logged-email-note" className="text-xs text-amber-400 font-semibold mb-4">⚠️ Please login with your Email ID first to publish a post.</p>
      )}
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">Problem Title *</label>{' '}
          <input type="text" id="forum-title" required placeholder="e.g. Streetlight not working near Thana Chariali" className="apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-amber-500" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Issue Category *</label>{' '}
            <select id="forum-category" className="apna-input w-full px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-xs text-slate-200 focus:outline-none focus:border-amber-500">
              {forumCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Area / Ward *</label>{' '}
            <input type="text" id="forum-area" required placeholder="e.g. Hijuguri" className="apna-input w-full px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-xs text-white focus:outline-none focus:border-amber-500" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">Describe the Problem *</label>{' '}
          <textarea id="forum-desc" rows="3" required placeholder="Explain the issue clearly so citizens and authorities can take note..." className="apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"></textarea>
        </div>
        <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-2.5 rounded-xl text-sm transition">
          📢 Publish Problem Post
        </button>
      </form>
    </div>
  );
}

function PostsFeed() {
  const posts = useStore((s) => s.communityPosts);
  const activeCity = useStore((s) => s.activeCity);
  const cityPosts = posts.filter(inCity(activeCity));

  return (
    <div className="lg:col-span-2 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="apna-text-main text-base sm:text-lg font-extrabold text-white">Recent <span className="active-city-label">{activeCity}</span> Citizen Issues</h2>
        <span id="forum-post-count" className="text-xs font-bold text-slate-400">{cityPosts.length} Post{cityPosts.length === 1 ? '' : 's'}</span>
      </div>
      <div id="community-posts-list" className="space-y-4">
        {cityPosts.length === 0 ? (
          <div className="bg-darkcard border border-dashed border-darkborder rounded-2xl p-8 text-center text-xs text-slate-400">
            No problems posted for {activeCity} yet. Login with your Email ID to raise the first civic or community issue!
          </div>
        ) : (
          cityPosts.map((p) => (
            <div key={p.id} className="apna-card bg-darkcard border border-darkborder rounded-2xl p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">{p.category}</span>
                  <span className="text-xs text-slate-400">📍 {p.area}, {p.city || activeCity}</span>
                </div>
                <span className="text-[11px] text-slate-400">{p.date}</span>
              </div>
              <h3 className="apna-text-main text-base font-extrabold text-white">{p.title}</h3>
              <p className="apna-text-sub text-xs sm:text-sm text-slate-300 leading-relaxed">{p.desc}</p>
              <div className="pt-3 border-t border-darkborder flex items-center justify-between text-xs">
                <span className="text-slate-400">Posted by <strong className="text-slate-200">{p.authorName}</strong> ({p.authorEmail})</span>
                <button onClick={() => upvoteCommunityPost(p.id)} className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 font-bold px-3 py-1 rounded-lg transition">
                  👍 Support ({p.upvotes || 1})
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function CommunityView({ hidden }) {
  const communityOn = useFeature('community');
  const activeCity = useStore((s) => s.activeCity);
  const user = useStore((s) => s.loggedInUser);

  return (
    <section id="view-community" className={`${hidden ? 'hidden ' : ''}fade-in max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7`}>
      <div id="community-soon-card" className={`${communityOn ? 'hidden ' : ''}max-w-xl mx-auto text-center apna-surface bg-darksurface border border-amber-500/40 rounded-2xl p-8 shadow-md`}>
        <div className="text-5xl mb-3">🚧</div>
        <h2 className="apna-text-main text-xl font-extrabold text-white">Community Forum — Coming Soon</h2>
        <p className="apna-text-sub text-sm text-slate-300 mt-2">We are building a space where citizens can raise road, drainage, electricity and other civic problems and discuss solutions. It will open very soon.</p>
        <button onClick={() => switchTab('home')} className="mt-5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold px-5 py-2.5 rounded-xl">← Back to Home</button>
      </div>
      <div id="community-live-wrap" className={communityOn ? '' : 'hidden'}>
        <div className="apna-surface bg-gradient-to-r from-amber-950 via-darksurface to-slate-900 rounded-2xl border border-amber-500/40 p-6 mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-extrabold px-3 py-0.5 rounded-full uppercase">
              🗣️ Public Civic & Citizen Forum
            </span>
            <h1 className="apna-text-main text-xl sm:text-3xl font-extrabold text-white mt-2">
              <span className="active-city-label">{activeCity}</span> Community Problem Board
            </h1>
            <p className="apna-text-sub text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
              Post local problems related to <span className="active-city-label">{activeCity}</span> (roads, waterlogging, streetlights, traffic, sanitation, public amenities). <strong>Email Login is required</strong> before posting.
            </p>
          </div>
          <div className="shrink-0">
            <button onClick={openLoginModal} id="forum-login-status-btn" className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl transition">
              <span>{user && user.email ? `✔ ${user.email}` : '👤 Login with Email to Post'}</span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Post Problem Form */}
          <PostForm />
          {/* Community Posts Feed */}
          <PostsFeed />
        </div>
      </div>
    </section>
  );
}
