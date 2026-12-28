import { DEFAULT_LOGO } from '../../lib/cms';
import { sanitizeUrl } from '../../lib/urls';
import { useStore } from '../../store/store';

/** Shown instead of the website while Coming Soon mode is on (Admin → Site Controls). */
export default function ComingSoon() {
  const page = useStore((s) => s.comingSoon);
  const content = useStore((s) => s.siteContent);
  const whatsapp = String(content.whatsapp || '').replace(/\D/g, '').slice(-10);
  const socials = [
    ['facebook', 'Facebook'],
    ['instagram', 'Instagram'],
    ['youtube', 'YouTube'],
    ['twitter', 'X / Twitter'],
  ]
    .map(([key, label]) => [sanitizeUrl(content[key]), label])
    .filter(([url]) => url);

  return (
    <main id="coming-soon" className="min-h-screen flex flex-col items-center justify-center px-5 py-10 text-center bg-gradient-to-br from-emerald-50 via-white to-sky-50 dark:from-slate-950 dark:via-slate-900 dark:to-emerald-950">
      <img src={content.logo || DEFAULT_LOGO} alt="" className="w-20 h-20 sm:w-24 sm:h-24 object-contain" />
      <p className="mt-3 text-xl sm:text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">{content.siteName}</p>
      {content.tagline && <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">{content.tagline}</p>}
      <h1 id="coming-soon-title" className="mt-8 text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white">{page.title || 'Coming Soon'}</h1>
      {page.launchText && (
        <p id="coming-soon-launch" className="mt-4 inline-block bg-amber-400 text-slate-950 text-sm sm:text-base font-extrabold px-4 py-1.5 rounded-full">{page.launchText}</p>
      )}
      {page.message && <p className="mt-5 max-w-xl text-sm sm:text-lg leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">{page.message}</p>}

      {(content.helpdeskEmail || content.helpdeskPhone || whatsapp) && (
        <div className="mt-8 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5 text-sm font-bold">
          {content.helpdeskPhone && (
            <a href={`tel:${String(content.helpdeskPhone).replace(/[^\d+]/g, '')}`} className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2.5 rounded-xl">📞 {content.helpdeskPhone}</a>
          )}
          {whatsapp.length === 10 && (
            <a href={`https://wa.me/91${whatsapp}`} target="_blank" rel="noopener noreferrer" className="bg-green-600 hover:bg-green-500 text-white px-4 py-2.5 rounded-xl">💬 WhatsApp</a>
          )}
          {content.helpdeskEmail && (
            <a href={`mailto:${content.helpdeskEmail}`} className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 px-4 py-2.5 rounded-xl break-all">✉️ {content.helpdeskEmail}</a>
          )}
        </div>
      )}
      {socials.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {socials.map(([url, label]) => (
            <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 px-3 py-1.5 rounded-lg hover:border-emerald-500">{label}</a>
          ))}
        </div>
      )}
      <p className="mt-10 text-[11px] text-slate-500 dark:text-slate-400">
        <a href="/privacy" className="hover:underline">Privacy Policy</a> • <a href="/terms" className="hover:underline">Terms & Conditions</a>
      </p>
    </main>
  );
}
