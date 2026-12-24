import { useStore } from '../../store/store';

const TOAST_COLORS = {
  success: 'bg-slate-900 border-emerald-500 text-white',
  info: 'bg-slate-900 border-sky-500 text-white',
  error: 'bg-rose-950 border-rose-500 text-white',
};

export default function Toaster() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div id="toast-container" className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto border-l-4 ${TOAST_COLORS[t.type] || TOAST_COLORS.success} px-4 py-3 rounded-xl shadow-2xl text-xs font-semibold fade-in`}
          style={t.leaving ? { opacity: 0, transition: 'opacity 0.3s ease' } : undefined}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
