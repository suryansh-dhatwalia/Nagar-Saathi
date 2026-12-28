import { videoSrc } from '../../lib/media';

/** A listing's business video. */
export default function ListingVideo({ video, meta, id, className }) {
  const src = videoSrc(video, meta);
  if (!src) return null;
  return <video key={src} id={id} src={src} controls playsInline preload="metadata" className={className} />;
}
