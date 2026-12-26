import { useState } from 'react';
import { sanitizeUrl } from '../../lib/urls';
import { useStore } from '../../store/store';

/** A message across the top of every page, set in Admin → Website Content (can be turned off). */
export default function AnnouncementBar() {
  const content = useStore((s) => s.siteContent);
  const [closedText, setClosedText] = useState('');
  const text = (content.announcementText || '').trim();
  if (!content.announcementOn || !text || closedText === text) return null;
  const link = sanitizeUrl(content.announcementLink);
  return (
    <div id="site-announcement" role="status" className="bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 flex items-start sm:items-center gap-3">
        <span aria-hidden="true">📢</span>
        <p className="flex-1 min-w-0 leading-snug break-words">
          {text}
          {link && (
            <>
              {' '}
              <a href={link} target="_blank" rel="noopener noreferrer" className="underline font-extrabold whitespace-nowrap">Read more →</a>
            </>
          )}
        </p>
        <button onClick={() => setClosedText(text)} aria-label="Close announcement" className="shrink-0 w-7 h-7 -my-1 rounded-full hover:bg-black/10 font-extrabold">✕</button>
      </div>
    </div>
  );
}
