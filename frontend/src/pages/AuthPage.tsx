import { useState } from 'react';
import { ArrowLeft, Languages, Loader2, Lock, Mail, Sprout, User } from 'lucide-react';
import { authApi, setStoredToken } from '../api';
import { useLanguage } from '../i18n/LanguageContext';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  onBackLanding: () => void;
  onSuccessAuth: (userName: string) => void;
}

export function AuthPage({
  initialMode = 'login',
  onBackLanding,
  onSuccessAuth,
}: AuthPageProps) {
  const { language, toggleLanguage, t } = useLanguage();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [farmName, setFarmName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError(t.auth.errMissing);
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setError(t.auth.errPassLen);
      return;
    }
    if (mode === 'register' && (!fullName.trim() || !farmName.trim())) {
      setError(t.auth.errProfile);
      return;
    }

    setLoading(true);
    try {
      const res =
        mode === 'register'
          ? await authApi.register({
              full_name: fullName.trim(),
              email: email.trim(),
              password,
              farm_name: farmName.trim(),
              language,
            })
          : await authApi.login({
              email: email.trim(),
              password,
            });
      setStoredToken(res.access_token);
      onSuccessAuth(res.user.full_name);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.errFailed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F6F3EC] bg-organic-grid px-4 py-10 text-[#1D261F]">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-5 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackLanding}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C675E] transition hover:text-[#1B4332]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t.nav.backLanding}
          </button>

          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DDD1] bg-white px-3 py-1 text-xs font-medium text-[#1B4332]"
          >
            <Languages className="h-3.5 w-3.5 text-[#2D6A4F]" />
            <span>{language === 'en' ? 'EN' : 'हिन्दी'}</span>
          </button>
        </div>

        <div className="rounded-3xl border border-white/80 bg-white/85 p-5 shadow-sm backdrop-blur-md sm:p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B4332] text-[#F6F3EC]">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-semibold text-[#1D261F]">{t.brand}</h1>
              <p className="text-xs text-[#5C675E]">{t.auth.subtitle}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 rounded-xl border border-[#E3DDD1] bg-[#F6F3EC] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-medium transition ${
                mode === 'login' ? 'bg-[#1B4332] text-white shadow-xs' : 'text-[#5C675E]'
              }`}
            >
              {t.auth.signInTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-medium transition ${
                mode === 'register' ? 'bg-[#1B4332] text-white shadow-xs' : 'text-[#5C675E]'
              }`}
            >
              {t.auth.registerTab}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#465148]">
                    {t.auth.fullName}
                  </label>
                  <div className="relative">
                    <User className="absolute top-2.5 left-3 h-4 w-4 text-[#7A847B]" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-[#E3DDD1] bg-white py-2 pr-3 pl-9 text-sm focus:border-[#2D6A4F] focus:outline-none"
                      placeholder="Aarav Patel"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#465148]">
                    {t.auth.farmName}
                  </label>
                  <input
                    type="text"
                    value={farmName}
                    onChange={(e) => setFarmName(e.target.value)}
                    className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-sm focus:border-[#2D6A4F] focus:outline-none"
                    placeholder="Solstice Valley Estates"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#465148]">{t.auth.email}</label>
              <div className="relative">
                <Mail className="absolute top-2.5 left-3 h-4 w-4 text-[#7A847B]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#E3DDD1] bg-white py-2 pr-3 pl-9 text-sm focus:border-[#2D6A4F] focus:outline-none"
                  placeholder="farmer@example.com"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#465148]">
                {t.auth.password}
              </label>
              <div className="relative">
                <Lock className="absolute top-2.5 left-3 h-4 w-4 text-[#7A847B]" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E3DDD1] bg-white py-2 pr-3 pl-9 text-sm focus:border-[#2D6A4F] focus:outline-none"
                  placeholder={t.auth.passwordPlaceholder}
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-[#C86D51]/30 bg-[#C86D51]/10 px-3 py-2 text-xs text-[#9E4227]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] py-2.5 text-sm font-medium text-white transition hover:bg-[#2D6A4F] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'login' ? t.auth.submitLogin : t.auth.submitRegister}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
