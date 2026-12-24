import { SUGGESTION_TYPES } from '../../constants/content';
import { submitSuggestion } from '../../store/actions/adminContent';

export default function SuggestionBox() {
  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const el = form.elements;
    const sent = await submitSuggestion({
      website: el['sg-website'].value,
      type: el['sg-type'].value,
      text: el['sg-text'].value,
      name: el['sg-name'].value,
      contact: el['sg-contact'].value,
    });
    if (sent) form.reset();
  };

  return (
    <div id="home-suggestion-box" className="apna-surface bg-darksurface border border-sky-500/30 rounded-2xl p-4 sm:p-5 shadow-md">
      <h2 className="apna-text-main text-base sm:text-lg font-extrabold text-white">💡 Suggestion Box</h2>
      <p className="apna-text-sub text-xs text-slate-400">Tell us how to make NagarSaathi better. Name and contact are optional.</p>
      <form onSubmit={handleSubmit} className="space-y-2.5 mt-3">
        <select id="sg-type" className="apna-input w-full px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white">
          {SUGGESTION_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>{' '}
        <textarea id="sg-text" rows="3" maxLength="500" required placeholder="Write your suggestion here…" className="apna-input w-full px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white"></textarea>
        <div className="grid grid-cols-2 gap-2">
          <input id="sg-name" maxLength="60" placeholder="Your name (optional)" className="apna-input px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white" />{' '}
          <input id="sg-contact" maxLength="80" placeholder="Phone / email (optional)" className="apna-input px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white" />
        </div>
        <input id="sg-website" tabIndex="-1" autoComplete="off" className="hidden" />{' '}
        <button type="submit" className="w-full bg-sky-600 hover:bg-sky-500 text-white font-extrabold py-2.5 rounded-xl text-sm transition">Send Suggestion</button>
      </form>
    </div>
  );
}
