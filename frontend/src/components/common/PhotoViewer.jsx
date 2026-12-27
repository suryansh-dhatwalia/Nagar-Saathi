import { useEffect, useRef } from 'react';
import { closePhotoViewer, stepPhotoViewer } from '../../store/actions/ui';
import { useStore } from '../../store/store';

/**
 * Full-screen photo viewer used everywhere (public pages and admin). Tap outside the photo,
 * press Esc or ✕ to close; arrows, ← / → keys or a swipe move between photos.
 */
/** True when a click on the (object-fit: contain) image landed on the photo itself, not the empty band. */
function onPhoto(event) {
  const img = event.currentTarget;
  const box = img.getBoundingClientRect();
  if (!img.naturalWidth || !img.naturalHeight) return true;
  const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  const left = box.left + (box.width - w) / 2;
  const top = box.top + (box.height - h) / 2;
  return event.clientX >= left && event.clientX <= left + w && event.clientY >= top && event.clientY <= top + h;
}

export default function PhotoViewer() {
  const viewer = useStore((s) => s.photoViewer);
  const touchX = useRef(null);

  useEffect(() => {
    if (!viewer) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closePhotoViewer();
      else if (e.key === 'ArrowRight') stepPhotoViewer(1);
      else if (e.key === 'ArrowLeft') stepPhotoViewer(-1);
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [viewer]);

  if (!viewer) return null;
  const { photos, index } = viewer;
  const many = photos.length > 1;
  const arrow = 'absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-2xl font-bold flex items-center justify-center';

  return (
    <div
      id="photo-viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Photo"
      className="fixed inset-0 z-[100] bg-black flex items-center justify-center px-2 pt-16 pb-12 sm:px-16 sm:pt-16 sm:pb-14"
      onClick={closePhotoViewer}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null || !many) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) stepPhotoViewer(dx < 0 ? 1 : -1);
      }}
    >
      <img
        id="photo-viewer-img"
        src={photos[index]}
        alt={`Photo ${index + 1} of ${photos.length}`}
        className="w-full h-full object-contain select-none"
        onClick={(e) => {
          // The image box fills the screen; a tap on the dark band beside the photo still closes.
          e.stopPropagation();
          if (!onPhoto(e)) closePhotoViewer();
        }}
        draggable="false"
      />
      <button type="button" id="photo-viewer-close" aria-label="Close" onClick={closePhotoViewer} className="absolute top-3 right-3 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-xl font-bold">✕</button>
      {many && (
        <>
          <button type="button" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); stepPhotoViewer(-1); }} className={`${arrow} left-2 sm:left-4`}>‹</button>
          <button type="button" id="photo-viewer-next" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); stepPhotoViewer(1); }} className={`${arrow} right-2 sm:right-4`}>›</button>
          <span id="photo-viewer-count" className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/60 text-white text-xs font-bold px-3 py-1 rounded-full">{index + 1} / {photos.length}</span>
        </>
      )}
    </div>
  );
}
