import { closeModal } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const close = () => closeModal('legal');

function legalContent(type, city) {
  if (type === 'privacy') {
    return {
      title: 'Privacy Policy — NagarSaathi',
      body: (
        <>
          <p>
            <strong>1. Data Collection:</strong> We collect contact details, addresses, qualifications, experience, and service descriptions submitted voluntarily by citizens, job
            seekers, and local businesses in {city}.
          </p>
          <p>
            <strong>2. Public Display:</strong> Only profiles verified and approved by the Admin are published on public directory cards so employers and residents can contact you
            directly.
          </p>
        </>
      ),
    };
  }
  if (type === 'verification') {
    return {
      title: 'Verification & Safety Policy',
      body: (
        <>
          <p>
            <strong>1. Admin Moderation:</strong> Every new service provider and job seeker submission enters a Pending queue before going live.
          </p>
          <p>
            <strong>2. Citizen Due Diligence:</strong> Employers and residents are advised to verify original ID proofs, driving licences, or medical registrations prior to hiring.
          </p>
        </>
      ),
    };
  }
  return {
    title: 'Terms & Conditions — NagarSaathi',
    body: (
      <>
        <p>
          <strong>1. Platform Purpose:</strong> NagarSaathi connects residents, employers, job seekers, and local businesses across {city}, Assam.
        </p>
        <p>
          <strong>2. Accurate Information:</strong> Users registering services, schools, temples, or job seeker profiles must submit accurate details.
        </p>
      </>
    ),
  };
}

/** Terms / Privacy / Verification policy modal. */
export default function LegalModal() {
  const type = useStore((s) => s.modals.legal);
  const city = useStore((s) => s.activeCity);
  const content = type ? legalContent(type, city) : null;

  return (
    <div id="legal-modal" className={`${type ? '' : 'hidden '}fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-8 fade-in">
        <div className="bg-slate-900 p-5 text-white flex items-center justify-between gap-3 border-b border-darkborder">
          <h3 id="legal-modal-title" className="text-lg font-extrabold">
            {content ? content.title : 'Terms & Policies'}
          </h3>
          <button onClick={close} className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0">
            ✕
          </button>
        </div>
        <div id="legal-modal-content" className="apna-text-sub p-6 text-sm text-slate-300 space-y-4 max-h-[70vh] overflow-y-auto leading-relaxed">
          {content && content.body}
        </div>
        <div className="p-4 bg-darkcard border-t border-darkborder text-right">
          <button onClick={close} className="bg-emerald-600 text-white text-xs font-bold px-5 py-2 rounded-xl">
            I Understand
          </button>
        </div>
      </div>
    </div>
  );
}
