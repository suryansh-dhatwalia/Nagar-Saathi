import { DEFAULT_CITY } from '../../lib/city';
import { useState } from 'react';
import { submitJobSeeker } from '../../store/actions/people';
import { closeModal } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const close = () => closeModal('jobSeekerForm');

function readForm(form) {
  const el = form.elements;
  return {
    name: el['js-name'].value,
    address: el['js-address'].value,
    qualification: el['js-qualification'].value,
    drivingLicence: form.querySelector('input[name="jsDrivingLicence"]:checked')?.value || 'No',
    phone: el['js-phone'].value,
    languages: [...form.querySelectorAll('input[name="js-lang"]:checked')].map((c) => c.value),
    otherLanguage: el['js-lang-other'].value,
    pastJob: el['js-past-job'].value,
    experienceYears: el['js-experience-years'].value,
    doingJobNow: el['js-doing-job-now'].checked,
  };
}

/** Separate Job Seeker Portal registration form. */
export default function JobSeekerModal() {
  const openState = useStore((s) => s.modals.jobSeekerForm);
  const activeCity = useStore((s) => s.activeCity);
  const open = !!openState;
  // Status label follows the checkbox, and (like the original) is reset to "idle" each time the modal opens.
  const [statusChecked, setStatusChecked] = useState(false);
  const [lastNonce, setLastNonce] = useState(null);
  if (openState && openState.nonce !== lastNonce) {
    setLastNonce(openState.nonce);
    setStatusChecked(false);
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (await submitJobSeeker(readForm(form))) form.reset();
  };

  return (
    <div id="jobseeker-modal" className={`${open ? '' : 'hidden '}fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-8 fade-in">
        <div className="bg-amber-500 p-5 text-slate-950 flex items-center justify-between gap-3">
          <div>
            <span className="bg-slate-950 text-amber-400 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full">Separate Job Seeker Portal</span>
            <h3 className="text-lg sm:text-xl font-extrabold mt-1">Are you searching for a job?</h3>
            <p className="text-xs font-semibold mt-0.5">Fill up the form now so that employers can find you.</p>
          </div>
          <button onClick={close} className="w-9 h-9 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center font-bold shrink-0">
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">1. Full Name *</label>{' '}
              <input type="text" id="js-name" required placeholder="e.g. Rina Devi / Bikram Chetry" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">5. Contact Details (Phone / WhatsApp) *</label>{' '}
              <input type="tel" id="js-phone" required placeholder="e.g. 9854012345" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">2. Full Address *</label>{' '}
            <input type="text" id="js-address" required placeholder={activeCity === DEFAULT_CITY ? 'e.g. House No. 14, Hijuguri, Tinsukia' : `e.g. House No. 14, Ward 5, ${activeCity}`} className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">3. Qualification *</label>{' '}
              <select id="js-qualification" required defaultValue="Graduate" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-slate-200 focus:outline-none focus:border-emerald-500">
                <option value="Under 10th">Under 10th</option>
                <option value="10th Pass">10th Pass (HSLC)</option>
                <option value="12th Pass">12th Pass (HS)</option>
                <option value="ITI / Diploma">ITI / Diploma</option>
                <option value="Graduate">Graduate</option>
                <option value="Post Graduate">Post Graduate</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">4. Driving Licence *</label>
              <div className="grid grid-cols-2 gap-2">
                <label className="cursor-pointer">
                  <input type="radio" name="jsDrivingLicence" value="Yes" className="peer sr-only" />
                  <div className="py-2.5 px-3 rounded-xl border border-darkborder bg-darkcard text-slate-200 peer-checked:border-emerald-500 peer-checked:bg-emerald-950 peer-checked:text-emerald-300 text-center text-xs font-bold transition">
                    Yes
                  </div>
                </label>{' '}
                <label className="cursor-pointer">
                  <input type="radio" name="jsDrivingLicence" value="No" className="peer sr-only" defaultChecked />
                  <div className="py-2.5 px-3 rounded-xl border border-darkborder bg-darkcard text-slate-200 peer-checked:border-slate-500 peer-checked:bg-slate-800 peer-checked:text-white text-center text-xs font-bold transition">
                    No
                  </div>
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">8. Experience (Years) *</label>{' '}
              <input type="number" id="js-experience-years" min="0" max="50" required defaultValue="0" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">6. Languages Known *</label>
            <div id="js-languages-box" className="flex flex-wrap gap-2">
              <label className="flex items-center gap-2 whitespace-nowrap bg-darkcard border border-darkborder rounded-xl px-3 py-2 text-sm text-white cursor-pointer"><input type="checkbox" name="js-lang" value="Hindi" className="accent-emerald-500 w-4 h-4" /> Hindi</label>{' '}
              <label className="flex items-center gap-2 whitespace-nowrap bg-darkcard border border-darkborder rounded-xl px-3 py-2 text-sm text-white cursor-pointer"><input type="checkbox" name="js-lang" value="Assamese" className="accent-emerald-500 w-4 h-4" /> Assamese</label>{' '}
              <label className="flex items-center gap-2 whitespace-nowrap bg-darkcard border border-darkborder rounded-xl px-3 py-2 text-sm text-white cursor-pointer"><input type="checkbox" name="js-lang" value="Bengali" className="accent-emerald-500 w-4 h-4" /> Bengali</label>{' '}
              <label className="flex items-center gap-2 whitespace-nowrap bg-darkcard border border-darkborder rounded-xl px-3 py-2 text-sm text-white cursor-pointer"><input type="checkbox" name="js-lang" value="English" className="accent-emerald-500 w-4 h-4" /> English</label>
            </div>
            <input type="text" id="js-lang-other" maxLength="60" placeholder="Other language (optional)" className="apna-input w-full mt-2 px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">7. Past Job Info *</label>{' '}
            <textarea id="js-past-job" rows="2" required placeholder="Previous job role & workplace details (or write Fresher)..." className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"></textarea>
          </div>
          <div className="apna-subbox bg-darkcard border border-darkborder rounded-xl p-4">
            <label className="block text-xs font-bold text-slate-300 mb-2">9. Are you doing job now or idle? *</label>{' '}
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input type="checkbox" id="js-doing-job-now" onChange={(e) => setStatusChecked(e.target.checked)} className="w-5 h-5 rounded text-emerald-500 border-darkborder" />
              <div>
                <span id="js-status-title" className={statusChecked ? 'text-sm font-extrabold text-sky-400 block' : 'text-sm font-extrabold text-emerald-400 block'}>
                  {statusChecked ? 'Currently Doing a Job Now' : 'Currently Idle / Available Immediately'}
                </span>{' '}
                <span id="js-status-sub" className="text-[11px] text-slate-400">
                  {statusChecked ? 'Checked: Currently employed and looking for a new role.' : 'Unchecked: Idle & ready to join immediately.'}
                </span>
              </div>
            </label>
          </div>
          <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-3 rounded-xl transition text-sm">
            Submit Candidate Application for Verification
          </button>
        </form>
      </div>
    </div>
  );
}
