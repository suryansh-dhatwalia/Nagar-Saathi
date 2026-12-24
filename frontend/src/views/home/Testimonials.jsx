import { useState } from 'react';
import { isDirectVideo, youTubeId } from '../../lib/urls';
import { useStore } from '../../store/store';

function YouTubeTestimonial({ videoId, title }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="relative aspect-video bg-black cursor-pointer" onClick={playing ? undefined : () => setPlaying(true)}>
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="w-full h-full absolute inset-0 border-0"
        />
      ) : (
        <>
          <img src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`} alt={title} loading="lazy" className="w-full h-full object-cover" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="w-14 h-14 rounded-full bg-red-600/90 text-white text-2xl flex items-center justify-center shadow-lg">▶</span>
          </span>
        </>
      )}
    </div>
  );
}

function TestimonialMedia({ testimonial }) {
  const videoId = youTubeId(testimonial.url);
  if (videoId) return <YouTubeTestimonial videoId={videoId} title={testimonial.title} />;
  if (isDirectVideo(testimonial.url)) {
    return <video controls playsInline preload="metadata" src={testimonial.url} className="w-full aspect-video bg-black" />;
  }
  return (
    <a href={testimonial.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center aspect-video bg-slate-800 text-white font-bold text-sm">
      ▶ Watch video ↗
    </a>
  );
}

export default function TestimonialsSection() {
  const testimonials = useStore((s) => s.testimonials);
  const list = testimonials.filter((t) => t.active !== false);

  return (
    <div id="home-testimonials-section" className={`${list.length === 0 ? 'hidden ' : ''}max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-6`}>
      <div className="apna-surface bg-darksurface border border-purple-500/30 rounded-2xl p-4 sm:p-5 shadow-md">
        <h2 className="apna-text-main text-base sm:text-lg font-extrabold text-white">🎬 Testimonials</h2>
        <p className="apna-text-sub text-xs text-slate-400">Real people sharing their experience with NagarSaathi.</p>
        <div id="home-testimonials-list" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
          {list.map((t) => (
            <div key={t.id} className="apna-card bg-darkcard border border-darkborder rounded-2xl overflow-hidden">
              <TestimonialMedia testimonial={t} />
              <div className="p-3">
                <p className="apna-text-main text-sm font-bold text-white">{t.title}</p>
                {t.person && <p className="text-[11px] text-slate-400">— {t.person}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
