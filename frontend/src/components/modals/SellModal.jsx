import { useRef, useState } from 'react';
import { compressImageToJpeg } from '../../lib/files';
import { MAX_MARKET_PHOTOS, submitMarketItem } from '../../store/actions/market';
import { showToast } from '../../store/actions/toast';
import { closeModal, openPhotoViewer } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const close = () => closeModal('sell');
const INPUT = 'apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-violet-500';

/** The sell form. Re-mounted (and so cleared) every time the modal opens. */
function SellForm() {
  const [photos, setPhotos] = useState([]);
  const busy = useRef(false);

  const addPhotos = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    const room = MAX_MARKET_PHOTOS - photos.length;
    if (room <= 0) {
      showToast('Maximum 3 photos allowed.', 'error');
      return;
    }
    if (busy.current) {
      showToast('Please wait, photos are still being added.', 'error');
      return;
    }
    busy.current = true;
    const added = [];
    try {
      for (const file of files.slice(0, room)) {
        if (photos.length + added.length >= MAX_MARKET_PHOTOS) break;
        try {
          added.push(await compressImageToJpeg(file));
        } catch {
          showToast('Could not use "' + file.name + '". Please choose a JPG, PNG or WebP photo.', 'error');
        }
      }
    } finally {
      busy.current = false;
    }
    if (files.length > room) showToast('Only 3 photos are allowed. Extra photos were skipped.', 'error');
    setPhotos((prev) => [...prev, ...added].slice(0, MAX_MARKET_PHOTOS));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy.current) {
      showToast('Photos are still being added. Please wait a moment.', 'error');
      return;
    }
    const el = e.currentTarget.elements;
    submitMarketItem(
      { name: el['mk-name'].value, contact: el['mk-contact'].value, price: el['mk-price'].value, details: el['mk-details'].value },
      photos,
    );
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Product name *</label>
        <input type="text" id="mk-name" required maxLength="80" placeholder="e.g. Samsung 43 inch LED TV" className={INPUT} />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Photos * (minimum 1, maximum 3)</label>{' '}
        <input
          type="file"
          id="mk-photo-input"
          accept="image/*"
          multiple
          onChange={addPhotos}
          className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-violet-600 file:text-white file:font-bold"
        />
        <div id="mk-previews" className="flex gap-2 mt-2">
          {photos.map((p, i) => (
            <div key={i} className="relative w-20 h-20">
              <img src={p} alt={`Photo ${i + 1}`} onClick={() => openPhotoViewer(photos, i)} className="w-20 h-20 object-cover rounded-lg border border-darkborder cursor-zoom-in" />
              <button
                type="button"
                onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                aria-label="Remove photo"
                className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white text-[10px] font-bold w-5 h-5 rounded-full"
              >
                ✕
              </button>
            </div>
          ))}
          {photos.length < MAX_MARKET_PHOTOS ? (
            <p className="text-[11px] text-slate-400 self-center">{photos.length}/3 photos</p>
          ) : (
            <p className="text-[11px] text-emerald-400 self-center">3/3 photos</p>
          )}
        </div>
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Contact details * (phone / WhatsApp number)</label>
        <input type="text" id="mk-contact" required maxLength="100" placeholder="e.g. 9876543210" className={INPUT} />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Sale price (₹) *</label>
        <input type="number" id="mk-price" required min="1" max="10000000" step="1" placeholder="e.g. 8500" className={INPUT} />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Product details *</label>
        <textarea id="mk-details" required rows="4" maxLength="600" placeholder="Condition, age, brand, reason for selling, any defects..." className={INPUT}></textarea>
      </div>
      <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5">
        Your post goes live only after admin approval. It is linked to your verified email, and only you can delete it (for example, once it is sold).
      </p>
      <button type="submit" className="w-full bg-violet-600 hover:bg-violet-500 text-white font-extrabold py-3 rounded-xl text-sm transition">
        Submit for Approval
      </button>
    </form>
  );
}

/** "Sell Used Item" modal (Google-verified sellers only). */
export default function SellModal() {
  const openState = useStore((s) => s.modals.sell);
  const user = useStore((s) => s.loggedInUser);
  return (
    <div id="market-sell-modal" className={`${openState ? '' : 'hidden '}fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl w-full max-w-lg my-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 p-5 border-b border-darkborder">
          <div>
            <span className="bg-violet-500/20 text-violet-300 border border-violet-500/40 px-3 py-0.5 rounded-full text-[11px] font-bold">Sell Used Item</span>
            <h3 className="apna-text-main text-lg font-extrabold text-white mt-1">Post your item</h3>
            <p id="mk-posting-as" className="text-[11px] text-emerald-400 font-semibold mt-0.5">
              {openState && user ? '✔ Posting as ' + user.name + ' (' + user.email + ')' : ''}
            </p>
          </div>
          <button onClick={close} className="text-slate-400 hover:text-white text-xl font-bold" aria-label="Close">
            ✕
          </button>
        </div>
        <SellForm key={openState ? openState.nonce : 'closed'} />
      </div>
    </div>
  );
}
