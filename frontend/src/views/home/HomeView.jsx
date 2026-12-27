import { useState } from 'react';
import { cityNewsOf } from '../../lib/city';
import { openSellFlow } from '../../store/actions/market';
import { cycleNewsBanner, filterByCategory, openJobSeekerModal, openServiceModal, openWelfareModal, switchTab } from '../../store/actions/ui';
import { useFeature } from '../../store/selectors';
import { useStore } from '../../store/store';
import HeroSearch from './HeroSearch';
import HighlightsTicker from './HighlightsTicker';
import { HomeBottomAds, HomeTopAds } from './HomeAds';
import { CategoryTiles, EmergencyCards, EmergencyPills, HomeCentres, HomeFeatured, HomeJobSeekers, HomeMarketItems, HomeNews } from './HomeSections';
import SiteReviews from './SiteReviews';
import SuggestionBox from './SuggestionBox';
import TestimonialsSection from './Testimonials';
import WeatherWidget from './WeatherWidget';
import { openDonorFlow } from '../../store/actions/people';
import { BloodDonorsList, HelpRequestsSection, MyDonorProfile } from './WelfareLists';

function useNewsBanner(activeCity) {
  const allNews = useStore((s) => s.newsItems);
  const newsItems = cityNewsOf(allNews, activeCity);
  const index = useStore((s) => s.newsBannerIndex);
  if (newsItems.length === 0) {
    return {
      bannerHeadline: `No news bulletins posted for ${activeCity} yet.`,
      bannerMeta: 'Admin can publish local news links from the Admin Panel → Manage News.',
    };
  }
  const item = newsItems[index % newsItems.length];
  return {
    bannerHeadline: item.title,
    bannerMeta: [[item.tag, item.source].filter(Boolean).join(' • '), `(${item.date || 'Latest'})`, item.summary ? '— ' + item.summary : '']
      .filter(Boolean)
      .join(' '),
  };
}

