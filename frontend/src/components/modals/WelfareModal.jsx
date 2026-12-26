import { DEFAULT_CITY } from '../../lib/city';
import { useState } from 'react';
import { submitWelfareForm } from '../../store/actions/people';
import { closeModal } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const close = () => closeModal('welfare');

const LOOKS = {
  donate_blood: {
    header: 'bg-rose-600 p-5 text-white flex items-center justify-between gap-3',
    badge: 'Blood Donor Registry',
    title: 'Donate Blood — Registration Form',
    extraLabel: 'Donor Age *',
    button: 'w-full bg-rose-600 hover:bg-rose-500 text-white font-extrabold py-3 rounded-xl text-sm transition',
    submit: 'Register as Blood Donor',
    consent: 'I agree that my name, blood group, locality, phone number and last donation date are shown publicly on the NagarSaathi homepage so patients can contact me. I can turn my profile off at any time.',
  },
  need_blood: {
    header: 'bg-amber-500 p-5 text-slate-950 flex items-center justify-between gap-3',
    badge: 'Urgent Blood Request',
    title: 'Need Blood — Emergency Request Form',
    extraLabel: 'Hospital Name & Units Required *',
    button: 'w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-3 rounded-xl text-sm transition',
    submit: 'Submit Urgent Blood Request',
    consent: null,
  },
  need_help: {
    header: 'bg-emerald-600 p-5 text-white flex items-center justify-between gap-3',
    badge: 'Social Workers Can Find You',
    title: 'I Need Help — Fill the Form',
    extraLabel: null, // blood fields are hidden; the label keeps its previous text
    button: 'w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3 rounded-xl text-sm transition',
    submit: 'Submit Help Request',
    consent: 'I agree to share these details with verified social workers on NagarSaathi so they can contact me.',
  },
};
const lookFor = (type) => LOOKS[type] || LOOKS.need_help;

/** Donate Blood / Need Blood / I Need Help form. */
export default function WelfareModal() {
  const openState = useStore((s) => s.modals.welfare);
  const activeCity = useStore((s) => s.activeCity);
  const user = useStore((s) => s.loggedInUser);
  const open = !!openState;

  // Type, consent and the extra-field label are set on open (consent always starts unticked).
  const [type, setType] = useState('donate_blood');
  const [consent, setConsent] = useState(false);
  const [extraLabel, setExtraLabel] = useState('Age / Hospital Name *');
  const [lastNonce, setLastNonce] = useState(null);
  if (openState && openState.nonce !== lastNonce) {
    setLastNonce(openState.nonce);
    setType(openState.type);
    setConsent(false);
    if (lookFor(openState.type).extraLabel) setExtraLabel(lookFor(openState.type).extraLabel);
  }

  const look = lookFor(type);
  const isHelp = type !== 'donate_blood' && type !== 'need_blood';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const el = form.elements;
    const ok = await submitWelfareForm(type, {
      name: el['wf-name'].value,
      phone: el['wf-phone'].value,
      bloodGroup: el['wf-blood-group'].value,
      extra: el['wf-extra'].value,
      needyType: el['wf-needy-type'].value,
      consent,
      address: el['wf-address'].value,
      notes: el['wf-notes'].value,
      lastDonationDate: el['wf-last-donation'] ? el['wf-last-donation'].value : '',
    });
    if (ok) {
      form.reset();
      setConsent(false);
    }
  };

  return (
    <div id="welfare-modal" className={`${open ? '' : 'hidden '}fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-8 fade-in">
        <div id="welfare-modal-header" className={look.header}>
          <div>
            <span id="welfare-modal-badge" className="bg-white/20 text-white text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full">{look.badge}</span>
            <h3 id="welfare-modal-title" className="text-lg font-extrabold mt-1">{look.title}</h3>
          </div>
          <button onClick={close} className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center font-bold shrink-0">
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <input type="hidden" id="welfare-form-type" value={type} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Full Name *</label>{' '}
              <input type="text" id="wf-name" required placeholder="Your Full Name" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Phone / WhatsApp Number *</label>{' '}
              <input type="tel" id="wf-phone" required placeholder="e.g. 9854012345" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
            </div>
          </div>
          <div id="wf-blood-fields" className={`${isHelp ? 'hidden ' : ''}grid grid-cols-1 sm:grid-cols-2 gap-4`}>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Blood Group *</label>{' '}
              <select id="wf-blood-group" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-rose-500">
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
            </div>
            <div>
              <label id="wf-extra-label" className="block text-xs font-bold text-slate-300 mb-1">{extraLabel}</label>{' '}
              <input type="text" id="wf-extra" placeholder="e.g. 28 Years / Civil Hospital" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-rose-500" />
            </div>
          </div>
          <div id="wf-needy-type-wrapper" className={isHelp ? undefined : 'hidden'}>
            <label className="block text-xs font-bold text-slate-300 mb-1">What help do you need? *</label>{' '}
            <select id="wf-needy-type" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500">
              <option value="Food & Ration Support">Food & Ration Support</option>
              <option value="Clothes & Blankets">Clothes & Blankets</option>
              <option value="Medical & Medicine Aid">Medical & Medicine Aid</option>
              <option value="Books & Education Support">Books & Education Support</option>
              <option value="Shelter / Accommodation">Shelter / Accommodation</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Locality / Address in <span className="active-city-label">{activeCity}</span> *</label>{' '}
            <input type="text" id="wf-address" required placeholder={activeCity === DEFAULT_CITY ? 'e.g. Thana Chariali, Tinsukia' : `e.g. Main Road, ${activeCity}`} className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
          </div>
          {type === 'donate_blood' && (
            <div>
              <label htmlFor="wf-last-donation" className="block text-xs font-bold text-slate-300 mb-1">Last Blood Donation Date (leave empty if never)</label>{' '}
              <input type="date" id="wf-last-donation" max={new Date().toLocaleDateString('en-CA')} className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-rose-500" />
              <p className="text-[11px] text-slate-400 mt-1">
                Signed in as <strong>{user ? user.email : ''}</strong>. Only you can turn this profile off or update the date later, from “My donor profile”.
              </p>
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Additional Details / Message</label>{' '}
            <textarea id="wf-notes" rows="2" placeholder="Any urgency, units needed, or how you would like to help..." className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"></textarea>
          </div>
          <label id="wf-consent-wrapper" className={`${look.consent ? '' : 'hidden '}flex items-start gap-2 bg-darkcard border border-darkborder rounded-xl p-3 text-xs text-slate-300`}>
            <input type="checkbox" id="wf-consent" className="mt-0.5" required={!!look.consent} checked={consent} onChange={(e) => setConsent(e.target.checked)} />{' '}
            <span id="wf-consent-text">{look.consent || 'I agree to show my details publicly.'}</span>
          </label>{' '}
          <button type="submit" id="wf-submit-btn" className={look.button}>
            {look.submit}
          </button>
        </form>
      </div>
    </div>
  );
}
