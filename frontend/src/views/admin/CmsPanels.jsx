import { useState } from 'react';
import { DEFAULT_CITY } from '../../constants/content';
import { CITY_GUIDE_TYPES, DEFAULT_CITIES, DEFAULT_HOME_CATEGORIES, DEFAULT_LISTS, DEFAULT_LOGO, DEFAULT_SITE_CONTENT, LIST_INFO, subCategoriesOf, subCategoryMode } from '../../lib/cms';
import { cityOf } from '../../lib/city';
import { compressImageToJpeg } from '../../lib/files';
import { makeId } from '../../lib/format';
import { saveCities, saveCityGuide, saveHomeCategories, saveList, saveLocalities, saveSiteContent, saveSubCategories, saveSubCategoryMode } from '../../store/actions/cms';
import { showToast } from '../../store/actions/toast';
import { useStore } from '../../store/store';

/**
 * CMS sections of the admin panel: the website's own text and branding, cities and their
 * localities, the City Guide, editable lists and sub-categories. Everything saves to the
 * server and shows on the public site at once.
 */

export const INPUT = 'apna-input w-full px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500';
const BTN = 'bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl';
const BTN_GHOST = 'bg-darkcard border border-darkborder hover:border-emerald-500 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl';

export function Card({ title, help, children, className = '', id }) {
  return (
    <div id={id} className={`apna-surface bg-darksurface border border-darkborder rounded-2xl p-4 sm:p-5 ${className}`}>
      {title && <h3 className="apna-text-main text-base font-extrabold text-white">{title}</h3>}
      {help && <p className="apna-text-sub text-xs text-slate-400 mt-1 leading-relaxed">{help}</p>}
      <div className={title || help ? 'mt-4' : ''}>{children}</div>
    </div>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-bold text-slate-300 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-slate-500 mt-1">{hint}</span>}
    </label>
  );
}

