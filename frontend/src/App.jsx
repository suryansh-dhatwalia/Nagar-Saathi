import Toaster from './components/common/Toaster';
import PhotoViewer from './components/common/PhotoViewer';
import Footer from './components/layout/Footer';
import Header from './components/layout/Header';
import TopBar from './components/layout/TopBar';
import AnnouncementBar from './components/layout/AnnouncementBar';
import ComingSoon from './components/layout/ComingSoon';
import AdvertiseModal from './components/modals/AdvertiseModal';
import { AdDurationModal, AdminEditModal, CategoryDeleteModal, ContributorRequiredModal, ThankYouModal } from './components/modals/AdminDialogs';
import JobSeekerModal from './components/modals/JobSeekerModal';
import LegalModal from './components/modals/LegalModal';
import LoginModal from './components/modals/LoginModal';
import DeleteAccountModal from './components/modals/DeleteAccountModal';
import MarketDetailModal from './components/modals/MarketDetailModal';
import ProfileModal from './components/modals/ProfileModal';
import SellModal from './components/modals/SellModal';
import ServiceModal from './components/modals/ServiceModal';
import WelfareModal from './components/modals/WelfareModal';
import useAppEffects from './hooks/useAppEffects';
import { useStore } from './store/store';
import AdminView from './views/admin/AdminView';
import CentresView from './views/CentresView';
import CityGuideView from './views/CityGuideView';
import CommunityView from './views/CommunityView';
import ContributorView from './views/ContributorView';
import DirectoryView from './views/DirectoryView';
import HomeView from './views/home/HomeView';
import JobsView from './views/JobsView';
import MarketView from './views/MarketView';
import NewsView from './views/NewsView';

/**
 * Page views in the original DOM order. All stay mounted (hidden with the `hidden` class),
 * so form input and scroll state survive tab switches exactly as in the original page.
 */
const VIEWS = [
  ['home', HomeView],
  ['directory', DirectoryView],
  ['community', CommunityView],
  ['centres', CentresView],
  ['jobs', JobsView],
  ['news', NewsView],
  ['cityguide', CityGuideView],
  ['contributor', ContributorView],
  ['market', MarketView],
  ['admin', AdminView],
];

export default function App() {
  useAppEffects();
  const activeTab = useStore((s) => s.activeTab);
  // The admin panel is a separate workspace: none of the public website's bars, menu or footer.
  const onAdmin = activeTab === 'admin';
  const dataStatus = useStore((s) => s.dataStatus);
  const comingSoon = useStore((s) => s.comingSoon.enabled);
  const previewAccess = useStore((s) => !!(s.serverMeta && s.serverMeta.previewAccess) || s.isAdminUnlocked);

  // Until the server answers we do not know whether Coming Soon is on, so show a plain splash
  // rather than flashing the real website. /admin always opens normally.
  if (!onAdmin && dataStatus === 'loading') {
    return (
      <>
        <Toaster />
        <div id="site-splash" className="min-h-screen flex items-center justify-center">
          <div className="w-10 h-10 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin" aria-label="Loading" />
        </div>
      </>
    );
  }
  if (!onAdmin && comingSoon && !previewAccess) {
    return (
      <>
        <Toaster />
        <ComingSoon />
      </>
    );
  }

  return (
    <>
      <Toaster />
      {!onAdmin && (
        <>
          <AnnouncementBar />
          <TopBar />
          <Header />
          <div className="border-b border-dashed border-slate-700/80"></div>
        </>
      )}
      <main className="flex-grow">
        {VIEWS.map(([name, View]) => (
          <View key={name} hidden={activeTab !== name} />
        ))}
      </main>
      {!onAdmin && <Footer />}
      <ProfileModal />
      <JobSeekerModal />
      <ServiceModal />
      <AdvertiseModal />
      <SellModal />
      <MarketDetailModal />
      <LoginModal />
      <DeleteAccountModal />
      <WelfareModal />
      <LegalModal />
      <AdminEditModal />
      <ContributorRequiredModal />
      <ThankYouModal />
      <CategoryDeleteModal />
      <AdDurationModal />
      <PhotoViewer />
    </>
  );
}
