import { Fragment } from 'react';
import { liveHighlights } from '../../lib/highlights';
import { sanitizeUrl } from '../../lib/urls';
import { useStore } from '../../store/store';

export default function HighlightsTicker() {
  const highlights = useStore((s) => s.highlights);
  // Subscribing to clockTick re-checks "until" dates hourly on long-lived tabs.
  useStore((s) => s.clockTick);
  const list = liveHighlights(highlights);
  const chars = list.reduce((n, h) => n + h.text.length, 0);
  const duration = Math.max(20, Math.round(chars * 0.22 + 12)) + 's';

  return (
    <div id="home-ticker-wrap" className={`${list.length === 0 ? 'hidden ' : ''}max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-3`}>
      <div className="ns-ticker">
        <span className="ns-ticker-label">📢 HIGHLIGHTS</span>
        <div className="ns-ticker-track">
          <div id="ns-ticker-inner" className="ns-ticker-inner" style={list.length ? { '--dur': duration } : undefined}>
            {list.map((h, i) => {
              const url = sanitizeUrl(h.link);
              return (
                <Fragment key={h.id || i}>
                  {i > 0 && <span className="sep">◆</span>}
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer">{h.text}</a>
                  ) : (
                    <span>{h.text}</span>
                  )}
                </Fragment>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