/** An editable list of short texts (add, rename, move, remove), saved with one button. */
export function ListEditor({ id, items, onSave, placeholder = 'New item', maxLength = 80, emptyText = 'No items yet.' }) {
  const [draft, setDraft] = useState(null); // null = not editing (shows `items`)
  const [newItem, setNewItem] = useState('');
  const [busy, setBusy] = useState(false);
  const list = draft || items;
  const change = (next) => setDraft(next);
  const add = () => {
    const value = newItem.trim();
    if (!value) return;
    if (list.some((x) => x.toLowerCase() === value.toLowerCase())) {
      showToast('This is already in the list.', 'error');
      return;
    }
    change([...list, value]);
    setNewItem('');
  };
  const move = (index, by) => {
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    change(next);
  };
  const save = async () => {
    const cleaned = list.map((x) => x.trim()).filter(Boolean);
    setBusy(true);
    if (await onSave(cleaned)) setDraft(null);
    setBusy(false);
  };

  return (
    <div id={id} className="space-y-2">
      {list.length === 0 && <p className="text-xs text-slate-400">{emptyText}</p>}
      <ul className="space-y-1.5">
        {list.map((item, index) => (
          <li key={index} className="flex items-center gap-1.5">
            <input
              value={item}
              maxLength={maxLength}
              aria-label={`Item ${index + 1}`}
              onChange={(e) => change(list.map((x, i) => (i === index ? e.target.value : x)))}
              className="apna-input flex-1 min-w-0 px-3 py-2 bg-darkcard border border-darkborder rounded-lg text-xs text-white"
            />
            <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up" className="w-8 h-8 rounded-lg bg-darkcard border border-darkborder text-slate-300 disabled:opacity-30">↑</button>
            <button type="button" onClick={() => move(index, 1)} disabled={index === list.length - 1} aria-label="Move down" className="w-8 h-8 rounded-lg bg-darkcard border border-darkborder text-slate-300 disabled:opacity-30">↓</button>
            <button type="button" onClick={() => change(list.filter((_, i) => i !== index))} aria-label="Remove" className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold">✕</button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input
          value={newItem}
          maxLength={maxLength}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className="apna-input flex-1 min-w-0 px-3 py-2 bg-darkcard border border-darkborder rounded-lg text-xs text-white"
        />
        <button type="button" onClick={add} className={BTN_GHOST}>+ Add</button>
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="button" onClick={save} disabled={busy || !draft} className={BTN}>{busy ? 'Saving…' : 'Save list'}</button>
        {draft && (
          <button type="button" onClick={() => setDraft(null)} className="text-xs font-bold text-slate-400 hover:text-white">Undo changes</button>
        )}
        {draft && <span className="text-[11px] text-amber-300">Unsaved changes</span>}
      </div>
    </div>
  );
}

// ---------- Website content & branding ----------

const TEXT_FIELDS = [
  ['Branding', [
    ['siteName', 'Website name', 'Shown in the header and footer.', 60],
    ['tagline', 'Tagline (under the logo)', 'Leave empty to hide.', 80],
  ]],
  ['Contact details (footer)', [
    ['helpdeskEmail', 'Helpdesk email', 'Also where people ask to remove a listing.', 120],
    ['helpdeskPhone', 'Helpdesk phone', 'Optional.', 40],
    ['whatsapp', 'WhatsApp number', 'With country code, e.g. +91 98765 43210. Optional.', 40],
    ['address', 'Office address', 'Optional. Several lines allowed.', 300, true],
  ]],
  ['Footer text', [
    ['footerAbout', 'About the website', '', 600, true],
    ['footerNote', 'Small line at the bottom right', '', 120],
    ['copyright', 'Copyright line (after © year)', '', 160],
  ]],
  ['Social media links (footer)', [
    ['facebook', 'Facebook page link', 'https://…', 300],
    ['instagram', 'Instagram link', 'https://…', 300],
    ['youtube', 'YouTube channel link', 'https://…', 300],
    ['twitter', 'X (Twitter) link', 'https://…', 300],
  ]],
  ['Google search & browser tab', [
    ['seoTitle', 'Page title (browser tab and Google results)', '', 120],
    ['seoDescription', 'Description for Google results', 'About 150 characters.', 300, true],
  ]],
];

export function SiteContentPanel({ hidden }) {
  const saved = useStore((s) => s.siteContent);
  const dataVersion = useStore((s) => s.dataVersion);
  return (
    <div id="admin-panel-sitecontent" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      {/* Re-mounted when data reloads so the form shows what the server holds. */}
      <SiteContentForm key={dataVersion} saved={saved} />
    </div>
  );
}

function SiteContentForm({ saved }) {
  const [form, setForm] = useState(saved);
  const [busy, setBusy] = useState(false);
  const changed = JSON.stringify(form) !== JSON.stringify(saved);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const pickLogo = async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please choose an image (PNG, JPG or WebP).', 'error');
      return;
    }
    try {
      // PNG keeps a transparent background; large photos are resized to stay small.
      const logo = file.type === 'image/png' && file.size < 250 * 1024 ? await readAsDataUrl(file) : await compressImageToJpeg(file, { maxSide: 400, quality: 0.85 });
      setForm((prev) => ({ ...prev, logo }));
    } catch {
      showToast('This image could not be used. Please try another file.', 'error');
    }
  };

  const save = async (event) => {
    event.preventDefault();
    if (!form.siteName.trim()) {
      showToast('Website name cannot be empty.', 'error');
      return;
    }
    setBusy(true);
    await saveSiteContent(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])));
    setBusy(false);
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <Card
        title="🎨 Website Content & Branding"
        help="Change the logo, name, contact details, footer text, social links and the announcement bar. Changes show on the website for everyone as soon as you save."
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-24 h-24 rounded-2xl bg-white border border-darkborder flex items-center justify-center overflow-hidden shrink-0">
            <img id="cms-logo-preview" src={form.logo || DEFAULT_LOGO} alt="Logo preview" className="max-w-full max-h-full object-contain" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-300">Logo (also the browser-tab icon)</p>
            <div className="flex flex-wrap gap-2">
              <label className={`${BTN} cursor-pointer inline-block`}>
                Upload new logo
                <input id="cms-logo-file" type="file" accept="image/png,image/jpeg,image/webp" onChange={pickLogo} className="hidden" />
              </label>
              {form.logo && (
                <button type="button" onClick={() => setForm({ ...form, logo: '' })} className={BTN_GHOST}>Use the original logo</button>
              )}
            </div>
            <p className="text-[11px] text-slate-500">A square PNG with a transparent background looks best (at least 200 × 200 pixels).</p>
          </div>
        </div>
      </Card>

      <Card title="📢 Announcement bar" help="A yellow message across the top of every page, e.g. a holiday notice or a new feature. Visitors can close it.">
        <label className="flex items-center gap-2 text-sm font-bold text-white mb-3">
          <input id="cms-announcement-on" type="checkbox" checked={!!form.announcementOn} onChange={set('announcementOn')} className="w-4 h-4" /> Show the announcement bar
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Message">
            <input id="cms-announcement-text" value={form.announcementText} maxLength={200} onChange={set('announcementText')} placeholder="e.g. Blood donation camp at Civil Hospital on Sunday" className={INPUT} />
          </Field>
          <Field label="Link (optional)" hint="Adds a “Read more” link.">
            <input value={form.announcementLink} maxLength={300} onChange={set('announcementLink')} placeholder="https://…" className={INPUT} />
          </Field>
        </div>
      </Card>

      {TEXT_FIELDS.map(([group, fields]) => (
        <Card key={group} title={group}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {fields.map(([key, label, hint, max, multiline]) => (
              <Field key={key} label={label} hint={hint} className={multiline ? 'md:col-span-2' : ''}>
                {multiline ? (
                  <textarea id={`cms-${key}`} rows={3} value={form[key] || ''} maxLength={max} onChange={set(key)} className={INPUT} />
                ) : (
                  <input id={`cms-${key}`} value={form[key] || ''} maxLength={max} onChange={set(key)} className={INPUT} />
                )}
              </Field>
            ))}
          </div>
        </Card>
      ))}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 bg-darksurface/95 apna-surface border border-darkborder rounded-2xl p-3 shadow-xl">
        <button id="cms-save-content" type="submit" disabled={busy || !changed} className={BTN}>{busy ? 'Saving…' : 'Save website content'}</button>
        <button type="button" disabled={!changed} onClick={() => setForm(saved)} className={`${BTN_GHOST} disabled:opacity-40`}>Undo changes</button>
        <button
          type="button"
          onClick={() => window.confirm('Put every text, link and the logo back to the original?') && setForm({ ...DEFAULT_SITE_CONTENT })}
          className="text-xs font-bold text-slate-400 hover:text-rose-300 ml-auto"
        >
          Reset to original
        </button>
        {changed && <span className="w-full text-[11px] text-amber-300">You have unsaved changes.</span>}
      </div>
    </form>
  );
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ---------- Cities & localities ----------

