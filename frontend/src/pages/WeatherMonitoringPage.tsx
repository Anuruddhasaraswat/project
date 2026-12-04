import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Cloud,
  CloudRain,
  Droplets,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  Sun,
  Wind,
} from 'lucide-react';
import { weatherApi, type WeatherResponse } from '../api';
import { useLanguage } from '../i18n/LanguageContext';

export function WeatherMonitoringPage() {
  const { t } = useLanguage();
  const [locationInput, setLocationInput] = useState('Pune,IN');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [weather, setWeather] = useState<WeatherResponse | null>(null);

  const handleFetch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!locationInput.trim()) {
      setError('Please enter a farm location or city.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await weatherApi.getByLocation(locationInput.trim());
      setWeather(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch weather data.');
      setWeather(null);
    } finally {
      setLoading(false);
    }
  };

  const riskStyle = (level: 'Low' | 'Moderate' | 'High') => {
    if (level === 'Low') return 'border-[#2D6A4F]/25 bg-[#2D6A4F]/10 text-[#1B4332]';
    if (level === 'Moderate') return 'border-[#C98A2C]/30 bg-[#C98A2C]/12 text-[#8C5B12]';
    return 'border-[#C86D51]/30 bg-[#C86D51]/12 text-[#9E4227]';
  };

  return (
    <div className="space-y-6">
      {/* Location Search Form */}
      <form
        onSubmit={handleFetch}
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-5 shadow-xs"
      >
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#1D261F]">{t.weather.title}</h2>
          <p className="text-xs text-[#5C675E]">{t.weather.subtitle}</p>
        </div>

        <div className="flex w-full gap-2 sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <MapPin className="absolute top-2.5 left-3 h-4 w-4 text-[#2D6A4F]" />
            <input
              type="text"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              placeholder={t.weather.placeholder}
              className="w-full rounded-xl border border-[#E3DDD1] bg-white py-2 pr-3 pl-9 text-xs focus:border-[#2D6A4F] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2D6A4F] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            {loading ? t.weather.fetching : t.weather.getWeather}
          </button>
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#C86D51]/30 bg-[#C86D51]/10 p-4 text-xs text-[#9E4227]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>{t.weather.unavailable}</strong> {error}
          </div>
        </div>
      )}

      {!weather && !error && !loading && (
        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-8 text-center shadow-xs">
          <Sun className="mx-auto h-8 w-8 text-[#C98A2C]" />
          <h3 className="mt-3 font-serif text-lg font-semibold text-[#1D261F]">
            {t.weather.readyTitle}
          </h3>
          <p className="mt-1 text-xs text-[#5C675E]">{t.weather.readyDesc}</p>
        </div>
      )}

      {weather && (
        <>
          {/* Current Weather + Forecast Strip */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl bg-[#1B4332] p-6 text-[#FCFBF8] shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#B7CEBE] uppercase">
                  {weather.location}
                </span>
                <Sun className="h-5 w-5 text-[#E9C46A]" />
              </div>
              <div className="mt-4 font-mono text-4xl font-semibold">
                {weather.current.temp_c}°C
              </div>
              <div className="mt-1 text-sm text-[#D8E6DC]">{weather.current.condition}</div>

              <div className="mt-6 grid grid-cols-3 gap-2 border-t border-white/15 pt-4 text-xs">
                <div className="flex items-center gap-1">
                  <Droplets className="h-3.5 w-3.5 text-[#E9C46A]" />
                  <span>{weather.current.humidity_pct}% RH</span>
                </div>
                <div className="flex items-center gap-1">
                  <CloudRain className="h-3.5 w-3.5 text-[#E9C46A]" />
                  <span>{weather.current.rain_mm} mm</span>
                </div>
                <div className="flex items-center gap-1">
                  <Wind className="h-3.5 w-3.5 text-[#E9C46A]" />
                  <span>{weather.current.wind_kmh} km/h</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-2">
              <h3 className="font-serif text-lg font-semibold text-[#1D261F]">
                5-Day Forecast Summary
              </h3>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {weather.forecast.map((d) => (
                  <div
                    key={d.date}
                    className="rounded-xl border border-[#E3DDD1] bg-[#F6F3EC]/65 p-3 text-center"
                  >
                    <div className="font-mono text-[11px] font-semibold text-[#1D261F]">
                      {d.date.slice(5)}
                    </div>
                    <div className="my-2.5 flex justify-center">
                      {d.rain_mm > 2 ? (
                        <CloudRain className="h-5 w-5 text-[#2D6A4F]" />
                      ) : d.condition.toLowerCase().includes('cloud') ? (
                        <Cloud className="h-5 w-5 text-[#5C675E]" />
                      ) : (
                        <Sun className="h-5 w-5 text-[#C98A2C]" />
                      )}
                    </div>
                    <div className="font-mono text-xs font-semibold">
                      {d.high_c}° <span className="font-normal text-[#7A847B]">/ {d.low_c}°</span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[#2D6A4F]">{d.rain_mm} mm</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bilingual Alerts & Disease Risk */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-7">
              <h3 className="font-serif text-lg font-semibold text-[#1D261F]">
                Farming Alerts (English &amp; हिन्दी)
              </h3>
              <div className="mt-4 space-y-3">
                {weather.alerts.map((al, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E3DDD1] bg-[#F6F3EC]/65 p-4 text-xs"
                  >
                    <div className="font-medium text-[#1D261F]">{al.en}</div>
                    <div className="mt-1 text-[#2D6A4F]">{al.hi}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-semibold text-[#1D261F]">
                  Disease Risk Estimate
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${riskStyle(
                    weather.disease_risk.level,
                  )}`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {weather.disease_risk.level} Risk
                </span>
              </div>

              <div className="mt-4 rounded-xl border border-[#E3DDD1] bg-[#F6F3EC]/70 p-4 text-xs">
                <div className="font-medium text-[#1D261F]">{weather.disease_risk.en}</div>
                <div className="mt-1.5 text-[#2D6A4F]">{weather.disease_risk.hi}</div>
              </div>
            </div>
          </div>

          {/* Forecast BarChart */}
          {weather.forecast.length > 0 && (
            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
              <h3 className="font-serif text-lg font-semibold text-[#1D261F]">
                Forecast High Temperature (°C) &amp; Rainfall (mm)
              </h3>
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={weather.forecast}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D6" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#5C675E' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#5C675E' }} />
                    <Tooltip />
                    <Bar dataKey="high_c" name="High (°C)" fill="#C98A2C" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="rain_mm" name="Rain (mm)" fill="#2D6A4F" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