export default function HomeView({ hidden }) {
  const activeCity = useStore((s) => s.activeCity);
  const communityOn = useFeature('community');
  const { bannerHeadline, bannerMeta } = useNewsBanner(activeCity);
  const [allCategories, setAllCategories] = useState(false);
  const categoryCount = useStore((s) => s.categories.length);
  const featuredCount = useStore((s) => s.homeCategories.filter((key) => s.categories.some((c) => c.key === key)).length);

  return (
    <section id="view-home" className={`${hidden ? 'hidden ' : ''}fade-in`}>
      <HighlightsTicker />
      {/* GOOGLE-STYLE SEARCH BAR (below highlights ticker) */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4">
        <HeroSearch />
      </div>
      {/* HOME PAGE DEDICATED APPLY JOB & LIST SERVICE ACTION BAR */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-3">
        <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl p-3.5 sm:p-4 shadow-md flex flex-col xl:flex-row xl:items-center gap-3 xl:gap-4">
          <div className="flex items-center gap-2.5 xl:w-64 xl:shrink-0">
            <span className="text-xl">⚡</span>
            <div className="min-w-0">
              <p className="apna-text-main text-sm font-extrabold text-white leading-snug">Quick Home Actions for <span className="active-city-label">{activeCity}</span> Citizens & Businesses</p>
              <p className="apna-text-muted text-xs text-slate-400">List a service, look for a job, or hire staff directly from Home</p>
            </div>
          </div>
          {/* 2 per row on phones (the 5th spans the row), 3 on tablets, all 5 in one row from laptops */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-2.5 flex-1 min-w-0">
            <a href="https://mistrikhoj.in" className="min-h-[52px] w-full rounded-xl px-3 py-2.5 text-center text-[13px] sm:text-sm font-extrabold leading-snug transition flex flex-col items-center justify-center gap-0.5 bg-rose-600 hover:bg-rose-500 text-white">
              <span>🛠️ Search Mistri / Mechanic</span>
              <span className="text-[11px] font-medium opacity-90">mistrikhoj.in</span>
            </a>
            <button onClick={openJobSeekerModal} className="min-h-[52px] w-full rounded-xl px-3 py-2.5 text-center text-[13px] sm:text-sm font-extrabold leading-snug transition flex flex-col items-center justify-center gap-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm">
              <span>📝 Are you searching job?</span>
            </button>
            <button onClick={() => switchTab('jobs')} className="min-h-[52px] w-full rounded-xl px-3 py-2.5 text-center text-[13px] sm:text-sm font-extrabold leading-snug transition flex flex-col items-center justify-center gap-0.5 bg-sky-600 hover:bg-sky-500 text-white">
              <span>👥 I need to hire staff</span>
            </button>
            <button onClick={openSellFlow} className="min-h-[52px] w-full rounded-xl px-3 py-2.5 text-center text-[13px] sm:text-sm font-extrabold leading-snug transition flex flex-col items-center justify-center gap-0.5 bg-violet-600 hover:bg-violet-500 text-white">
              <span>🛍️ Sell Used Items</span>
            </button>
            <button onClick={openServiceModal} className="min-h-[52px] w-full rounded-xl px-3 py-2.5 text-center text-[13px] sm:text-sm font-extrabold leading-snug transition flex flex-col items-center justify-center gap-0.5 col-span-2 sm:col-span-2 lg:col-span-1 bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm">
              <span>➕ List Service</span>
            </button>
          </div>
        </div>
      </div>
      {/* NEWS BANNER + CHECK WEATHER (GOOGLE LINKED) BANNER */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-3 pb-1 grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* News Banner */}
        <div className="ns-banner lg:col-span-2 apna-surface bg-gradient-to-r from-rose-950/90 via-darksurface to-slate-900 border border-rose-500/40 rounded-2xl p-3.5 sm:p-4 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0 w-full sm:w-auto max-w-full">
            <span className="bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-lg shrink-0">
              📰 <span className="active-city-label">{activeCity}</span> News
            </span>
            <div className="min-w-0">
              <p id="home-news-banner-headline" className="apna-text-main text-xs sm:text-sm font-extrabold text-white break-words [overflow-wrap:anywhere]">
                {bannerHeadline}
              </p>
              <p id="home-news-banner-meta" className="apna-text-muted text-[11px] text-slate-300 break-words [overflow-wrap:anywhere]">
                {bannerMeta}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button onClick={cycleNewsBanner} title="Next Headline" className="bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-2.5 py-1.5 rounded-lg transition">
              Next ↻
            </button>{' '}
            <button onClick={() => switchTab('news')} className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold px-3.5 py-1.5 rounded-lg transition whitespace-nowrap">
              Read News →
            </button>
          </div>
        </div>
        {/* Check Weather Banner Linked to Google */}
        <WeatherWidget />
      </div>
      {/* TOP IMPORTANT EMERGENCY NUMBERS STRIP (POLICE, FIRE BRIGADE, AMBULANCE) */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4">
        <div className="apna-surface bg-gradient-to-r from-rose-950/90 via-darksurface to-slate-900 border border-rose-500/40 rounded-2xl p-3 sm:p-3.5 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-lg">🚨</span>{' '}
            <span className="text-xs sm:text-sm font-extrabold text-white uppercase tracking-wide">Emergency Numbers (<span className="active-city-label">{activeCity}</span>):</span>
          </div>
          <div id="top-home-emergency-pills" className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <EmergencyPills />
          </div>
        </div>
      </div>
      {/* Advertisement Poster Spotlight Slot + Ad Pricing Strip on Home Page */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-3 pb-2">
        <HomeTopAds />
      </div>
      {/* Front-page categories: the admin's chosen ones (Admin → Home Categories), then "View all" */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-6">
        <div id="categories-grid" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          <CategoryTiles showAll={allCategories} />
        </div>
        {featuredCount > 0 && featuredCount < categoryCount && (
          <div className="text-center mt-4">
            <button type="button" id="categories-toggle" onClick={() => setAllCategories((v) => !v)} className="bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-sm transition">
              {allCategories ? '▲ Show fewer categories' : `▼ View all ${categoryCount} categories`}
            </button>
          </div>
        )}
      </div>
      {/* USED ITEMS FOR SALE (HOME) */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-6">
        <div className="apna-surface bg-gradient-to-r from-violet-950/70 via-darksurface to-slate-900 border border-violet-500/40 rounded-2xl p-4 sm:p-5 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="apna-text-main text-base sm:text-lg font-extrabold text-white">🛍️ Used Items for Sale</h3>
              <p className="apna-text-sub text-xs text-slate-300 mt-0.5">Buy or sell second-hand items in your city. Every post is checked by admin and tied to the seller's verified email.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={openSellFlow} className="bg-violet-600 hover:bg-violet-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl transition">➕ Sell Your Item</button>{' '}
              <button onClick={() => switchTab('market')} className="apna-card bg-darkcard border border-darkborder hover:border-violet-400 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl transition">View All →</button>
            </div>
          </div>
          <div id="home-market-grid" className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            <HomeMarketItems />
          </div>
        </div>
      </div>
      {/* SOCIAL WELFARE BANNERS: DONATE BLOOD, NEED BLOOD & HELP THE NEEDY */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Banner 1: Donate Blood */}
          <div onClick={openDonorFlow} className="ns-welfare cursor-pointer apna-surface bg-gradient-to-br from-rose-950 via-darksurface to-red-950 border border-rose-500/50 hover:border-rose-400 rounded-2xl p-5 shadow-md transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl">🩸</span>{' '}
                <span className="bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">Save a Life</span>
              </div>
              <h3 className="apna-text-main text-base sm:text-lg font-extrabold text-white">Do you want to donate Blood?</h3>
              <p className="apna-text-sub text-xs text-slate-300 mt-1">Register your Blood Group & phone number to help emergency patients in <span className="active-city-label">{activeCity}</span>.</p>
            </div>
            <button type="button" className="mt-4 w-full bg-rose-600 hover:bg-rose-500 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition">
              🩸 Click Here to Fill Donor Form →
            </button>
          </div>
          {/* Banner 2: Need Blood */}
          <div onClick={() => openWelfareModal('need_blood')} className="ns-welfare cursor-pointer apna-surface bg-gradient-to-br from-amber-950 via-darksurface to-orange-950 border border-amber-500/50 hover:border-amber-400 rounded-2xl p-5 shadow-md transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl">🆘</span>{' '}
                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">Urgent Request</span>
              </div>
              <h3 className="apna-text-main text-base sm:text-lg font-extrabold text-white">Do you want Blood?</h3>
              <p className="apna-text-sub text-xs text-slate-300 mt-1">Submit patient name, hospital, required blood group & units for urgent local donor alert.</p>
            </div>
            <button type="button" className="mt-4 w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-2.5 px-4 rounded-xl text-xs transition">
              🆘 Click Here to Request Blood →
            </button>
          </div>
          {/* Banner 3: I need help (social workers can find them) */}
          <div onClick={() => openWelfareModal('need_help')} className="ns-welfare cursor-pointer apna-surface bg-gradient-to-br from-emerald-950 via-darksurface to-teal-950 border border-emerald-500/50 hover:border-emerald-400 rounded-2xl p-5 shadow-md transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl">🆘</span>{' '}
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">Social Workers</span>
              </div>
              <h3 className="apna-text-main text-base sm:text-lg font-extrabold text-white">I need help</h3>
              <p className="apna-text-sub text-xs text-slate-300 mt-1">Fill the form so that social workers can find you and reach out to help.</p>
            </div>
            <button type="button" className="mt-4 w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition">Fill the Help Form →</button>
          </div>
          {/* Banner 4: Orphanages */}
          <div onClick={() => filterByCategory('Orphanages')} className="ns-welfare cursor-pointer apna-surface bg-gradient-to-br from-indigo-950 via-darksurface to-violet-950 border border-indigo-500/50 hover:border-indigo-400 rounded-2xl p-5 shadow-md transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl">🏠</span>{' '}
                <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">Care Homes</span>
              </div>
              <h3 className="apna-text-main text-base sm:text-lg font-extrabold text-white">Orphanages in your city</h3>
              <p className="apna-text-sub text-xs text-slate-300 mt-1">See the list of orphanages and how you can support the children.</p>
            </div>
            <button type="button" className="mt-4 w-full bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition">🏠 View Orphanage List →</button>
          </div>
        </div>
      </div>
      {/* HOME: BLOOD DONORS LIST */}
      <div id="home-blood-donors" className="scroll-mt-24 max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-6">
        <div className="apna-surface bg-darksurface border border-rose-500/30 rounded-2xl p-4 sm:p-5 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="apna-text-main text-base sm:text-lg font-extrabold text-white">🩸 Blood Donors in <span className="active-city-label">{activeCity}</span></h2>
              <p className="apna-text-sub text-xs text-slate-400">Donors who filled the form and agreed to be listed. Tap a blood group to filter.</p>
            </div>
            <button onClick={openDonorFlow} className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold px-4 py-2 rounded-xl transition">Become a Donor</button>
          </div>
          <MyDonorProfile />
          <BloodDonorsList />
        </div>
      </div>
      {/* HOME: HELP REQUESTS FOR SOCIAL WORKERS */}
      <HelpRequestsSection />
      {/* HOME: TESTIMONIALS (videos) */}
      <TestimonialsSection />
      {/* HOME: SITE REVIEWS + SUGGESTION BOX */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SiteReviews />
        <SuggestionBox />
      </div>
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-6"><HomeBottomAds /></div>
      {/* BECOME A CONTRIBUTOR + COMMUNITY FORUM CALLOUT CARDS ON HOME PAGE */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="ns-callout apna-surface bg-gradient-to-r from-cyan-950/80 via-darksurface to-emerald-950/70 border border-cyan-500/40 rounded-2xl p-4 sm:p-5 shadow-md flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="text-3xl leading-none shrink-0">🤝</span>
            <div>
              <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">+10 Points Per Approved Service</span>
              <h2 className="apna-text-main text-base sm:text-lg font-extrabold text-white mt-1.5">
                Become a Contributor — Help Us Adding Information!
              </h2>
              <p className="apna-text-sub text-xs text-slate-300 mt-0.5">
                Register to get your <strong className="text-cyan-300">Unique Contributor Name</strong> and earn <strong className="text-amber-300">10 Points</strong> every time Admin approves your submitted form.
              </p>
            </div>
          </div>
          <div>
            <button onClick={() => switchTab('contributor')} className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold px-4 py-2 rounded-xl text-xs transition shadow">
              🤝 Register & Earn Points →
            </button>
          </div>
        </div>
        <div className="ns-callout apna-surface bg-gradient-to-r from-amber-950/70 via-darksurface to-slate-900 border border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-md flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="text-3xl leading-none shrink-0">🗣️</span>
            <div>
              <span id="community-callout-badge" className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">{communityOn ? 'Citizen Voice • Email Login' : 'Coming Soon'}</span>
              <h2 className="apna-text-main text-base sm:text-lg font-extrabold text-white mt-1.5">
                <span className="active-city-label">{activeCity}</span> Community Problem Forum
              </h2>
              <p id="community-callout-text" className="apna-text-sub text-xs text-slate-300 mt-0.5">
                {communityOn ? 'Log in with your Email ID to post' : 'Soon you can post'} road, drainage, electricity, traffic, or civic problems in <span className="active-city-label">{activeCity}</span> and discuss solutions.
              </p>
            </div>
          </div>
          <div>
            <span id="community-callout-cta">
              {communityOn ? (
                <button onClick={() => switchTab('community')} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-4 py-2 rounded-xl text-xs">🗣️ Open Community Forum →</button>
              ) : (
                <span className="inline-block bg-slate-700 text-slate-300 font-extrabold px-4 py-2 rounded-xl text-xs">🚧 Coming Soon</span>
              )}
            </span>
          </div>
        </div>
      </div>
      {/* Emergency & Important Tinsukia Contact Numbers */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-8">
        <div className="apna-surface bg-darksurface rounded-2xl p-5 sm:p-6 border border-darkborder shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-darkborder">
            <div className="flex items-center gap-3">
              <span className="text-2xl">🚨</span>
              <div>
                <h2 className="apna-text-main text-base sm:text-lg font-extrabold text-white">Important & Emergency Contact Numbers</h2>
                <p className="apna-text-muted text-[11px] text-slate-400">Fire Brigade, Police, Ambulance & 24x7 Helplines • Tap any card to call</p>
              </div>
            </div>
          </div>
          <div id="home-emergency-grid" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <EmergencyCards />
          </div>
        </div>
      </div>
      {/* Separate Job Seekers Employment Portal Section on Home Page */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-8">
        <div className="apna-surface bg-darksurface border border-amber-500/30 rounded-2xl p-5 sm:p-7 shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-darkborder">
            <div>
              <span className="inline-block bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[11px] font-extrabold px-3 py-0.5 rounded-full uppercase">
                💼 Separate Employment Facility
              </span>
              <h2 className="apna-text-main text-lg sm:text-2xl font-extrabold text-white mt-2">Are you searching for a job?</h2>
              <p className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
                Fill up the form now so that employers can find you. Share your name, address, qualification, driving licence, contact details, languages, past job info, experience & current job status.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button onClick={openJobSeekerModal} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-4 py-2.5 rounded-xl text-xs sm:text-sm transition">
                📝 Fill the form now
              </button>{' '}
              <button onClick={() => switchTab('jobs')} className="apna-card bg-darkcard hover:border-emerald-500 text-slate-200 border border-darkborder font-bold px-4 py-2.5 rounded-xl text-xs sm:text-sm transition">
                👥 I need to hire staff
              </button>
            </div>
          </div>
          <div className="mt-5">
            <div className="flex items-center justify-between mb-3">
              <span className="apna-text-muted text-xs font-bold uppercase tracking-wider text-slate-400">Verified Job Seekers Ready for Employers</span>{' '}
              <button onClick={() => switchTab('jobs')} className="text-xs font-bold text-emerald-400 hover:underline">Browse All →</button>
            </div>
            <div id="home-jobseekers-preview" className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <HomeJobSeekers />
            </div>
          </div>
        </div>
      </div>
      {/* Latest City News & Updates on Home Page */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-rose-400">📰 <span className="active-city-label">{activeCity}</span> News Bulletin</span>
            <h2 className="apna-text-main text-lg sm:text-2xl font-extrabold text-white mt-0.5">Latest City News & Updates</h2>
          </div>
          <button onClick={() => switchTab('news')} className="text-xs sm:text-sm font-bold text-emerald-400 hover:underline self-start sm:self-auto">
            View All News Links →
          </button>
        </div>
        <div id="home-news-grid" className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <HomeNews />
        </div>
      </div>
      {/* Authorised Service Centres Preview */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-8">
        <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">🏢 Official Brand Warranty & Care</span>
              <h2 className="apna-text-main text-lg sm:text-2xl font-extrabold text-white mt-0.5">Authorised Service Centres in <span className="active-city-label">{activeCity}</span></h2>
            </div>
            <button onClick={() => switchTab('centres')} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition self-start sm:self-auto shrink-0">
              View All Centres →
            </button>
          </div>
          <div id="home-centres-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <HomeCentres />
          </div>
        </div>
      </div>
      {/* Featured Verified Service Providers */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">✅ Admin Verified Profiles</span>
            <h2 className="apna-text-main text-lg sm:text-2xl font-extrabold text-white mt-0.5">Verified Services & Professionals in <span className="active-city-label">{activeCity}</span></h2>
          </div>
          <button onClick={() => switchTab('directory')} className="text-xs sm:text-sm font-bold text-emerald-400 hover:underline self-start sm:self-auto">
            Open Full Directory →
          </button>
        </div>
        <div id="home-featured-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <HomeFeatured />
        </div>
      </div>
      {/* Famous Places, Markets & Govt Offices Quick Cards */}
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">🗺️ Tinsukia City Information</span>
            <h2 className="apna-text-main text-lg sm:text-2xl font-extrabold text-white mt-0.5">Famous Places, Markets & Government Offices</h2>
          </div>
          <button onClick={() => switchTab('cityguide')} className="text-xs sm:text-sm font-bold text-emerald-400 hover:underline self-start sm:self-auto">
            Explore Full City Guide →
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div onClick={() => switchTab('cityguide', 'places')} className="apna-card cursor-pointer bg-darkcard rounded-2xl border border-darkborder p-5 hover:border-emerald-500 transition flex flex-col justify-between h-full">
            <div>
              <span className="text-3xl mb-3 block">🛕</span>
              <h3 className="apna-text-main text-base sm:text-lg font-extrabold text-white mb-1">Famous Places</h3>
              <p className="apna-text-sub text-xs text-slate-400 mb-3">Tilinga Mandir (Bell Temple), Dibru-Saikhowa National Park & Maguri Motapung Beel.</p>
            </div>
            <span className="text-xs font-bold text-emerald-400">View Tourist Spots →</span>
          </div>
          <div onClick={() => switchTab('cityguide', 'markets')} className="apna-card cursor-pointer bg-darkcard rounded-2xl border border-darkborder p-5 hover:border-emerald-500 transition flex flex-col justify-between h-full">
            <div>
              <span className="text-3xl mb-3 block">🛍️</span>
              <h3 className="apna-text-main text-base sm:text-lg font-extrabold text-white mb-1">Local Markets</h3>
              <p className="apna-text-sub text-xs text-slate-400 mb-3">Tinsukia Daily Bazaar, GNB Road Market & Hijuguri Commercial Market timings.</p>
            </div>
            <span className="text-xs font-bold text-emerald-400">View Market Timings →</span>
          </div>
          <div onClick={() => switchTab('cityguide', 'govt')} className="apna-card cursor-pointer bg-darkcard rounded-2xl border border-darkborder p-5 hover:border-emerald-500 transition flex flex-col justify-between h-full">
            <div>
              <span className="text-3xl mb-3 block">🏛️</span>
              <h3 className="apna-text-main text-base sm:text-lg font-extrabold text-white mb-1">Government Offices</h3>
              <p className="apna-text-sub text-xs text-slate-400 mb-3">DC Office Tinsukia, Tinsukia Municipal Board (TMB) & District Transport Office (DTO).</p>
            </div>
            <span className="text-xs font-bold text-emerald-400">Check Office Contacts →</span>
          </div>
        </div>
      </div>
    </section>
  );
}
