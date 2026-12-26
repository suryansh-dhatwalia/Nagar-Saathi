import { inCity } from '../lib/city';
import { useState } from 'react';
import JobSeekerCard from '../components/cards/JobSeekerCard';
import { JOB_FILTER_QUALIFICATIONS } from '../constants/content';
import { openJobSeekerModal } from '../store/actions/ui';
import { useStore } from '../store/store';

const SELECT_CLASS = 'apna-input px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm font-medium text-slate-200 focus:outline-none focus:border-emerald-500';

export default function JobsView({ hidden }) {
  const jobSeekers = useStore((s) => s.jobSeekers);
  const activeCity = useStore((s) => s.activeCity);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [dl, setDl] = useState('ALL');
  const [qual, setQual] = useState('ALL');
  const searchVal = search.toLowerCase().trim();

  const filtered = jobSeekers.filter((js) => {
    if (js.status !== 'approved' || !inCity(activeCity)(js)) return false;
    const matchStatus = status === 'ALL' || (status === 'Idle' && !js.doingJobNow) || (status === 'Employed' && js.doingJobNow);
    const matchDl = dl === 'ALL' || js.drivingLicence === dl;
    const matchQual = qual === 'ALL' || js.qualification === qual;
    const text = `${js.name} ${js.address} ${js.qualification} ${js.languages} ${js.pastJobInfo}`.toLowerCase();
    return matchStatus && matchDl && matchQual && (!searchVal || text.includes(searchVal));
  });

  return (
    <section id="view-jobs" className={`${hidden ? 'hidden ' : ''}fade-in max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7`}>
      <div className="apna-surface bg-darksurface rounded-2xl border border-amber-500/30 p-6 mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[11px] font-extrabold px-3 py-0.5 rounded-full uppercase">Independent Candidate Portal</span>
          <h1 className="apna-text-main text-xl sm:text-3xl font-extrabold text-white mt-2">👥 Hire Staff — Registered Job Seekers in {activeCity}</h1>
          <p className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Browse all registered profiles of people who need a job. Filter candidates by qualification, driving licence, languages known, experience, and current employment status (Idle vs Doing Job Now).
          </p>
        </div>
        <button onClick={openJobSeekerModal} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-5 py-3 rounded-xl whitespace-nowrap text-xs sm:text-sm shrink-0">
          📝 Fill the form now
        </button>
      </div>
      <div className="apna-surface bg-darksurface p-4 rounded-2xl border border-darkborder mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input type="text" id="job-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 Search name, skill, language..." className="apna-input px-4 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500" />{' '}
        <select id="job-filter-status" value={status} onChange={(e) => setStatus(e.target.value)} className={SELECT_CLASS}>
          <option value="ALL">All Employment Status</option>
          <option value="Idle">Currently Idle / Available Immediately</option>
          <option value="Employed">Currently Doing a Job Now</option>
        </select>{' '}
        <select id="job-filter-dl" value={dl} onChange={(e) => setDl(e.target.value)} className={SELECT_CLASS}>
          <option value="ALL">Driving Licence: Any</option>
          <option value="Yes">Has Driving Licence (Yes)</option>
          <option value="No">No Driving Licence (No)</option>
        </select>{' '}
        <select id="job-filter-qual" value={qual} onChange={(e) => setQual(e.target.value)} className={SELECT_CLASS}>
          <option value="ALL">All Qualifications</option>
          {JOB_FILTER_QUALIFICATIONS.map((q) => (
            <option key={q} value={q}>{q}</option>
          ))}
        </select>
      </div>
      <div id="jobs-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-darkcard p-8 rounded-2xl border border-darkborder text-center text-sm text-slate-400">No matching job seekers found.</div>
        ) : (
          filtered.map((js) => <JobSeekerCard key={js.id} js={js} />)
        )}
      </div>
    </section>
  );
}
