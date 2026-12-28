import { useState } from 'react';
import { deleteEmergencyContact, deleteNews, deleteServiceCentre, saveEmergencyContact, saveNews, saveServiceCentre, setNewsPublished } from '../../store/actions/adminContent';
import { createBannerFromInquiry } from '../../store/actions/ads';
import { deleteListing } from '../../store/actions/listings';
import { adminAddContributor, adminDeleteContributor, adminUpdateContributor, deleteJobSeeker } from '../../store/actions/people';
import { openJobSeekerProfile, openListingProfile, openModal } from '../../store/actions/ui';
import { useStore } from '../../store/store';
import { subTagsOf } from '../../lib/cms';

const EMPTY = 'col-span-full bg-darkcard rounded-2xl border border-darkborder p-8 text-center text-sm text-slate-400';
const INPUT = 'apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500';
const openAdminEdit = (type, id) => openModal('adminEdit', { type, id });

// ---------- Emergency numbers ----------

const EMPTY_EMERGENCY = { label: '', number: '', dept: '', color: 'rose' };

export function EmergencyPanel({ hidden }) {
  const contacts = useStore((s) => s.emergencyContacts);
  const [editId, setEditId] = useState('');
  const [form, setForm] = useState(EMPTY_EMERGENCY);
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const reset = () => {
    setEditId('');
    setForm(EMPTY_EMERGENCY);
  };
  const edit = (em) => {
    setEditId(em.id);
    setForm({ label: em.label, number: em.number, dept: em.dept, color: em.color });
  };
  const handleSubmit = (event) => {
    event.preventDefault();
    saveEmergencyContact(editId, form);
    reset();
  };
  const editing = editId ? contacts.find((c) => c.id === editId) : null;

  return (
    <div id="admin-panel-emergency" className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 lg:grid-cols-3 gap-6`}>
      <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-5 h-fit">
        <h3 id="em-form-title" className="apna-text-main text-base font-extrabold text-white mb-1">
          {editId ? `Edit Helpline: ${editing ? editing.label : form.label}` : 'Add / Edit Emergency Number'}
        </h3>
        <p className="apna-text-muted text-xs text-slate-400 mb-4">Update Fire Brigade, Police, Ambulance, or add new emergency helplines.</p>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <input type="hidden" id="em-edit-id" value={editId} />
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Helpline Label *</label>{' '}
            <input type="text" id="em-label" required placeholder="e.g. Fire Brigade" className={INPUT} {...field('label')} />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Phone Number *</label>{' '}
            <input type="text" id="em-number" required placeholder="e.g. 101" className={INPUT} {...field('number')} />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Station / Note *</label>{' '}
            <input type="text" id="em-dept" required placeholder="e.g. Tinsukia Fire Station (24x7)" className={INPUT} {...field('dept')} />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Color Tag *</label>{' '}
            <select id="em-color" className="apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-slate-200 focus:outline-none focus:border-emerald-500" {...field('color')}>
              <option value="rose">Crimson Red (Fire / Critical)</option>
              <option value="blue">Police Blue</option>
              <option value="emerald">Emerald Green (Ambulance)</option>
              <option value="amber">Amber Gold (Utility / Helpline)</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold py-2.5 rounded-xl text-sm transition">
              Save Number
            </button>{' '}
            <button type="button" id="em-cancel-edit" onClick={reset} className={`${editId ? '' : 'hidden '}bg-darkcard text-slate-200 border border-darkborder font-bold px-3.5 py-2.5 rounded-xl text-xs`}>
              Cancel
            </button>
          </div>
        </form>
      </div>
      <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4" id="admin-emergency-list">
        {contacts.map((em) => (
          <div key={em.id} className="apna-card bg-darkcard rounded-2xl border border-darkborder p-4 flex flex-col justify-between">
            <div>
              <span className="text-xs font-extrabold uppercase text-rose-400">{em.label}</span>
              <p className="apna-text-main text-2xl font-extrabold text-white mt-0.5">{em.number}</p>
              <p className="text-xs text-slate-400 mt-1 mb-3">{em.dept}</p>
            </div>
            <div className="flex gap-2 pt-2 border-t border-darkborder">
              <button onClick={() => edit(em)} className="flex-1 bg-slate-800 hover:bg-emerald-600 text-white text-xs font-bold py-2 rounded-xl transition">Edit</button>
              <button onClick={() => deleteEmergencyContact(em.id)} className="bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-bold px-3 py-2 rounded-xl transition">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Authorised service centres ----------

const EMPTY_CENTRE = { name: '', brand: '', category: '', address: '', phone: '', hours: '', city: '' };

export function CentresPanel({ hidden }) {
  const centres = useStore((s) => s.serviceCentres);
  const centreCategories = useStore((s) => s.lists.centreCategories);
  const cities = useStore((s) => s.cities);
  const activeCity = useStore((s) => s.activeCity);
  const [editId, setEditId] = useState('');
  const [form, setForm] = useState(EMPTY_CENTRE);
  // A category or city that is no longer in the list stays as it was when editing.
  const categoryOptions = form.category && !centreCategories.includes(form.category) ? [form.category, ...centreCategories] : centreCategories;
  const category = form.category || centreCategories[0] || '';
  const city = form.city || activeCity;
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const reset = () => {
    setEditId('');
    setForm(EMPTY_CENTRE);
  };
  const edit = (sc) => {
    setEditId(sc.id);
    setForm({ name: sc.name, brand: sc.brand, category: sc.category, address: sc.address, phone: sc.phone, hours: sc.hours, city: sc.city || 'Tinsukia' });
  };
  const handleSubmit = (event) => {
    event.preventDefault();
    saveServiceCentre(editId, { ...form, category, city });
    reset();
  };

  return (
    <div id="admin-panel-centres" className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 lg:grid-cols-3 gap-6`}>
      <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-5 h-fit">
        <h3 id="centre-form-title" className="apna-text-main text-base font-extrabold text-white mb-1">{editId ? 'Edit Service Centre' : 'Add Authorised Service Centre'}</h3>
        <p className="apna-text-muted text-xs text-slate-400 mb-4">Official brand warranty & repair centres. Each centre shows on its city's pages.</p>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <input type="hidden" id="centre-edit-id" value={editId} />
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">City *</label>{' '}
            <select id="centre-city" value={city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-slate-200">
              {cities.map((c) => (
                <option key={c.value} value={c.value}>{c.value}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Centre Name *</label>{' '}
            <input type="text" id="centre-name" required placeholder="e.g. HP World & Authorised Care" className={INPUT} {...field('name')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Brand *</label>{' '}
              <input type="text" id="centre-brand" required placeholder="HP / Samsung" className={INPUT} {...field('brand')} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Category *</label>{' '}
              <select id="centre-category" className="apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-xs text-slate-200 focus:outline-none focus:border-emerald-500" value={category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Full Address *</label>{' '}
            <input type="text" id="centre-address" required placeholder="GNB Road, Tinsukia" className={INPUT} {...field('address')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Phone *</label>{' '}
              <input type="tel" id="centre-phone" required placeholder="0374-2335566" className={INPUT} {...field('phone')} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Hours *</label>{' '}
              <input type="text" id="centre-hours" required placeholder="10 AM - 6 PM" className={INPUT} {...field('hours')} />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-xl text-sm transition">
              Save Centre
            </button>{' '}
            <button type="button" id="centre-cancel-edit" onClick={reset} className={`${editId ? '' : 'hidden '}bg-darkcard text-slate-200 border border-darkborder font-bold px-3.5 py-2.5 rounded-xl text-xs`}>
              Cancel
            </button>
          </div>
        </form>
      </div>
      <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4" id="admin-centres-list">
        {centres.length === 0 ? (
          <div className={EMPTY}>No authorised service centres added yet.</div>
        ) : (
          centres.map((sc) => (
            <div key={sc.id} className="apna-card bg-darkcard rounded-2xl border border-darkborder p-4 flex flex-col justify-between">
              <div>
                <span className="text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded">{sc.brand}</span>
                <h4 className="apna-text-main font-extrabold text-white text-sm mt-1.5">{sc.name}</h4>
                <p className="text-xs text-slate-400 mt-1">{sc.address}</p>
                <p className="text-xs font-bold text-slate-300 mt-1">📞 {sc.phone}</p>
              </div>
              <div className="flex gap-2 pt-3 mt-3 border-t border-darkborder">
                <button onClick={() => edit(sc)} className="flex-1 bg-slate-800 hover:bg-emerald-600 text-white text-xs font-bold py-2 rounded-xl transition">Edit</button>
                <button onClick={() => deleteServiceCentre(sc.id)} className="bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-bold px-3 py-2 rounded-xl transition">Delete</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ---------- News ----------

const EMPTY_NEWS = { title: '', source: '', tag: '', url: '', summary: '', city: '', published: true };

export function NewsPanel({ hidden }) {
  const newsItems = useStore((s) => s.newsItems);
  const tags = useStore((s) => s.lists.newsTags);
  const cities = useStore((s) => s.cities);
  const activeCity = useStore((s) => s.activeCity);
  const [form, setForm] = useState({ ...EMPTY_NEWS, city: activeCity });
  const [editId, setEditId] = useState(null);
  const [show, setShow] = useState('all'); // all | published | drafts
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const tag = tags.includes(form.tag) ? form.tag : tags[0] || '';
  const drafts = newsItems.filter((n) => n.published === false).length;
  const list = newsItems.filter((n) => show === 'all' || (show === 'drafts' ? n.published === false : n.published !== false));

  const submit = (published) => (event) => {
    event.preventDefault();
    if (saveNews(editId, { ...form, tag, published })) {
      setForm({ ...EMPTY_NEWS, city: form.city });
      setEditId(null);
    }
  };
  const edit = (n) => {
    setEditId(n.id);
    setForm({ ...EMPTY_NEWS, ...n, city: n.city || activeCity, summary: n.summary || '', source: n.source || '', url: n.url || '' });
    document.getElementById('admin-panel-news')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div id="admin-panel-news" className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 lg:grid-cols-3 gap-6`}>
      <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-5 h-fit">
        <h3 className="apna-text-main text-base font-extrabold text-white mb-1">{editId ? '✏️ Edit News' : 'Add City News'}</h3>
        <p className="apna-text-muted text-xs text-slate-400 mb-4">Publish now, or save a draft that only admins can see and publish later. News shows on the Home page and the News page of its city.</p>
        <form onSubmit={submit(true)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Headline *</label>{' '}
            <input type="text" id="news-title" required maxLength="200" placeholder="e.g. Tinsukia New Flyover Update" className={INPUT} {...field('title')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Source</label>{' '}
              <input type="text" id="news-source" maxLength="100" placeholder="Assam Tribune" className={INPUT} {...field('source')} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Tag *</label>{' '}
              <select id="news-tag" value={tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} className="apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-slate-200 focus:outline-none focus:border-emerald-500">
                {tags.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">City *</label>{' '}
            <select id="news-city" {...field('city')} className="apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-slate-200">
              {cities.map((c) => (
                <option key={c.value} value={c.value}>{c.value}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">News link (URL)</label>{' '}
            <input type="url" id="news-url" maxLength="500" placeholder="https://..." className={INPUT} {...field('url')} />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Summary</label>{' '}
            <textarea id="news-summary" rows="3" maxLength="600" placeholder="Brief 1–2 line summary..." className={INPUT} {...field('summary')}></textarea>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" id="news-publish" className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-xl text-sm transition">{editId ? 'Save & Publish' : 'Publish'}</button>
            <button type="button" id="news-draft" onClick={submit(false)} className="bg-darkcard border border-darkborder hover:border-amber-500 text-slate-200 font-bold py-2.5 rounded-xl text-sm transition">Save as Draft</button>
          </div>
          {editId && (
            <button type="button" onClick={() => { setEditId(null); setForm({ ...EMPTY_NEWS, city: activeCity }); }} className="w-full text-xs font-bold text-slate-400 hover:text-white">Cancel editing</button>
          )}
        </form>
      </div>
      <div className="lg:col-span-2 space-y-3">
        <div className="flex flex-wrap gap-2">
          {[['all', `All (${newsItems.length})`], ['published', `Published (${newsItems.length - drafts})`], ['drafts', `Drafts (${drafts})`]].map(([key, label]) => (
            <button key={key} type="button" id={`news-show-${key}`} onClick={() => setShow(key)} className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${show === key ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-darkcard text-slate-300 border-darkborder'}`}>{label}</button>
          ))}
        </div>
        <div id="admin-news-list" className="space-y-3">
          {list.length === 0 ? (
            <div className="bg-darkcard rounded-2xl border border-darkborder p-8 text-center text-sm text-slate-400">No news here yet.</div>
          ) : (
            list.map((n) => {
              const draft = n.published === false;
              return (
                <div key={n.id} className={`apna-card bg-darkcard rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${draft ? 'border-dashed border-amber-500/50' : 'border-darkborder'}`}>
                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-[10px] font-extrabold uppercase bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded">{[n.tag, n.source].filter(Boolean).join(' • ')}</span>
                      <span className="text-[10px] font-extrabold uppercase bg-sky-500/15 text-sky-300 px-2 py-0.5 rounded">{n.city || 'Tinsukia'}</span>
                      {draft && <span className="news-draft-badge text-[10px] font-extrabold uppercase bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded">Draft</span>}
                    </div>
                    <h4 className="apna-text-main font-bold text-white text-sm mt-1">{n.title}</h4>
                    {n.url && <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-xs text-emerald-400 hover:underline break-all">{n.url}</a>}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button onClick={() => setNewsPublished(n.id, draft)} className={`text-xs font-bold px-3 py-2 rounded-xl ${draft ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'}`}>{draft ? 'Publish' : 'Unpublish'}</button>
                    <button onClick={() => edit(n)} className="bg-darksurface border border-darkborder text-slate-200 text-xs font-bold px-3 py-2 rounded-xl">Edit</button>
                    <button onClick={() => window.confirm('Delete this news post?') && deleteNews(n.id)} className="bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-bold px-3 py-2 rounded-xl transition">Delete</button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Live listings ----------

export function LiveListingsPanel({ hidden }) {
  const listings = useStore((s) => s.listings);
  const jobSeekers = useStore((s) => s.jobSeekers);
  const liveServices = listings.filter((l) => l.status === 'approved');
  const liveCandidates = jobSeekers.filter((j) => j.status === 'approved');

  return (
    <div id="admin-panel-live" className={hidden ? 'hidden' : ''}>
      <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="bg-darkcard border-b border-darkborder text-xs font-bold uppercase text-slate-400">
                <th className="py-3.5 px-4">Name & Contact</th>
                <th className="py-3.5 px-4">Category / Specialization</th>
                <th className="py-3.5 px-4">Portal</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="admin-live-table" className="divide-y divide-darkborder text-sm">
              {liveServices.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-4"><p className="apna-text-main font-bold text-white">{item.name}</p><p className="text-xs text-slate-400">{item.phone}</p></td>
                  <td className="py-3 px-4">
                    <span className="text-xs font-semibold text-emerald-400">
                      {item.category}
                      {subTagsOf(item).length ? ' (' + subTagsOf(item).join(', ') + ')' : ''}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-300">Service Directory</td>
                  <td className="py-3 px-4 text-xs text-slate-400">{item.locality}</td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button onClick={() => openListingProfile(item.id)} className="text-xs font-bold text-emerald-400 hover:underline">Preview</button>{' '}
                    <button onClick={() => openAdminEdit('listing', item.id)} className="text-xs font-bold text-sky-400 hover:underline">✏️ Edit</button>{' '}
                    <button onClick={() => deleteListing(item.id)} className="text-xs font-bold text-rose-400 hover:underline">Remove</button>
                  </td>
                </tr>
              ))}
              {liveCandidates.map((js) => (
                <tr key={js.id}>
                  <td className="py-3 px-4"><p className="apna-text-main font-bold text-white">{js.name}</p><p className="text-xs text-slate-400">{js.phone}</p></td>
                  <td className="py-3 px-4"><span className="text-xs font-semibold text-amber-400">{js.qualification} ({js.experienceYears}y)</span></td>
                  <td className="py-3 px-4 text-xs text-slate-300">Job Seeker</td>
                  <td className="py-3 px-4 text-xs text-slate-400">{js.address}</td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button onClick={() => openJobSeekerProfile(js.id)} className="text-xs font-bold text-emerald-400 hover:underline">Preview</button>{' '}
                    <button onClick={() => openAdminEdit('jobseeker', js.id)} className="text-xs font-bold text-sky-400 hover:underline">✏️ Edit</button>{' '}
                    <button onClick={() => deleteJobSeeker(js.id)} className="text-xs font-bold text-rose-400 hover:underline">Remove</button>
                  </td>
                </tr>
              ))}
              {liveServices.length + liveCandidates.length === 0 && (
                <tr><td colSpan="5" className="py-6 text-center text-xs text-slate-400">No live listings yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------- Ad inquiries & contributors ----------

export function InquiriesPanel({ hidden }) {
  const inquiries = useStore((s) => s.inquiries);
  return (
    <div id="admin-panel-inquiries" className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 md:grid-cols-2 gap-4`}>
      {inquiries.length === 0 ? (
        <div className={EMPTY}>No advertisement inquiries received yet.</div>
      ) : (
        inquiries.map((inq) => (
          <div key={inq.id} className="apna-card bg-darkcard rounded-2xl border border-darkborder p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-amber-400">{inq.slot}</span>
              <span className="text-[11px] text-slate-400">{inq.date}</span>
            </div>
            <h4 className="apna-text-main font-extrabold text-white text-base">{inq.business}</h4>
            <p className="text-xs text-slate-300 mt-1">{inq.name} • <a href={`tel:${inq.phone}`} className="text-emerald-400 font-bold">{inq.phone}</a></p>
            <p className="text-xs text-slate-400 mt-2">{inq.message}</p>
            <button onClick={() => createBannerFromInquiry(inq.id)} className="mt-3 w-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2 rounded-xl transition">📢 Create banner for this order</button>
          </div>
        ))
      )}
    </div>
  );
}

const EMPTY_CONTRIBUTOR = { name: '', phone: '', area: '', points: 0 };

/** Contributor form used for both "add" and "edit". */
function ContributorForm({ initial, onSave, onCancel, submitLabel, idPrefix }) {
  const [form, setForm] = useState(initial);
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (onSave(form) && !onCancel) setForm(EMPTY_CONTRIBUTOR);
      }}
      className="grid grid-cols-1 sm:grid-cols-2 gap-2"
    >
      <input id={`${idPrefix}-name`} required maxLength="60" placeholder="Full name" className={INPUT} {...field('name')} />
      <input id={`${idPrefix}-phone`} required inputMode="numeric" maxLength="14" placeholder="10-digit mobile" className={INPUT} {...field('phone')} />
      <input id={`${idPrefix}-area`} required maxLength="80" placeholder="Area / locality" className={INPUT} {...field('area')} />
      <label className="flex items-center gap-2 text-xs font-bold text-slate-300">
        Points
        <input id={`${idPrefix}-points`} type="number" min="0" step="1" className={INPUT} {...field('points')} />
      </label>
      <div className="sm:col-span-2 flex gap-2">
        <button type="submit" id={`${idPrefix}-save`} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl">{submitLabel}</button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="bg-darkcard border border-darkborder text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl">Cancel</button>
        )}
      </div>
    </form>
  );
}

export function ContributorsPanel({ hidden }) {
  const contributors = useStore((s) => s.contributors);
  const listings = useStore((s) => s.listings);
  const [query, setQuery] = useState('');
  const [editId, setEditId] = useState('');
  const q = query.trim().toLowerCase();
  const shown = contributors.filter((c) => !q || [c.name, c.handle, c.phone, c.area].some((v) => String(v || '').toLowerCase().includes(q)));
  const listingCount = (handle) => listings.filter((l) => l.contributorHandle === handle).length;

  return (
    <div id="admin-panel-contributors" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-sm font-extrabold text-white mb-1">➕ Add a contributor</h3>
        <p className="text-xs text-slate-400 mb-3">For someone who registered by phone or in person. Their Contributor Name (e.g. @rahul_das_tsk07) is made automatically.</p>
        <ContributorForm initial={EMPTY_CONTRIBUTOR} onSave={adminAddContributor} submitLabel="Add Contributor" idPrefix="contrib-new" />
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <p className="text-xs font-bold text-slate-400">{contributors.length} contributors{q ? ` • ${shown.length} match` : ''}</p>
        <input id="contrib-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, @name, mobile or area" className={INPUT + ' sm:max-w-xs'} />
      </div>
      <div id="contrib-admin-list" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {shown.length === 0 ? (
          <div className={EMPTY}>{contributors.length ? 'No contributor matches your search.' : 'No registered contributors yet.'}</div>
        ) : (
          shown.map((c) => (
            <div key={c.id || c.handle} className="apna-card bg-darkcard rounded-2xl border border-cyan-500/30 p-4">
              {editId === c.id ? (
                <>
                  <p className="text-xs font-bold text-cyan-400 mb-2">✏️ Editing {c.handle}</p>
                  <ContributorForm
                    initial={{ name: c.name || '', phone: c.phone || '', area: c.area || '', points: c.points || 0 }}
                    onSave={(form) => adminUpdateContributor(c.id, form) && (setEditId(''), true)}
                    onCancel={() => setEditId('')}
                    submitLabel="Save changes"
                    idPrefix="contrib-edit"
                  />
                </>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="apna-text-main font-extrabold text-white text-sm break-words">{c.name}</h4>
                      <p className="text-xs font-bold text-cyan-400 break-all">{c.handle}</p>
                      <p className="text-xs text-slate-400 mt-0.5 break-words">📞 {c.phone} • 📍 {c.area}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{listingCount(c.handle)} listing(s) • {c.approvedCount || 0} approved{c.joinedDate ? ` • joined ${c.joinedDate}` : ''}</p>
                    </div>
                    <div className="text-right bg-amber-500/15 border border-amber-500/30 px-3 py-1.5 rounded-xl shrink-0">
                      <span className="text-base font-extrabold text-amber-400 block">{c.points || 0}</span>
                      <span className="text-[10px] text-amber-200 uppercase font-bold">Pts</span>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button type="button" onClick={() => setEditId(c.id)} className="flex-1 bg-sky-500/20 hover:bg-sky-600 text-sky-300 hover:text-white font-bold py-2 rounded-xl text-xs">✏️ Edit</button>
                    <button type="button" onClick={() => adminDeleteContributor(c.id)} className="flex-1 bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white font-bold py-2 rounded-xl text-xs">🗑️ Delete</button>
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
