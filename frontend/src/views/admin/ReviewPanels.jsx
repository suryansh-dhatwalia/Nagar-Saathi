import { approveListing, deleteListing } from '../../store/actions/listings';
import { approveJobSeeker, approveWelfare, deleteJobSeeker, deleteWelfareSubmission } from '../../store/actions/people';
import { openModal, openPhotoViewer } from '../../store/actions/ui';
import { videoSrc } from '../../lib/media';
import ListingVideo from '../../components/common/ListingVideo';
import { useStore } from '../../store/store';

const EMPTY = 'col-span-full bg-darkcard rounded-2xl border border-darkborder p-8 text-center text-sm text-slate-400';
const openAdminEdit = (type, id) => openModal('adminEdit', { type, id });


/** Photos (tap to enlarge) and the business video, so the admin checks them before approving. */
function PendingMedia({ item }) {
  const meta = useStore((s) => s.serverMeta);
  const photos = Array.isArray(item.photos) ? item.photos : [];
  const videoUrl = videoSrc(item.video, meta);
  if (!photos.length && !videoUrl) return null;
  return (
    <div className="pending-media space-y-2 mb-4">
      {photos.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((src, i) => (
            <img key={i} src={src} alt={`${item.name} photo ${i + 1}`} onClick={() => openPhotoViewer(photos, i)} className="w-20 h-20 object-cover rounded-lg border border-darkborder shrink-0 cursor-zoom-in" />
          ))}
        </div>
      )}
      {videoUrl && (
        <div>
          <p className="text-[11px] font-bold text-violet-300 mb-1">🎬 Business video: please watch before approving</p>
          <ListingVideo video={item.video} meta={meta} className="pending-video w-full max-h-56 rounded-lg bg-black" />
        </div>
      )}
    </div>
  );
}

export function GarmentTags({ item }) {
  const items = Array.isArray(item.garmentItems) ? item.garmentItems : [];
  return items.length ? <p className="text-xs font-bold text-emerald-400 mb-2">👕 {items.join(', ')}</p> : null;
}

