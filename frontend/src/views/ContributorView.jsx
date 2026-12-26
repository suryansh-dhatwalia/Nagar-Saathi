import { registerContributor } from '../store/actions/people';
import { showToast } from '../store/actions/toast';
import { openServiceModal } from '../store/actions/ui';
import { useStore } from '../store/store';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback for browsers / contexts without the async clipboard API.
    const input = document.createElement('input');
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
  }
}

function Leaderboard() {
  const contributors = useStore((s) => s.contributors);
  const activeCity = useStore((s) => s.activeCity);
  const sorted = [...contributors].sort((a, b) => b.points - a.points);
  if (sorted.length === 0) {
    return (
      <div className="col-span-full bg-darkcard border border-dashed border-darkborder rounded-xl p-6 text-center text-xs text-slate-400">
        No contributors registered yet. Fill the form on the left to become Contributor #1 in {activeCity}!
      </div>
    );
  }
  return sorted.map((c, idx) => (
    <div key={c.id || c.handle} className={`apna-card bg-darkcard border ${idx === 0 ? 'border-amber-500/50' : 'border-darkborder'} rounded-xl p-4 flex items-center justify-between gap-3`}>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-amber-400">#{idx + 1}</span>
          <span className="apna-text-main font-extrabold text-white text-sm break-words [overflow-wrap:anywhere]">{c.name}</span>
        </div>
        <p className="text-xs font-bold text-cyan-400 mt-0.5">{c.handle}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">📍 {c.area} • {c.approvedCount} Approved Form{c.approvedCount === 1 ? '' : 's'}</p>
      </div>
      <div className="text-right shrink-0 bg-amber-500/15 border border-amber-500/30 px-3 py-2 rounded-xl">
        <span className="text-lg font-display font-extrabold text-amber-400 block leading-none">{c.points}</span>
        <span className="text-[10px] font-bold text-amber-200 uppercase">Points</span>
      </div>
    </div>
  ));
}

export default function ContributorView({ hidden }) {
  const contributors = useStore((s) => s.contributors);
  const handle = useStore((s) => s.currentContributorHandle);
  const activeCity = useStore((s) => s.activeCity);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const el = form.elements;
    const result = await registerContributor({
      name: el['contrib-name'].value,
      phone: el['contrib-phone'].value,
      area: el['contrib-area'].value,
    });
    if (result === 'new') form.reset();
  };

  const copyHandle = async () => {
    const text = handle || '@rahul_tsk01';
    await copyText(text);
    showToast(`Copied ${text} to clipboard!`, 'success');
  };

  return (
    <section id="view-contributor" className={`${hidden ? 'hidden ' : ''}fade-in max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7`}>
      {/* Top Hero Banner */}
      <div className="apna-surface bg-gradient-to-r from-cyan-950 via-darksurface to-emerald-950 rounded-2xl border border-cyan-500/40 p-6 mb-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <span className="bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[11px] font-extrabold px-3 py-0.5 rounded-full uppercase">
            🤝 NagarSaathi Data Champions
          </span>
          <h1 className="apna-text-main text-xl sm:text-3xl font-extrabold text-white mt-2">
            Become a Contributor — Help Us Adding Information
          </h1>
          <p className="apna-text-sub text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Register once to get your <strong className="text-cyan-300">Unique Contributor Name</strong>. Whenever you add a Service Provider using your Contributor Name and Admin approves it, you automatically earn <strong className="text-amber-400">+10 Points</strong>!
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button onClick={openServiceModal} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs sm:text-sm transition">
            ➕ Add Service (+10 Pts)
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Registration Form & Instant Unique Contributor Name Card */}
        <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-5 sm:p-6 h-fit">
          <h2 className="apna-text-main text-lg font-extrabold text-white mb-1">1. Register as a Contributor</h2>
          <p className="apna-text-muted text-xs text-slate-400 mb-4">Fill your details to generate your Unique Contributor Name immediately.</p>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Your Full Name *</label>{' '}
              <input type="text" id="contrib-name" required placeholder="e.g. Rahul Sharma" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Phone / WhatsApp Number *</label>{' '}
              <input type="tel" id="contrib-phone" required placeholder="e.g. 9854012345" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Your Area / Locality in {activeCity} *</label>{' '}
              <input type="text" id="contrib-area" required placeholder="e.g. Thana Chariali, Hijuguri" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500" />
            </div>
            <button type="submit" className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold py-3 rounded-xl text-sm transition">
              Generate Unique Contributor Name
            </button>
          </form>
          {/* Generated Unique Contributor Card */}
          <div id="contributor-generated-card" className={`${handle ? '' : 'hidden '}mt-5 bg-cyan-950/60 border border-cyan-500/50 rounded-2xl p-4 text-center fade-in`}>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">🎉 Your Unique Contributor Name</span>
            <p id="generated-contrib-handle" className="text-xl font-display font-extrabold text-white mt-1 select-all">{handle || '@rahul_tsk01'}</p>
            <p className="text-xs text-slate-300 mt-1">Use this Unique Contributor Name when submitting forms to earn <strong className="text-amber-400">10 Points per approval</strong>!</p>
            <div className="mt-3 flex gap-2 justify-center">
              <button type="button" onClick={copyHandle} className="bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-500/40 text-xs font-bold px-3 py-1.5 rounded-lg">
                📋 Copy Name
              </button>{' '}
              <button type="button" onClick={openServiceModal} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg">
                ➕ Submit Data Now
              </button>
            </div>
          </div>
        </div>
        {/* How Points Work + Contributor Leaderboard */}
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="apna-card bg-darkcard border border-darkborder rounded-2xl p-4">
              <span className="text-2xl">1️⃣</span>
              <h3 className="apna-text-main font-extrabold text-white text-sm mt-1.5">Register & Get Handle</h3>
              <p className="apna-text-muted text-xs text-slate-400 mt-1">Enter your name to receive a unique handle (e.g. <span className="text-cyan-400 font-semibold">@rahul_tsk01</span>).</p>
            </div>
            <div className="apna-card bg-darkcard border border-darkborder rounded-2xl p-4">
              <span className="text-2xl">2️⃣</span>
              <h3 className="apna-text-main font-extrabold text-white text-sm mt-1.5">Collect Local Data</h3>
              <p className="apna-text-muted text-xs text-slate-400 mt-1">Add verified shops, doctors, drivers, or job seekers and enter your Contributor Name.</p>
            </div>
            <div className="apna-card bg-darkcard border border-darkborder rounded-2xl p-4">
              <span className="text-2xl">🏆</span>
              <h3 className="apna-text-main font-extrabold text-white text-sm mt-1.5">+10 Points Per Approval</h3>
              <p className="apna-text-muted text-xs text-slate-400 mt-1">Every approved service adds <strong className="text-amber-400">10 Points</strong> to your leaderboard score.</p>
            </div>
          </div>
          <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="apna-text-main text-lg font-extrabold text-white">🏆 Registered Contributors & Points Leaderboard</h2>
                <p className="apna-text-muted text-xs text-slate-400">10 Points awarded automatically after Admin approves each submitted form</p>
              </div>
              <span id="total-contributors-badge" className="bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-extrabold px-3 py-1 rounded-full">{contributors.length} Contributor{contributors.length === 1 ? '' : 's'}</span>
            </div>
            <div id="contributors-leaderboard-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Leaderboard />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
