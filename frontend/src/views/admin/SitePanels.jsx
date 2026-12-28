import { todayStr } from '../../lib/dates';
import { useState } from 'react';
import {
  addHighlight,
  addTestimonial,
  deleteHighlight,
  deleteSiteReview,
  deleteSuggestion,
  deleteTestimonial,
  moveHighlight,
  toggleFeature,
  toggleHighlight,
  toggleSiteReview,
  toggleSuggestionRead,
  toggleTestimonial,
} from '../../store/actions/adminContent';
import { saveGoogleClientId } from '../../store/actions/auth';
import { newPreviewKey, saveComingSoon } from '../../store/actions/cms';
import { showToast } from '../../store/actions/toast';
import { useStore } from '../../store/store';

const SMALL_INPUT = 'apna-input px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white';

function FeatureSwitch({ id, name }) {
  const on = useStore((s) => !!s.settings[name]);
  return (
    <button id={id} onClick={() => toggleFeature(name)} className={'shrink-0 px-4 py-2 rounded-xl text-xs font-extrabold ' + (on ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200')}>
      {on ? '● ON — tap to turn off' : '○ OFF — tap to turn on'}
    </button>
  );
}

// ---------- Coming Soon mode ----------

/** Coming Soon page for the public, with a secret preview link that opens the real website. */
function ComingSoonCard() {
  const saved = useStore((s) => s.comingSoon);
  const previewKey = useStore((s) => s.previewKey);
  const [form, setForm] = useState(null); // null = not edited
  const [busy, setBusy] = useState(false);
  const page = form || saved;
  const link = previewKey ? `${window.location.origin}/preview?key=${previewKey}` : '';
  const set = (key) => (e) => setForm({ ...page, [key]: e.target.value });

  const save = async (next) => {
    setBusy(true);
    if (await saveComingSoon(next)) setForm(null);
    setBusy(false);
  };
  const toggle = async () => {
    const turningOn = !saved.enabled;
    if (turningOn && !window.confirm('Turn ON Coming Soon?\n\nVisitors will see only the Coming Soon page. You (logged in here) and anyone who opened the preview link still see the full website.')) return;
    if (turningOn && !previewKey) await newPreviewKey();
    await save({ ...page, enabled: turningOn });
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      showToast('Preview link copied.', 'success');
    } catch {
      window.prompt('Copy this preview link:', link);
    }
  };
  const INPUT = 'apna-input w-full px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white';

  return (
    <div id="coming-soon-card" className={`apna-surface bg-darksurface rounded-2xl p-4 sm:p-5 border ${saved.enabled ? 'border-amber-500' : 'border-darkborder'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="apna-text-main text-base font-extrabold text-white">🚧 Coming Soon page</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">ON: everyone opening the website sees only a Coming Soon page. People with the secret preview link (and you, logged in here) see the full website. OFF: the website is open to everyone.</p>
        </div>
        <button type="button" id="coming-soon-toggle" onClick={toggle} disabled={busy} className={`shrink-0 font-extrabold text-sm px-4 py-2.5 rounded-xl ${saved.enabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-600 text-white'}`}>
          {saved.enabled ? '🚧 ON: click to open the website' : 'OFF: click to show Coming Soon'}
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
        <label className="block text-xs font-bold text-slate-300">Big title<input id="coming-soon-title-input" maxLength="60" value={page.title} onChange={set('title')} className={INPUT + ' mt-1'} /></label>
        <label className="block text-xs font-bold text-slate-300">Launch note (optional)<input id="coming-soon-launch-input" maxLength="80" placeholder="e.g. Launching 26 January 2027" value={page.launchText} onChange={set('launchText')} className={INPUT + ' mt-1'} /></label>
        <label className="block text-xs font-bold text-slate-300 md:col-span-2">Message<textarea id="coming-soon-message-input" rows="3" maxLength="600" value={page.message} onChange={set('message')} className={INPUT + ' mt-1'} /></label>
      </div>
      <p className="text-[11px] text-slate-400 mt-2">The page also shows your logo, name, tagline, helpdesk phone, WhatsApp, email and social links from Branding & Contact.</p>
      <div className="flex flex-wrap gap-2 mt-3">
        <button type="button" id="coming-soon-save" onClick={() => save(page)} disabled={busy || !form} className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl">Save text</button>
        {form && <button type="button" onClick={() => setForm(null)} className="bg-darkcard border border-darkborder text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl">Undo</button>}
      </div>
      <div className="mt-4 bg-darkcard border border-darkborder rounded-xl p-3">
        <p className="text-xs font-bold text-slate-300">🔑 Secret preview link (opens the full website while Coming Soon is ON)</p>
        {link ? (
          <p id="coming-soon-link" className="mt-1 text-xs text-emerald-300 break-all select-all">{link}</p>
        ) : (
          <p className="mt-1 text-xs text-slate-400">No link yet: one is made when you turn Coming Soon on, or click “Make a new link”.</p>
        )}
        <div className="flex flex-wrap gap-2 mt-2">
          {link && <button type="button" id="coming-soon-copy" onClick={copy} className="bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold px-3 py-2 rounded-lg">📋 Copy link</button>}
          <button
            type="button"
            id="coming-soon-new-link"
            onClick={() => (!link || window.confirm('Make a new link? Everyone using the old link will see the Coming Soon page again.')) && newPreviewKey()}
            className="bg-darksurface border border-darkborder text-slate-200 text-xs font-bold px-3 py-2 rounded-lg"
          >
            🔄 Make a new link
          </button>
        </div>
        <p className="text-[11px] text-slate-500 mt-2">Share it only with your team. Each browser opens it once and then remembers it. Making a new link cuts off everyone who used the old one.</p>
      </div>
    </div>
  );
}

export function ControlsPanel({ hidden }) {
  return (
    <div id="admin-panel-controls" className={`${hidden ? 'hidden ' : ''}space-y-3`}>
      <ComingSoonCard />
      <div className="apna-surface bg-darksurface border border-emerald-500/40 rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-base font-extrabold text-white">⚙️ Site Controls</h3>
        <p className="apna-text-sub text-xs text-slate-400 mt-1">Switch features on or off. Changes apply to the website immediately.</p>
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3 bg-darkcard border border-darkborder rounded-xl p-3">
            <div className="min-w-0"><p className="text-sm font-bold text-white">🗣️ Community Forum</p><p className="text-xs text-slate-400">OFF: menu shows “SOON”, the page and Home card say “Coming Soon”, and posting is blocked. ON: citizens can post and discuss civic problems.</p></div>
            <FeatureSwitch id="ctl-community" name="community" />
          </div>
          <div className="flex items-center justify-between gap-3 bg-darkcard border border-darkborder rounded-xl p-3">
            <div className="min-w-0"><p className="text-sm font-bold text-white">📍 “View on Google Maps” buttons</p><p className="text-xs text-slate-400">Controls the 📍 Map button on service results, the map button inside each profile, and the “View category on Google Maps” link in Find Services.</p></div>
            <FeatureSwitch id="ctl-maps" name="maps" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReviewsPanel({ hidden }) {
  const clientId = useStore((s) => s.googleClientId);
  const reviews = useStore((s) => s.siteReviews);
  const [clientIdInput, setClientIdInput] = useState(clientId);
  const sorted = [...reviews].sort((a, b) => b.ts - a.ts);

  return (
    <div id="admin-panel-reviews" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <div className="apna-surface bg-darksurface border border-emerald-500/40 rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-base font-extrabold text-white">🔑 Verified Login (Google Sign-In)</h3>
        <p className="apna-text-sub text-xs text-slate-400 mt-1">Reviews need a verified email. With a Google Client ID, visitors on mobile just pick the Google account already signed in on their phone. Steps: Google Cloud Console → APIs &amp; Services → Credentials → Create OAuth client ID → <em>Web application</em> → add your website address under “Authorised JavaScript origins” → copy the Client ID here.</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <input id="gcid-input" value={clientIdInput} onChange={(e) => setClientIdInput(e.target.value)} placeholder="xxxxxxxx.apps.googleusercontent.com" className="apna-input flex-1 min-w-[220px] px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white" />{' '}
          <button onClick={() => saveGoogleClientId(clientIdInput)} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-2 rounded-xl">Save</button>
        </div>
        <p id="gcid-status" className="text-xs mt-2">
          {clientId ? (
            <span className="text-emerald-400">✅ Verified Google sign-in is ACTIVE.</span>
          ) : (
            <span className="text-amber-300">⚠️ Not active: add your Google OAuth Client ID to enable verified sign-in. Ratings and reviews are disabled until then.</span>
          )}
        </p>
      </div>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-sm font-extrabold text-white">⭐ Website Reviews</h3>
        <div id="admin-reviews-list" className="mt-3 space-y-2">
          {sorted.length ? (
            sorted.map((r) => (
              <div key={r.id} className="flex flex-wrap items-start gap-2 bg-darkcard border border-darkborder rounded-xl p-2.5">
                <span className="text-amber-400 text-sm shrink-0">{'★'.repeat(r.rating)}</span>
                <div className="flex-1 min-w-[160px]">
                  <p className="text-xs text-slate-200 break-words">{r.text}</p>
                  <p className="text-[10px] text-slate-500">
                    {r.name} • {r.email} • {new Date(r.ts).toLocaleDateString('en-IN')}
                    {r.hidden && <> • <span className="text-amber-400">HIDDEN</span></>}
                  </p>
                </div>
                <button onClick={() => toggleSiteReview(r.id)} className="text-xs font-bold text-amber-400 hover:underline">{r.hidden ? 'Show' : 'Hide'}</button>
                <button onClick={() => deleteSiteReview(r.id)} className="text-xs font-bold text-rose-400 hover:underline">Delete</button>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-400">No reviews yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function SuggestionsPanel({ hidden }) {
  const suggestions = useStore((s) => s.suggestions);
  const [filter, setFilter] = useState('all');
  const shown = suggestions.filter((x) => filter !== 'unread' || !x.read);

  return (
    <div id="admin-panel-suggestions" className={`${hidden ? 'hidden ' : ''}space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="apna-text-main text-base font-extrabold text-white">💡 Suggestion Box</h3><p className="apna-text-sub text-xs text-slate-400">Messages sent from the Home page.</p></div>
        <select id="sug-filter" value={filter} onChange={(e) => setFilter(e.target.value)} className="apna-input px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-xs text-white"><option value="all">All</option><option value="unread">Unread only</option></select>
      </div>
      <div id="admin-sug-list" className="space-y-2">
        {shown.length ? (
          shown.map((x) => (
            <div key={x.id} className={`bg-darkcard border ${x.read ? 'border-darkborder' : 'border-sky-500/50'} rounded-xl p-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`text-[11px] font-bold ${x.read ? 'text-slate-400' : 'text-sky-300'}`}>{x.type}{x.read ? '' : ' • NEW'}</span>
                <span className="text-[10px] text-slate-500">{new Date(x.ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <p className="text-xs text-slate-200 mt-1 break-words whitespace-pre-wrap">{x.text}</p>
              <p className="text-[10px] text-slate-500 mt-1">{x.name || 'Anonymous'}{x.contact ? ' • ' + x.contact : ''}</p>
              <div className="flex gap-3 mt-2">
                <button onClick={() => toggleSuggestionRead(x.id)} className="text-xs font-bold text-emerald-400 hover:underline">{x.read ? 'Mark unread' : '✔ Mark read'}</button>
                <button onClick={() => deleteSuggestion(x.id)} className="text-xs font-bold text-rose-400 hover:underline">Delete</button>
              </div>
            </div>
          ))
        ) : (
          <p className="text-xs text-slate-400">No suggestions to show.</p>
        )}
      </div>
    </div>
  );
}

const statusPill = (live, label) => (
  <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${live ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-600/30 text-slate-400'}`}>{label}</span>
);

export function TestimonialsPanel({ hidden }) {
  const testimonials = useStore((s) => s.testimonials);
  const [form, setForm] = useState({ title: '', person: '', url: '' });
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const add = () => {
    if (addTestimonial(form)) setForm({ title: '', person: '', url: '' });
  };

  return (
    <div id="admin-panel-testimonials" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <div className="apna-surface bg-darksurface border border-purple-500/40 rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-base font-extrabold text-white">🎬 Testimonial Videos</h3>
        <p className="apna-text-sub text-xs text-slate-400 mt-1">Paste a YouTube link (watch, share, or Shorts) or a direct .mp4 link. It appears on the Home page in a “Testimonials” section.</p>
        <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 mt-3">
          <input id="tm-title" maxLength="100" placeholder="Title" className={`${SMALL_INPUT} sm:col-span-2`} {...field('title')} />{' '}
          <input id="tm-person" maxLength="60" placeholder="Person name (optional)" className={`${SMALL_INPUT} sm:col-span-2`} {...field('person')} />{' '}
          <input id="tm-url" type="url" placeholder="Video link" className={`${SMALL_INPUT} sm:col-span-2`} {...field('url')} />
        </div>
        <button onClick={add} className="mt-3 bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl">➕ Add Testimonial</button>
        <div id="tm-list" className="mt-4 space-y-2">
          {testimonials.length ? (
            testimonials.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center gap-2 bg-darkcard border border-darkborder rounded-xl p-2.5">
                {statusPill(t.active !== false, t.active !== false ? 'Live' : 'Hidden')}
                <span className="flex-1 min-w-[160px] text-xs text-slate-200 break-words">
                  {t.title}{t.person ? ' — ' + t.person : ''}
                  <br />
                  <a href={t.url} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline text-[11px] break-all">{t.url}</a>
                </span>
                <button onClick={() => toggleTestimonial(t.id)} className="text-xs font-bold text-amber-400 hover:underline">{t.active !== false ? 'Hide' : 'Show'}</button>
                <button onClick={() => deleteTestimonial(t.id)} className="text-xs font-bold text-rose-400 hover:underline">Delete</button>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-400">No testimonial videos yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function HighlightsPanel({ hidden }) {
  const highlights = useStore((s) => s.highlights);
  const [form, setForm] = useState({ text: '', link: '', until: '' });
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const today = todayStr();
  const add = () => {
    if (addHighlight(form)) setForm({ text: '', link: '', until: '' });
  };

  return (
    <div id="admin-panel-highlights" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <div className="apna-surface bg-darksurface border border-amber-500/40 rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-base font-extrabold text-white">📢 Highlights Scroll Bar</h3>
        <p className="apna-text-sub text-xs text-slate-400 mt-1">Messages added here scroll across the top of the Home page (notices, events, new features, alerts). Hover or touch to pause.</p>
        <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 mt-3">
          <input id="hl-text" maxLength="200" placeholder="Highlight text (max 200 characters)" className={`${SMALL_INPUT} sm:col-span-3`} {...field('text')} />{' '}
          <input id="hl-link" type="url" placeholder="Link (optional)" className={`${SMALL_INPUT} sm:col-span-2`} {...field('link')} />{' '}
          <input id="hl-until" type="date" title="Show until (optional)" className={SMALL_INPUT} {...field('until')} />
        </div>
        <button onClick={add} className="mt-3 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold px-4 py-2.5 rounded-xl">➕ Add Highlight</button>
        <div id="hl-list" className="mt-4 space-y-2">
          {highlights.length ? (
            highlights.map((h) => {
              const expired = h.until && h.until < today;
              const live = h.active !== false && !expired;
              return (
                <div key={h.id} className="flex flex-wrap items-center gap-2 bg-darkcard border border-darkborder rounded-xl p-2.5">
                  {statusPill(live, expired ? 'Expired' : h.active !== false ? 'Live' : 'Hidden')}
                  <span className="flex-1 min-w-[160px] text-xs text-slate-200 break-words">
                    {h.text}
                    {h.until && <> <span className="text-slate-500">(until {h.until})</span></>}
                  </span>
                  <button onClick={() => moveHighlight(h.id, -1)} className="text-xs text-slate-300 px-2" title="Move earlier">↑</button>
                  <button onClick={() => moveHighlight(h.id, 1)} className="text-xs text-slate-300 px-2" title="Move later">↓</button>
                  <button onClick={() => toggleHighlight(h.id)} className="text-xs font-bold text-amber-400 hover:underline">{h.active !== false ? 'Hide' : 'Show'}</button>
                  <button onClick={() => deleteHighlight(h.id)} className="text-xs font-bold text-rose-400 hover:underline">Delete</button>
                </div>
              );
            })
          ) : (
            <p className="text-xs text-slate-400">No highlights yet. Add the first one above.</p>
          )}
        </div>
      </div>
    </div>
  );
}