export function PendingServicesPanel({ hidden }) {
  const listings = useStore((s) => s.listings);
  const pending = listings.filter((l) => l.status === 'pending');
  return (
    <div id="admin-panel-approvals" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <div id="admin-pending-list" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pending.length === 0 ? (
          <div className={EMPTY}>✔ No pending service verifications.</div>
        ) : (
          pending.map((item) => (
            <div key={item.id} className="apna-card bg-darkcard rounded-2xl border border-emerald-500/40 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="bg-amber-500/20 text-amber-300 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">PENDING SERVICE</span>
                  <span className="text-xs font-bold text-slate-300">
                    {item.category}
                    {item.subCategory ? ' • ' + item.subCategory : ''}
                  </span>
                </div>
                <h4 className="apna-text-main text-base font-extrabold text-white">{item.name}</h4>
                <p className="text-xs font-bold text-emerald-400 mb-1">{item.locality} • {item.phone}</p>
                {item.contributorHandle && (
                  <p className="text-[11px] font-bold text-cyan-400 mb-2">🤝 Contributor: {item.contributorHandle} (+10 Pts on Approval)</p>
                )}
                <GarmentTags item={item} />
                <p className="apna-text-sub text-xs text-slate-300 mb-3">{item.bio}</p>
                <PendingMedia item={item} />
              </div>
              <div className="flex gap-2">
                <button onClick={() => approveListing(item.id)} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 px-3 rounded-xl text-xs transition">
                  ✔ Verify & Make Live
                </button>
                <button onClick={() => openAdminEdit('listing', item.id)} className="bg-sky-500/20 hover:bg-sky-600 text-sky-300 hover:text-white font-bold py-2 px-3 rounded-xl text-xs transition">✏️ Edit</button>
                <button onClick={() => deleteListing(item.id)} className="bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white font-bold py-2 px-3 rounded-xl text-xs transition">
                  Reject
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function PendingJobsPanel({ hidden }) {
  const jobSeekers = useStore((s) => s.jobSeekers);
  const pending = jobSeekers.filter((j) => j.status === 'pending');
  return (
    <div id="admin-panel-pending-jobs" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <div id="admin-pending-jobs-list" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pending.length === 0 ? (
          <div className={EMPTY}>✔ No pending Job Seeker applications.</div>
        ) : (
          pending.map((js) => (
            <div key={js.id} className="apna-card bg-darkcard rounded-2xl border border-amber-500/40 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="bg-amber-500/20 text-amber-300 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">PENDING CANDIDATE</span>
                  <span className="text-xs font-bold text-emerald-400">{js.doingJobNow ? 'Doing Job Now' : 'Idle / Available'}</span>
                </div>
                <h4 className="apna-text-main text-base font-extrabold text-white">{js.name}</h4>
                <p className="text-xs text-slate-400 mb-1">{js.address} • {js.phone}</p>
                <p className="text-xs text-slate-300 mb-1">
                  <strong>Qual:</strong> {js.qualification} | <strong>Exp:</strong> {js.experienceYears}y | <strong>DL:</strong> {js.drivingLicence}
                </p>
                <p className="text-xs text-slate-300 mb-4"><strong>Past Job:</strong> {js.pastJobInfo}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => approveJobSeeker(js.id)} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 px-3 rounded-xl text-xs transition">
                  ✔ Verify & Make Live
                </button>
                <button onClick={() => openAdminEdit('jobseeker', js.id)} className="bg-sky-500/20 hover:bg-sky-600 text-sky-300 hover:text-white font-bold py-2 px-3 rounded-xl text-xs transition">✏️ Edit</button>
                <button onClick={() => deleteJobSeeker(js.id)} className="bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white font-bold py-2 px-3 rounded-xl text-xs transition">
                  Reject
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function WelfarePanel({ hidden }) {
  const submissions = useStore((s) => s.welfareSubmissions);
  return (
    <div id="admin-panel-welfare" className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4`}>
      {submissions.length === 0 ? (
        <div className={EMPTY}>No Blood Donation, Blood Request, or Help Needy submissions yet.</div>
      ) : (
        submissions.map((w) => (
          <div key={w.id} className="apna-card bg-darkcard rounded-2xl border border-rose-500/30 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-extrabold text-rose-400">{w.typeLabel}</span>
                <span className="text-[11px] text-slate-400">{w.date}</span>
              </div>
              <h4 className="apna-text-main font-extrabold text-white text-base">{w.name} {w.bloodGroup ? `(${w.bloodGroup})` : ''}</h4>
              <p className="text-xs text-emerald-400 font-bold mt-0.5">📞 <a href={`tel:${w.phone}`}>{w.phone}</a> • 📍 {w.address}</p>
              {w.type === 'donate_blood' && (
                <p className="text-xs mt-1 flex flex-wrap gap-x-2">
                  <span className={w.active === false ? 'text-amber-300 font-bold' : 'text-emerald-400 font-bold'}>{w.active === false ? '⏸️ Turned off by donor' : '🟢 Listed'}</span>
                  {w.lastDonationDate && <span className="text-slate-300">Last donated: {w.lastDonationDate}</span>}
                  <span className="text-slate-400 break-all">{w.ownerEmail ? '✉️ ' + w.ownerEmail : 'Registered without sign-in'}</span>
                </p>
              )}
              {w.extra && <p className="text-xs text-slate-300 mt-1"><strong>Info:</strong> {w.extra}</p>}
              {w.notes && <p className="text-xs text-slate-400 mt-1">{w.notes}</p>}
            </div>
            <div className="pt-3 mt-3 border-t border-darkborder">
              {w.type === 'need_help' && !w.approved && (
                <button onClick={() => approveWelfare(w.id)} className="w-full mb-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-1.5 rounded-lg transition">✔ Approve for Social Workers</button>
              )}
              <button onClick={() => deleteWelfareSubmission(w.id)} className="w-full bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-bold py-1.5 rounded-lg transition">Remove Record</button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
