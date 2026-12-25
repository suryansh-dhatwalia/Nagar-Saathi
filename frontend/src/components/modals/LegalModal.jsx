import { closeModal } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const close = () => closeModal('legal');

/** The only policy shown in this modal; Terms and Privacy are full pages (/terms, /privacy). */
const VERIFICATION = {
  title: 'Verification & Safety Policy',
  body: (
    <>
      <p>
        <strong>1. Admin Moderation:</strong> Every new service provider and job seeker submission enters a Pending queue before going live.
      </p>
      <p>
        <strong>2. Citizen Due Diligence:</strong> Employers and residents are advised to verify original ID proofs, driving licences, or medical registrations prior to hiring.
      </p>
      <p>
        Full details: <a href="/terms" className="underline hover:text-emerald-400">Terms &amp; Conditions</a> and{' '}
        <a href="/privacy" className="underline hover:text-emerald-400">Privacy Policy</a>.
      </p>
    </>
  ),
};

/** Verification & Safety policy modal (links to the full Terms and Privacy pages). */
export default function LegalModal() {
  const type = useStore((s) => s.modals.legal);
  const content = type ? VERIFICATION : null;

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
