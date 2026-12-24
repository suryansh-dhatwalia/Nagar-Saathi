import { homeAvailability } from '../../lib/ads';
import { fmtDay } from '../../lib/dates';
import { formatINR } from '../../lib/format';
import { submitAdInquiry } from '../../store/actions/people';
import { closeModal } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const close = () => closeModal('advertise');

function availabilityMessage(vacant, nextFree) {
  if (vacant === 4) return '✅ All 4 home banner spaces are free — book now!';
  if (vacant > 0) return '✅ ' + vacant + ' of 4 home banner spaces vacant.';
  return '⛔ All home banners are booked' + (nextFree ? ' — next space free from ' + fmtDay(nextFree) + '.' : '.');
}

/** "Advertise With Us" modal: live home-banner availability, the rate card and the enquiry form. */
export default function AdvertiseModal() {
  const open = !!useStore((s) => s.modals.advertise);
  const ads = useStore((s) => s.ads);
  const pricing = useStore((s) => s.adPricing);
  useStore((s) => s.clockTick);

  const { vacant, nextFree } = homeAvailability(ads);
  const availabilityText = availabilityMessage(vacant, nextFree);
  const hm = formatINR(pricing.homeMonth);
  const hy = formatINR(pricing.homeYear);
  const py = formatINR(pricing.profileYear);
  const slots = [`Home Page Banner — 1 Month (${hm})`, `Home Page Banner — 1 Year (${hy})`, `In Profile Banner — 1 Year (${py})`];

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const el = form.elements;
    const ok = await submitAdInquiry(
      { business: el['inq-business'].value, name: el['inq-name'].value, phone: el['inq-phone'].value, message: el['inq-msg'].value },
      el['inq-slot'].value,
    );
    if (ok) form.reset();
  };

  return (
    <div id="advertise-modal" className={`${open ? '' : 'hidden '}fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-8 fade-in">
        <div className="bg-slate-900 p-5 text-white flex items-center justify-between gap-3 border-b border-darkborder">
          <div>
            <span className="bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full">Promote Your Business</span>
            <h3 className="text-lg font-extrabold mt-1">Advertise With Us on NagarSaathi</h3>
          </div>
          <button onClick={close} className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0">
            ✕
          </button>
        </div>
        <div className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          <div id="ad-availability" className={`rounded-xl p-3 text-xs font-bold ${vacant > 0 ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'}`}>
            {availabilityText}
          </div>
          {/* Dynamic Advertisement Rate Card */}
          <div className="bg-darkcard border border-amber-500/40 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400">📋 Official Advertisement Price List</span>{' '}
              <span className="text-[10px] text-slate-400">Admin Verified Rates</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
              <div className="bg-darksurface border border-darkborder rounded-xl p-2.5">
                <span className="text-[10px] font-bold text-slate-400 block">Home Page Banner</span>{' '}
                <span id="modal-price-home-month" className="text-base font-extrabold text-emerald-400 block mt-0.5">{hm}</span>{' '}
                <span className="text-[10px] text-slate-300">One Month</span>
              </div>
              <div className="bg-darksurface border border-darkborder rounded-xl p-2.5">
                <span className="text-[10px] font-bold text-slate-400 block">Home Page Banner</span>{' '}
                <span id="modal-price-home-year" className="text-base font-extrabold text-amber-400 block mt-0.5">{hy}</span>{' '}
                <span className="text-[10px] text-slate-300">One Year</span>
              </div>
              <div className="bg-darksurface border border-darkborder rounded-xl p-2.5">
                <span className="text-[10px] font-bold text-slate-400 block">In Profile Banner</span>{' '}
                <span id="modal-price-profile-year" className="text-base font-extrabold text-cyan-400 block mt-0.5">{py}</span>{' '}
                <span className="text-[10px] text-slate-300">Per Year</span>
              </div>
            </div>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Business / Brand Name *</label>{' '}
              <input type="text" id="inq-business" required placeholder="e.g. Tinsukia Grand Hotel" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Contact Person *</label>{' '}
                <input type="text" id="inq-name" required placeholder="Your Name" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Phone Number *</label>{' '}
                <input type="tel" id="inq-phone" required placeholder="98540-XXXXX" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Select Plan & Placement *</label>{' '}
              <select id="inq-slot" className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-slate-200 focus:outline-none focus:border-emerald-500">
                <option id="opt-price-home-month" value={slots[0]}>{slots[0]}</option>
                <option id="opt-price-home-year" value={slots[1]}>{slots[1]}</option>
                <option id="opt-price-profile-year" value={slots[2]}>{slots[2]}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Campaign Details / Message</label>{' '}
              <textarea id="inq-msg" rows="2" placeholder="Tell us about your offer or duration..." className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"></textarea>
            </div>
            <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-3 rounded-xl transition text-sm">
              Request Ad Slot Callback
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