export function CitiesPanel({ hidden }) {
  const cities = useStore((s) => s.cities);
  const localities = useStore((s) => s.localities);
  const dataVersion = useStore((s) => s.dataVersion);
  return (
    <div id="admin-panel-cities" className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 xl:grid-cols-2 gap-4`}>
      <CityListEditor key={'c' + dataVersion} cities={cities} />
      <LocalitiesEditor key={'l' + dataVersion} cities={cities} localities={localities} />
    </div>
  );
}

function CityListEditor({ cities }) {
  const [list, setList] = useState(cities);
  const [busy, setBusy] = useState(false);
  const [newCity, setNewCity] = useState({ value: '', label: '' });
  const changed = JSON.stringify(list) !== JSON.stringify(cities);
  const update = (index, patch) => setList(list.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const add = () => {
    const value = newCity.value.trim();
    if (value.length < 2) return showToast('Enter the city name.', 'error');
    if (list.some((c) => c.value.toLowerCase() === value.toLowerCase())) return showToast('This city is already in the list.', 'error');
    setList([...list, { value, label: newCity.label.trim() || value, live: false }]);
    setNewCity({ value: '', label: '' });
  };
  const save = async () => {
    if (!list.some((c) => c.value === DEFAULT_CITY)) return showToast(`${DEFAULT_CITY} is the main city and cannot be removed.`, 'error');
    setBusy(true);
    await saveCities(list);
    setBusy(false);
  };

  return (
    <Card id="cms-cities" title="🏙️ Cities in the city picker" help={`Visitors choose a city at the top of every page; each page then shows that city's listings, news, centres and guide. Cities that are not live say “Coming Soon”. ${DEFAULT_CITY} is the main city.`}>
      <ul className="space-y-2">
        {list.map((city, index) => (
          <li key={city.value} className="bg-darkcard border border-darkborder rounded-xl p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-sm text-white">{city.value}</strong>
              {city.value === DEFAULT_CITY && <span className="text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full">MAIN CITY</span>}
              <label className="flex items-center gap-1.5 text-xs text-slate-300 ml-auto">
                <input type="checkbox" checked={city.live} disabled={city.value === DEFAULT_CITY} onChange={(e) => update(index, { live: e.target.checked })} /> Live
              </label>
              {city.value !== DEFAULT_CITY && (
                <button type="button" onClick={() => setList(list.filter((_, i) => i !== index))} className="text-xs font-bold text-rose-400 hover:underline">Remove</button>
              )}
            </div>
            <input value={city.label} maxLength={80} onChange={(e) => update(index, { label: e.target.value })} aria-label={`Label for ${city.value}`} className="apna-input w-full px-3 py-2 bg-darksurface border border-darkborder rounded-lg text-xs text-white" />
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 mt-3">
        <input value={newCity.value} maxLength={40} onChange={(e) => setNewCity({ ...newCity, value: e.target.value })} placeholder="City name, e.g. Digboi" className={INPUT} />
        <input value={newCity.label} maxLength={80} onChange={(e) => setNewCity({ ...newCity, label: e.target.value })} placeholder="Label, e.g. Digboi, Assam" className={INPUT} />
        <button type="button" onClick={add} className={BTN_GHOST}>+ Add city</button>
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-4">
        <button type="button" onClick={save} disabled={busy || !changed} className={BTN}>{busy ? 'Saving…' : 'Save cities'}</button>
        <button type="button" onClick={() => setList(DEFAULT_CITIES)} className="text-xs font-bold text-slate-400 hover:text-white">Original list</button>
        {changed && <span className="text-[11px] text-amber-300">Unsaved changes</span>}
      </div>
    </Card>
  );
}

function LocalitiesEditor({ cities, localities }) {
  const [city, setCity] = useState(DEFAULT_CITY);
  const current = localities[city] || [];
  return (
    <Card id="cms-localities" title="📍 Localities (areas) per city" help="The area list in the Find Services filter. People can still type any area in the search box.">
      <Field label="City">
        <select id="cms-locality-city" value={city} onChange={(e) => setCity(e.target.value)} className={INPUT}>
          {cities.map((c) => (
            <option key={c.value} value={c.value}>{c.value}</option>
          ))}
        </select>
      </Field>
      <div className="mt-3">
        <ListEditor
          key={city}
          id="cms-locality-list"
          items={current}
          placeholder="Area name, e.g. Hijuguri"
          emptyText={`No localities for ${city} yet.`}
          onSave={(list) => {
            const next = { ...localities };
            if (list.length) next[city] = list;
            else delete next[city];
            return saveLocalities(next);
          }}
        />
      </div>
    </Card>
  );
}

// ---------- City Guide ----------

const EMPTY_GUIDE = { type: 'places', badge: '', title: '', location: '', timing: '', contact: '', desc: '', active: true };

export function CityGuidePanel({ hidden }) {
  const guide = useStore((s) => s.cityGuide);
  const cities = useStore((s) => s.cities);
  const activeCity = useStore((s) => s.activeCity);
  const [city, setCity] = useState(activeCity);
  const [editing, setEditing] = useState(null); // null | { ...entry } (id '' = new)
  const [busy, setBusy] = useState(false);
  const entries = guide.filter((g) => cityOf(g) === city);
  const typeName = (type) => (CITY_GUIDE_TYPES.find((t) => t.value === type) || { label: type }).label;

  const startNew = () => setEditing({ ...EMPTY_GUIDE, id: '', city, badge: 'Famous Place' });
  const save = async (event) => {
    event.preventDefault();
    if (editing.title.trim().length < 3) return showToast('Enter a title.', 'error');
    const entry = Object.fromEntries(Object.entries(editing).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
    const isNew = !entry.id;
    if (isNew) entry.id = makeId('cg');
    const next = isNew ? [...guide, entry] : guide.map((g) => (g.id === entry.id ? entry : g));
    setBusy(true);
    if (await saveCityGuide(next, (isNew ? 'Added: ' : 'Edited: ') + entry.title)) setEditing(null);
    setBusy(false);
  };
  const remove = async (entry) => {
    if (!window.confirm(`Delete “${entry.title}” from the City Guide?`)) return;
    await saveCityGuide(guide.filter((g) => g.id !== entry.id), 'Deleted: ' + entry.title);
  };
  const toggle = (entry) => saveCityGuide(guide.map((g) => (g.id === entry.id ? { ...g, active: g.active === false } : g)), (entry.active === false ? 'Shown: ' : 'Hidden: ') + entry.title);
  const field = (key) => ({ value: editing[key] || '', onChange: (e) => setEditing({ ...editing, [key]: e.target.value }) });

  return (
    <div id="admin-panel-cityguide" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <Card title="🗺️ City Guide" help="Famous places, markets and government offices shown on the City Guide page of each city.">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="City" className="min-w-[10rem]">
            <select id="cms-guide-city" value={city} onChange={(e) => { setCity(e.target.value); setEditing(null); }} className={INPUT}>
              {cities.map((c) => (
                <option key={c.value} value={c.value}>{c.value}</option>
              ))}
            </select>
          </Field>
          <button type="button" id="cms-guide-add" onClick={startNew} className={BTN}>+ Add an entry</button>
        </div>
      </Card>

      {editing && (
        <form onSubmit={save} id="cms-guide-form">
          <Card title={editing.id ? 'Edit entry' : `New entry for ${city}`} className="border-emerald-500/40">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Section *">
                <select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value })} className={INPUT}>
                  {CITY_GUIDE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Badge" hint="Small label on the card, e.g. Famous Place, Govt Office."><input maxLength={40} {...field('badge')} className={INPUT} /></Field>
              <Field label="Title *" className="md:col-span-2"><input id="cms-guide-title" maxLength={150} {...field('title')} className={INPUT} /></Field>
              <Field label="Location"><input maxLength={200} {...field('location')} className={INPUT} /></Field>
              <Field label="Timings"><input maxLength={120} {...field('timing')} className={INPUT} /></Field>
              <Field label="Contact / Info" className="md:col-span-2"><input maxLength={200} {...field('contact')} className={INPUT} /></Field>
              <Field label="Description" className="md:col-span-2"><textarea rows={3} maxLength={600} {...field('desc')} className={INPUT} /></Field>
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              <button type="submit" disabled={busy} className={BTN}>{busy ? 'Saving…' : 'Save entry'}</button>
              <button type="button" onClick={() => setEditing(null)} className={BTN_GHOST}>Cancel</button>
            </div>
          </Card>
        </form>
      )}

      <div id="cms-guide-list" className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {entries.length === 0 && <p className="text-xs text-slate-400 lg:col-span-2 bg-darkcard border border-darkborder rounded-2xl p-6 text-center">No City Guide entries for {city} yet.</p>}
        {entries.map((entry) => (
          <div key={entry.id} className={`apna-card bg-darkcard border rounded-2xl p-4 ${entry.active === false ? 'border-dashed border-slate-600 opacity-70' : 'border-darkborder'}`}>
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="text-[10px] font-extrabold uppercase bg-emerald-500/15 text-emerald-300 px-2 py-0.5 rounded">{typeName(entry.type)}</span>
              {entry.active === false && <span className="text-[10px] font-extrabold uppercase bg-slate-500/20 text-slate-300 px-2 py-0.5 rounded">Hidden</span>}
            </div>
            <h4 className="apna-text-main text-sm font-bold text-white">{entry.title}</h4>
            <p className="text-[11px] text-slate-400 mt-1">{[entry.location, entry.timing].filter(Boolean).join(' • ')}</p>
            <div className="flex flex-wrap gap-3 mt-3 text-xs font-bold">
              <button type="button" onClick={() => setEditing({ ...EMPTY_GUIDE, ...entry })} className="text-emerald-400 hover:underline">Edit</button>
              <button type="button" onClick={() => toggle(entry)} className="text-amber-300 hover:underline">{entry.active === false ? 'Show' : 'Hide'}</button>
              <button type="button" onClick={() => remove(entry)} className="text-rose-400 hover:underline">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Editable lists ----------

/** Editable lists; `only` limits which ones (the News Admin sees just the news tags). */
export function ListsPanel({ hidden, only, panelId = 'admin-panel-lists' }) {
  const lists = useStore((s) => s.lists);
  const keys = only || Object.keys(LIST_INFO);
  return (
    <div id={panelId} className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 xl:grid-cols-2 gap-4`}>
      {keys.map((key) => (
        <Card key={key} id={`cms-list-${key}`} title={LIST_INFO[key].title} help={LIST_INFO[key].help}>
          <ListEditor id={`cms-list-editor-${key}`} items={lists[key]} placeholder={LIST_INFO[key].placeholder} maxLength={key === 'quickSearches' ? 120 : 60} onSave={(list) => saveList(key, list)} />
          <button
            type="button"
            onClick={() => window.confirm('Put this list back to the original?') && saveList(key, [...DEFAULT_LISTS[key]])}
            className="text-[11px] font-bold text-slate-500 hover:text-white mt-2"
          >
            Reset to original
          </button>
        </Card>
      ))}
    </div>
  );
}

// ---------- Sub-categories ----------

export function SubCategoriesPanel({ hidden }) {
  const categories = useStore((s) => s.categories);
  const subCategories = useStore((s) => s.subCategories);
  const listings = useStore((s) => s.listings);
  const subCategoryModes = useStore((s) => s.subCategoryModes);
  const [key, setKey] = useState('Readymade Garments');
  const selected = categories.find((c) => c.key === key) || categories[0];
  const withSubs = categories.filter((c) => subCategoriesOf(subCategories, c.key).length);
  const used = selected ? listings.filter((l) => l.category === selected.name && (l.subCategory || (l.garmentItems || []).length)) : [];

  if (!selected) return null;
  return (
    <div id="admin-panel-subcategories" className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 xl:grid-cols-[1fr_2fr] gap-4`}>
      <Card title="🗂️ Categories with sub-categories" help="When a category has sub-categories, the registration form asks for them (required), Find Services gets a type filter, and listing cards show them as badges. For each category, choose a dropdown (pick one) or checkboxes (tick several).">
        <ul className="space-y-1.5">
          {withSubs.map((c) => (
            <li key={c.key}>
              <button type="button" onClick={() => setKey(c.key)} className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold border ${c.key === selected.key ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-darkcard text-slate-200 border-darkborder'}`}>
                {c.emoji} {c.name} <span className="opacity-70">({subCategoriesOf(subCategories, c.key).length} · {subCategoryMode(subCategoryModes, c.key) === 'single' ? 'dropdown' : 'checkboxes'})</span>
              </button>
            </li>
          ))}
        </ul>
        <Field label="Add sub-categories to another category" className="mt-4">
          <select id="cms-subcat-category" value={selected.key} onChange={(e) => setKey(e.target.value)} className={INPUT}>
            {categories.map((c) => (
              <option key={c.key} value={c.key}>{c.emoji} {c.name}</option>
            ))}
          </select>
        </Field>
      </Card>
      <Card id="cms-subcat-editor" title={`${selected.emoji} ${selected.name}: sub-categories`} help={`${used.length} listing(s) already use a sub-category here. Renaming or removing one does not change those listings.`}>
        <fieldset id="cms-subcat-mode" className="mb-4 bg-darkcard border border-darkborder rounded-xl p-3">
          <legend className="sr-only">How people choose</legend>
          <p className="text-xs font-extrabold text-slate-200 mb-2">How do people choose in the registration form?</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              ['multi', '☑️ Checkboxes', 'Tick all that apply (e.g. the items a shop sells)'],
              ['single', '🔽 Dropdown', 'Pick only one (e.g. a doctor’s specialization)'],
            ].map(([mode, title, hint]) => {
              const on = subCategoryMode(subCategoryModes, selected.key) === mode;
              return (
                <label key={mode} className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer ${on ? 'border-emerald-500 bg-emerald-600/15' : 'border-darkborder'}`}>
                  <input
                    type="radio"
                    name="cms-subcat-mode"
                    value={mode}
                    checked={on}
                    onChange={() => saveSubCategoryMode(selected.key, mode)}
                    className="mt-0.5 w-4 h-4 accent-emerald-500 shrink-0"
                  />
                  <span>
                    <span className="block text-sm font-bold text-slate-100">{title}</span>
                    <span className="block text-[11px] text-slate-400">{hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">Saved straight away. Listings keep what they already chose.</p>
        </fieldset>
        <ListEditor
          key={selected.key}
          id="cms-subcat-list"
          items={subCategoriesOf(subCategories, selected.key)}
          placeholder={selected.key === 'Doctors' ? 'e.g. Neurologist' : 'e.g. Sarees'}
          emptyText="No sub-categories: the registration form does not ask for one."
          onSave={(list) => saveSubCategories(selected.key, list)}
        />
      </Card>
    </div>
  );
}

// ---------- Home page categories ----------

/** Which categories show on the home page (under the ad banners), and in what order. */
export function HomeCategoriesPanel({ hidden }) {
  const categories = useStore((s) => s.categories);
  const saved = useStore((s) => s.homeCategories);
  const [draft, setDraft] = useState(null); // null = not edited yet
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const keys = (draft || saved).filter((key) => categories.some((c) => c.key === key));
  const byKey = (key) => categories.find((c) => c.key === key);
  const others = categories.filter((c) => !keys.includes(c.key));

  const update = (next) => setDraft(next);
  const move = (i, delta) => {
    const next = [...keys];
    const j = i + delta;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
  };
  const add = () => {
    if (!pick) return;
    update([...keys, pick]);
    setPick('');
  };
  const save = async () => {
    setBusy(true);
    if (await saveHomeCategories(keys)) setDraft(null);
    setBusy(false);
  };

  return (
    <div id="admin-panel-homecategories" className={hidden ? 'hidden' : ''}>
      <Card title="🏠 Home page categories" help={`These categories show on the home page under the ad banners, in this order. Visitors see the rest (${others.length}) after “View all categories”.`}>
        <ol id="home-cat-list" className="space-y-1.5">
          {keys.map((key, i) => (
            <li key={key} className="flex items-center gap-2 bg-darkcard border border-darkborder rounded-xl px-3 py-2">
              <span className="w-6 text-xs font-bold text-slate-400 shrink-0">{i + 1}.</span>
              <span className="text-lg leading-none shrink-0">{byKey(key).emoji}</span>
              <span className="flex-1 min-w-0 text-sm font-semibold text-white break-words">{byKey(key).name}</span>
              <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="w-8 h-8 rounded-lg border border-darkborder text-slate-300 disabled:opacity-30">↑</button>
              <button type="button" aria-label="Move down" disabled={i === keys.length - 1} onClick={() => move(i, 1)} className="w-8 h-8 rounded-lg border border-darkborder text-slate-300 disabled:opacity-30">↓</button>
              <button type="button" aria-label="Remove from home page" onClick={() => update(keys.filter((k) => k !== key))} className="w-8 h-8 rounded-lg border border-rose-500/40 text-rose-400">✕</button>
            </li>
          ))}
          {keys.length === 0 && <p className="text-xs text-slate-400">No categories chosen: the home page shows all of them.</p>}
        </ol>
        <div className="flex flex-col sm:flex-row gap-2 mt-3">
          <select id="home-cat-add" value={pick} onChange={(e) => setPick(e.target.value)} className={INPUT}>
            <option value="">+ Add a category to the home page…</option>
            {others.map((c) => (
              <option key={c.key} value={c.key}>{c.emoji} {c.name}</option>
            ))}
          </select>
          <button type="button" onClick={add} disabled={!pick} className={BTN_GHOST + ' shrink-0'}>Add</button>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <button type="button" id="home-cat-save" onClick={save} disabled={busy || !draft} className={BTN}>{busy ? 'Saving…' : 'Save home categories'}</button>
          {draft && <button type="button" onClick={() => setDraft(null)} className={BTN_GHOST}>Undo changes</button>}
          <button type="button" onClick={() => update([...DEFAULT_HOME_CATEGORIES])} className={BTN_GHOST}>Restore the default 20</button>
        </div>
      </Card>
    </div>
  );
}
