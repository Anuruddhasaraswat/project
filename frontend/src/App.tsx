import { Suspense, lazy, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CloudSun,
  Home,
  Languages,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  ScanSearch,
  Settings,
  Sprout,
  Tractor,
  User,
  Wallet,
  Wheat,
  X,
} from 'lucide-react';
import { authApi, clearStoredToken, getStoredToken } from './api';
import { useLanguage } from './i18n/LanguageContext';
import { LandingPage } from './pages/LandingPage';

const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const CropDiaryPage = lazy(() =>
  import('./pages/CropDiaryPage').then((m) => ({ default: m.CropDiaryPage })),
);
const CropRecommendationPage = lazy(() =>
  import('./pages/CropRecommendationPage').then((m) => ({ default: m.CropRecommendationPage })),
);
const DiseaseDetectionPage = lazy(() =>
  import('./pages/DiseaseDetectionPage').then((m) => ({ default: m.DiseaseDetectionPage })),
);
const FarmManagementPage = lazy(() =>
  import('./pages/FarmManagementPage').then((m) => ({ default: m.FarmManagementPage })),
);
const FarmerDashboardPage = lazy(() =>
  import('./pages/FarmerDashboardPage').then((m) => ({ default: m.FarmerDashboardPage })),
);
const FinancialManagementPage = lazy(() =>
  import('./pages/FinancialManagementPage').then((m) => ({ default: m.FinancialManagementPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const WeatherMonitoringPage = lazy(() =>
  import('./pages/WeatherMonitoringPage').then((m) => ({ default: m.WeatherMonitoringPage })),
);

function PageLoader() {
  return (
    <div className="flex min-h-[240px] items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-[#2D6A4F]" />
    </div>
  );
}

type PageId =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'disease'
  | 'crop-rec'
  | 'farm-mgmt'
  | 'diary'
  | 'weather'
  | 'finance'
  | 'analytics'
  | 'settings';

export default function App() {
  const { language, setLanguage, toggleLanguage, t } = useLanguage();
  const [page, setPage] = useState<PageId>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userName, setUserName] = useState('Account');
  const [isLoggedIn, setIsLoggedIn] = useState(() => Boolean(getStoredToken()));

  const sidebarItems: {
    id: Exclude<PageId, 'landing' | 'auth'>;
    label: string;
    icon: typeof LayoutDashboard;
  }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'disease', label: t.nav.disease, icon: ScanSearch },
    { id: 'crop-rec', label: t.nav.cropRec, icon: Wheat },
    { id: 'farm-mgmt', label: t.nav.farmMgmt, icon: Tractor },
    { id: 'diary', label: t.nav.diary, icon: BookOpen },
    { id: 'weather', label: t.nav.weather, icon: CloudSun },
    { id: 'finance', label: t.nav.finance, icon: Wallet },
    { id: 'analytics', label: t.nav.analytics, icon: BarChart3 },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setIsLoggedIn(false);
      return;
    }
    authApi
      .me()
      .then((user) => {
        setIsLoggedIn(true);
        setUserName(user.full_name);
        if (user.language === 'hi' || user.language === 'en') {
          setLanguage(user.language);
        }
      })
      .catch(() => {
        clearStoredToken();
        setIsLoggedIn(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    try {
      if (getStoredToken()) {
        await authApi.logout();
      }
    } catch {
      // ignore network error during logout
    } finally {
      clearStoredToken();
      setIsLoggedIn(false);
      setUserName('Account');
      setAuthMode('login');
      setPage('auth');
      setMobileMenuOpen(false);
    }
  };

  if (page === 'landing') {
    return (
      <LandingPage
        onNavigateAuth={(mode) => {
          setAuthMode(mode);
          setPage('auth');
        }}
        onEnterDashboard={() => {
          if (getStoredToken()) {
            setIsLoggedIn(true);
            setPage('dashboard');
          } else {
            setAuthMode('login');
            setPage('auth');
          }
        }}
      />
    );
  }

  if (page === 'auth') {
    return (
      <Suspense fallback={<PageLoader />}>
        <AuthPage
          initialMode={authMode}
          onBackLanding={() => setPage('landing')}
          onSuccessAuth={(name) => {
            setIsLoggedIn(true);
            setUserName(name);
            setPage('dashboard');
          }}
        />
      </Suspense>
    );
  }

  const currentNav = sidebarItems.find((item) => item.id === page);
  const pageTitle = currentNav ? currentNav.label : t.nav.dashboard;

  const navigateTo = (target: PageId) => {
    setPage(target);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F6F3EC] bg-organic-grid text-[#1D261F] lg:h-screen lg:overflow-hidden">
      <div className="flex min-h-screen lg:h-full">
        {/* Desktop Sidebar */}
        <aside className="hidden w-68 shrink-0 flex-col justify-between overflow-y-auto border-r border-[#E3DDD1] bg-[#FCFBF8] px-4 py-5 lg:flex lg:h-full">
          <div>
            <button
              type="button"
              onClick={() => navigateTo('landing')}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-1 text-left transition hover:bg-[#F6F3EC]"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-[#F6F3EC]">
                <Sprout className="h-5 w-5" />
              </div>
              <div>
                <div className="font-serif text-lg font-semibold leading-tight text-[#1D261F]">
                  {t.brand}
                </div>
                <div className="text-[10px] font-medium tracking-widest text-[#2D6A4F] uppercase">
                  {t.tagline}
                </div>
              </div>
            </button>

            <nav className="mt-6 space-y-1">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition ${
                      active
                        ? 'bg-[#1B4332] text-[#FCFBF8] shadow-xs'
                        : 'text-[#465148] hover:bg-[#F6F3EC] hover:text-[#1D261F]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#E9C46A]' : 'text-[#5C675E]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2 border-t border-[#E3DDD1] pt-4">
            <button
              type="button"
              onClick={() => navigateTo('landing')}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#5C675E] transition hover:bg-[#F6F3EC] hover:text-[#1D261F]"
            >
              <Home className="h-4 w-4" />
              {t.nav.landing}
            </button>
            {isLoggedIn ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#9E4227] transition hover:bg-[#C86D51]/10"
              >
                <LogOut className="h-4 w-4" />
                {t.nav.signOut}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  navigateTo('auth');
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#1B4332] transition hover:bg-[#2D6A4F]/10"
              >
                <User className="h-4 w-4" />
                {t.nav.signIn}
              </button>
            )}
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#1D261F]/40 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between overflow-y-auto bg-[#FCFBF8] p-5 shadow-xl">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1B4332] text-white">
                      <Sprout className="h-4 w-4" />
                    </div>
                    <span className="font-serif text-lg font-semibold">{t.brand}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg p-1.5 text-[#5C675E] hover:bg-[#F6F3EC]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="mt-6 space-y-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon;
                    const active = page === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition ${
                          active
                            ? 'bg-[#1B4332] text-white'
                            : 'text-[#465148] hover:bg-[#F6F3EC]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="mt-4 space-y-2 border-t border-[#E3DDD1] pt-4">
                <button
                  type="button"
                  onClick={() => navigateTo('landing')}
                  className="flex w-full items-center gap-2 rounded-xl border border-[#E3DDD1] px-3 py-2 text-xs font-medium text-[#465148]"
                >
                  <Home className="h-4 w-4" />
                  {t.nav.backLanding}
                </button>
                {isLoggedIn ? (
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#9E4227] transition hover:bg-[#C86D51]/10"
                  >
                    <LogOut className="h-4 w-4" />
                    {t.nav.signOut}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      navigateTo('auth');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#1B4332] transition hover:bg-[#2D6A4F]/10"
                  >
                    <User className="h-4 w-4" />
                    {t.nav.signIn}
                  </button>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col lg:h-full lg:overflow-y-auto">
          {/* Top Navigation Bar */}
          <header className="sticky top-0 z-20 border-b border-[#E3DDD1]/90 bg-[#FCFBF8]/80 px-4 py-3.5 backdrop-blur-md sm:px-8">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="shrink-0 rounded-xl border border-[#E3DDD1] bg-white p-2 text-[#1D261F] lg:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <h1 className="truncate font-serif text-lg font-semibold text-[#1D261F] sm:text-2xl">
                  {pageTitle}
                </h1>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DDD1] bg-white px-3 py-1.5 text-xs font-medium text-[#1B4332] transition hover:border-[#2D6A4F]"
                  title="Switch English / Hindi"
                >
                  <Languages className="h-3.5 w-3.5 text-[#2D6A4F]" />
                  <span>{language === 'en' ? 'EN' : 'हिन्दी'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('settings')}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E3DDD1] bg-white px-3 py-1.5 text-xs font-medium text-[#1D261F] transition hover:border-[#2D6A4F]"
                >
                  <User className="h-3.5 w-3.5 text-[#2D6A4F]" />
                  <span className="hidden sm:inline">{userName}</span>
                </button>
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8">
            {!isLoggedIn &&
            (page === 'dashboard' ||
              page === 'disease' ||
              page === 'farm-mgmt' ||
              page === 'diary' ||
              page === 'finance' ||
              page === 'analytics') ? (
              <div className="mx-auto max-w-lg rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-8 text-center shadow-xs">
                <h2 className="font-serif text-xl font-semibold text-[#1D261F]">
                  {t.auth.subtitle}
                </h2>
                <p className="mt-2 text-xs text-[#5C675E]">{t.farmMgmt.signInRequired}</p>
                <div className="mt-5 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setPage('auth');
                    }}
                    className="rounded-xl bg-[#1B4332] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#2D6A4F]"
                  >
                    {t.auth.submitLogin}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setPage('auth');
                    }}
                    className="rounded-xl border border-[#E3DDD1] bg-white px-5 py-2.5 text-xs font-medium text-[#1D261F] hover:border-[#2D6A4F]"
                  >
                    {t.auth.registerTab}
                  </button>
                </div>
              </div>
            ) : (
              <Suspense fallback={<PageLoader />}>
                {page === 'dashboard' && (
                  <FarmerDashboardPage onNavigate={(target) => navigateTo(target)} />
                )}
                {page === 'disease' && <DiseaseDetectionPage />}
                {page === 'crop-rec' && <CropRecommendationPage />}
                {page === 'farm-mgmt' && <FarmManagementPage />}
                {page === 'diary' && <CropDiaryPage />}
                {page === 'weather' && <WeatherMonitoringPage />}
                {page === 'finance' && <FinancialManagementPage />}
                {page === 'analytics' && <AnalyticsPage />}
                {page === 'settings' && (
                  <SettingsPage userName={userName} onUserNameChange={setUserName} />
                )}
              </Suspense>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
