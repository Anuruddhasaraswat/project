import { useState } from 'react';
import { Check, Languages, Moon, Sliders, Sun } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';

interface SettingsPageProps {
  userName: string;
  onUserNameChange: (name: string) => void;
}

export function SettingsPage({ userName, onUserNameChange }: SettingsPageProps) {
  const { language, setLanguage, t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const [areaUnit, setAreaUnit] = useState<'acres' | 'hectares'>('acres');
  const [tempUnit, setTempUnit] = useState<'C' | 'F'>('C');
  const [weatherAlerts, setWeatherAlerts] = useState(true);
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setLanguage(language);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-[#2D6A4F]" />
          <h2 className="font-serif text-xl font-semibold text-[#1D261F]">{t.settings.title}</h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#465148]">
              {t.settings.farmerName}
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => onUserNameChange(e.target.value)}
              className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-sm focus:border-[#2D6A4F] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#465148]">
              {t.settings.languageLabel}
            </label>
            <div className="relative">
              <Languages className="absolute top-2.5 left-3 h-4 w-4 text-[#2D6A4F]" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white py-2 pr-3 pl-9 text-sm"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#465148]">
              {t.settings.areaUnit}
            </label>
            <select
              value={areaUnit}
              onChange={(e) => setAreaUnit(e.target.value as 'acres' | 'hectares')}
              className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-sm"
            >
              <option value="acres">Acres (ac)</option>
              <option value="hectares">Hectares (ha)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#465148]">
              {t.settings.tempUnit}
            </label>
            <select
              value={tempUnit}
              onChange={(e) => setTempUnit(e.target.value as 'C' | 'F')}
              className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-sm"
            >
              <option value="C">Celsius (°C)</option>
              <option value="F">Fahrenheit (°F)</option>
            </select>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#E3DDD1] bg-[#F6F3EC]/65 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-medium text-[#1D261F]">{t.settings.themeLabel}</div>
            <div className="text-xs text-[#5C675E]">{t.settings.themeSub}</div>
          </div>
          <div className="inline-flex w-full rounded-xl border border-[#E3DDD1] bg-white p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition sm:flex-initial ${
                theme === 'light'
                  ? 'bg-[#1B4332] text-white shadow-xs'
                  : 'text-[#5C675E] hover:text-[#1D261F]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              {t.settings.themeLight}
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition sm:flex-initial ${
                theme === 'dark'
                  ? 'bg-[#1B4332] text-white shadow-xs'
                  : 'text-[#5C675E] hover:text-[#1D261F]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              {t.settings.themeDark}
            </button>
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-center justify-between rounded-xl border border-[#E3DDD1] bg-[#F6F3EC]/65 p-4">
          <div>
            <div className="text-sm font-medium text-[#1D261F]">{t.settings.alertsLabel}</div>
            <div className="text-xs text-[#5C675E]">{t.settings.alertsSub}</div>
          </div>
          <input
            type="checkbox"
            checked={weatherAlerts}
            onChange={(e) => setWeatherAlerts(e.target.checked)}
            className="h-4 w-4 accent-[#1B4332]"
          />
        </label>

        <div className="mt-5 flex items-center justify-between gap-3">
          {savedBanner ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2D6A4F]">
              <Check className="h-4 w-4" />
              {t.settings.savedMsg}
            </span>
          ) : (
            <span className="text-xs text-[#5C675E]">{t.settings.hintMsg}</span>
          )}
          <button
            type="submit"
            className="shrink-0 rounded-xl bg-[#1B4332] px-5 py-2 text-xs font-medium text-white transition hover:bg-[#2D6A4F]"
          >
            {t.settings.saveBtn}
          </button>
        </div>
      </div>
    </form>
  );
}
