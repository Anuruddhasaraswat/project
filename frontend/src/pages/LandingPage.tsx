import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CloudSun,
  Languages,
  ScanSearch,
  Sprout,
  Wallet,
} from 'lucide-react';
import { FarmerHeroIllustration } from '../components/FarmerHeroIllustration';
import { useLanguage } from '../i18n/LanguageContext';

interface LandingPageProps {
  onNavigateAuth: (mode: 'login' | 'register') => void;
  onEnterDashboard: () => void;
}

export function LandingPage({ onNavigateAuth, onEnterDashboard }: LandingPageProps) {
  const { language, toggleLanguage, t } = useLanguage();

  const features = [
    { icon: ScanSearch, title: t.landing.f1Title, desc: t.landing.f1Desc },
    { icon: Sprout, title: t.landing.f2Title, desc: t.landing.f2Desc },
    { icon: CloudSun, title: t.landing.f3Title, desc: t.landing.f3Desc },
    { icon: BookOpen, title: t.landing.f4Title, desc: t.landing.f4Desc },
    { icon: Wallet, title: t.landing.f5Title, desc: t.landing.f5Desc },
    { icon: BarChart3, title: t.landing.f6Title, desc: t.landing.f6Desc },
  ];

  return (
    <div className="min-h-screen bg-[#F6F3EC] bg-organic-grid text-[#1D261F]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E3DDD1]/80 bg-[#FCFBF8]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#F6F3EC] sm:h-9 sm:w-9">
              <Sprout className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <span className="truncate font-serif text-base font-semibold tracking-tight sm:text-lg">
              {t.brand}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DDD1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1B4332] sm:px-3"
            >
              <Languages className="h-3.5 w-3.5 text-[#2D6A4F]" />
              <span>{language === 'en' ? 'EN' : 'हिन्दी'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="hidden rounded-xl px-3.5 py-2 text-xs font-medium text-[#465148] transition hover:bg-[#F6F3EC] hover:text-[#1D261F] sm:inline-flex"
            >
              {t.nav.signIn}
            </button>
            <button
              type="button"
              onClick={onEnterDashboard}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1B4332] px-3 py-1.5 text-xs font-medium text-[#FCFBF8] shadow-xs transition hover:bg-[#2D6A4F] sm:px-4 sm:py-2"
            >
              {t.nav.openDashboard}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-5 sm:pt-20 sm:pb-16">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2D6A4F]/20 bg-white/75 px-3.5 py-1.5 text-xs font-medium text-[#1B4332] backdrop-blur-sm">
              <Languages className="h-3.5 w-3.5 shrink-0 text-[#C86D51]" />
              <span>{t.landing.badge}</span>
            </div>

            <h1 className="mt-5 font-serif text-3xl leading-tight font-semibold tracking-tight text-[#1D261F] sm:text-5xl">
              {t.landing.heroTitle1}
              <span className="text-[#2D6A4F]">{t.landing.heroTitle2}</span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#525E54] sm:text-base">
              {t.landing.heroDesc}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={onEnterDashboard}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-6 py-3 text-sm font-medium text-[#FCFBF8] shadow-sm transition hover:bg-[#2D6A4F] sm:w-auto"
              >
                {t.landing.ctaDashboard}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateAuth('register')}
                className="w-full rounded-xl border border-[#D5CEC0] bg-white/80 px-6 py-3 text-center text-sm font-medium text-[#1D261F] backdrop-blur-sm transition hover:border-[#2D6A4F] sm:w-auto"
              >
                {t.landing.ctaRegister}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <FarmerHeroIllustration />
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="mb-8">
          <h2 className="font-serif text-2xl font-semibold text-[#1D261F] sm:text-3xl">
            {t.landing.featuresHeading}
          </h2>
          <p className="mt-1 text-sm text-[#5C675E]">{t.landing.featuresSub}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 transition hover:-translate-y-0.5 hover:border-[#2D6A4F]/40 hover:shadow-xs"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2D6A4F]/10 text-[#1B4332]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-serif text-lg font-semibold text-[#1D261F]">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5C675E]">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
