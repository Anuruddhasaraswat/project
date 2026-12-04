import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Loader2,
  Sprout,
} from 'lucide-react';
import { cropApi, type CropRecommendationResult } from '../api';
import { useLanguage } from '../i18n/LanguageContext';

const REGIONS = [
  'Indo-Gangetic Plains',
  'Central Plateau & Hills',
  'Western Dry & Arid',
  'Southern Peninsular',
  'Coastal & Deltaic',
];

export function CropRecommendationPage() {
  const { t } = useLanguage();
  const [nitrogen, setNitrogen] = useState('90');
  const [phosphorus, setPhosphorus] = useState('42');
  const [potassium, setPotassium] = useState('43');
  const [ph, setPh] = useState('6.5');
  const [temp, setTemp] = useState('21');
  const [humidity, setHumidity] = useState('82');
  const [rainfall, setRainfall] = useState('203');
  const [season, setSeason] = useState<'Kharif' | 'Rabi' | 'Zaid' | 'Perennial'>('Kharif');
  const [water, setWater] = useState<'Low' | 'Moderate' | 'High'>('High');
  const [region, setRegion] = useState(REGIONS[0]);
  const [areaAcres, setAreaAcres] = useState('2.5');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CropRecommendationResult | null>(null);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await cropApi.predict({
        nitrogen: Number(nitrogen),
        phosphorus: Number(phosphorus),
        potassium: Number(potassium),
        temperature: Number(temp),
        humidity: Number(humidity),
        ph: Number(ph),
        rainfall: Number(rainfall),
        season,
        water_availability: water,
        region,
        area_acres: Math.max(0.1, Number(areaAcres) || 1),
      });
      setResult(res);
      setSelectedForCompare(res.recommendations.slice(0, 3).map((r) => r.crop));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prediction failed.');
    } finally {
      setLoading(false);
    }
  };

  const toggleCompare = (crop: string) => {
    setSelectedForCompare((prev) =>
      prev.includes(crop)
        ? prev.filter((c) => c !== crop)
        : prev.length < 3
          ? [...prev, crop]
          : prev,
    );
  };

  const riskBadge = (level: 'Low' | 'Moderate' | 'High') => {
    if (level === 'Low') return 'bg-[#2D6A4F]/12 text-[#1B4332] border-[#2D6A4F]/25';
    if (level === 'Moderate') return 'bg-[#C98A2C]/15 text-[#8C5B12] border-[#C98A2C]/30';
    return 'bg-[#C86D51]/15 text-[#9E4227] border-[#C86D51]/30';
  };

  const comparedCrops =
    result?.recommendations.filter((r) => selectedForCompare.includes(r.crop)) ?? [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Input Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-5"
        >
          <h2 className="font-serif text-xl font-semibold text-[#1D261F]">{t.cropRec.title}</h2>
          <p className="mt-1 text-xs text-[#5C675E]">{t.cropRec.subtitle}</p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">N (ppm)</label>
              <input
                type="number"
                required
                min="0"
                max="300"
                value={nitrogen}
                onChange={(e) => setNitrogen(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">P (ppm)</label>
              <input
                type="number"
                required
                min="0"
                max="300"
                value={phosphorus}
                onChange={(e) => setPhosphorus(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">K (ppm)</label>
              <input
                type="number"
                required
                min="0"
                max="300"
                value={potassium}
                onChange={(e) => setPotassium(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">Soil pH</label>
              <input
                type="number"
                required
                step="0.1"
                min="3"
                max="10"
                value={ph}
                onChange={(e) => setPh(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">Temp (°C)</label>
              <input
                type="number"
                required
                step="0.1"
                min="-5"
                max="55"
                value={temp}
                onChange={(e) => setTemp(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">Humidity (%)</label>
              <input
                type="number"
                required
                step="0.1"
                min="0"
                max="100"
                value={humidity}
                onChange={(e) => setHumidity(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">Rainfall (mm)</label>
              <input
                type="number"
                required
                step="0.1"
                min="0"
                max="1000"
                value={rainfall}
                onChange={(e) => setRainfall(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">Area (Acres)</label>
              <input
                type="number"
                required
                step="0.1"
                min="0.1"
                max="10000"
                value={areaAcres}
                onChange={(e) => setAreaAcres(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">Season</label>
              <select
                value={season}
                onChange={(e) => setSeason(e.target.value as typeof season)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
              >
                <option value="Kharif">Kharif (Monsoon)</option>
                <option value="Rabi">Rabi (Winter)</option>
                <option value="Zaid">Zaid (Summer)</option>
                <option value="Perennial">Perennial (Year-round)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">
                Water Availability
              </label>
              <select
                value={water}
                onChange={(e) => setWater(e.target.value as typeof water)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
              >
                <option value="Low">Low (Rainfed)</option>
                <option value="Moderate">Moderate</option>
                <option value="High">High (Assured Irrigation)</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-[#465148]">
                Agro-Climatic Region
              </label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] py-2.5 text-xs font-medium text-white transition hover:bg-[#2D6A4F] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sprout className="h-4 w-4" />}
            {loading ? t.cropRec.loading : t.cropRec.submit}
          </button>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#C86D51]/30 bg-[#C86D51]/10 p-3 text-xs text-[#9E4227]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </form>

        {/* Right: Top Recommended Crops */}
        <div className="space-y-4 lg:col-span-7">
          {result ? (
            <>
              <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#5C675E]">
                      {result.region} · {result.season} · {result.water_availability} Water ·{' '}
                      {result.area_acres} ac
                    </div>
                    <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#1D261F]">
                      {t.cropRec.rankedTitle}
                    </h2>
                  </div>
                  <span className="text-[11px] text-[#5C675E]">{t.cropRec.compareHint}</span>
                </div>

                <div className="mt-4 space-y-3">
                  {result.recommendations.map((rec) => {
                    const checked = selectedForCompare.includes(rec.crop);
                    return (
                      <div
                        key={rec.crop}
                        className="rounded-2xl border border-[#E3DDD1] bg-[#F6F3EC]/65 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCompare(rec.crop)}
                              className="h-4 w-4 accent-[#1B4332]"
                              title="Select to compare"
                            />
                            <div>
                              <h3 className="font-serif text-lg font-semibold text-[#1D261F]">
                                {rec.crop}
                              </h3>
                              <div className="text-[11px] text-[#5C675E]">
                                Seasons: {rec.preferred_seasons.join(', ')} · Water:{' '}
                                {rec.water_requirement}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${riskBadge(
                                rec.risk_level,
                              )}`}
                            >
                              {rec.risk_level} Risk
                            </span>
                            <span className="rounded-xl bg-[#1B4332] px-3 py-1 font-mono text-xs font-semibold text-white">
                              {rec.suitability_score}/100
                            </span>
                          </div>
                        </div>

                        {/* Suitability bar */}
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E3DDD1]">
                          <div
                            className="h-full rounded-full bg-[#2D6A4F]"
                            style={{ width: `${rec.suitability_score}%` }}
                          />
                        </div>

                        {/* Risk notes & Estimates */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[#465148]">{rec.risk_notes[0]}</span>
                          <span className="font-mono text-[#1B4332]">
                            Est. Profit: ₹{rec.estimates.profit_inr.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-8 text-center shadow-xs">
              <Sprout className="h-8 w-8 text-[#2D6A4F]" />
              <h3 className="mt-3 font-serif text-lg font-semibold text-[#1D261F]">
                {t.cropRec.readyTitle}
              </h3>
              <p className="mt-1 max-w-md text-xs text-[#5C675E]">{t.cropRec.readyDesc}</p>
            </div>
          )}
        </div>
      </div>

      {/* Side-by-Side Comparison Table */}
      {comparedCrops.length > 0 && (
        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-[#2D6A4F]" />
              <h2 className="font-serif text-xl font-semibold text-[#1D261F]">
                {t.cropRec.compareTitle}
              </h2>
            </div>
            <span className="text-xs text-[#5C675E]">
              {result?.area_acres} ac · INR
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E3DDD1] text-xs font-medium text-[#5C675E] uppercase">
                  <th className="py-2.5 pr-4">{t.cropRec.colCrop}</th>
                  <th className="px-4 py-2.5">{t.cropRec.colSuit}</th>
                  <th className="px-4 py-2.5">{t.cropRec.colRisk}</th>
                  <th className="px-4 py-2.5">{t.cropRec.colYield}</th>
                  <th className="px-4 py-2.5">{t.cropRec.colExp}</th>
                  <th className="px-4 py-2.5">{t.cropRec.colRev}</th>
                  <th className="py-2.5 pl-4 text-right">{t.cropRec.colProfit}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {comparedCrops.map((c) => (
                  <tr key={c.crop} className="hover:bg-[#F6F3EC]/60">
                    <td className="py-3 pr-4 font-medium text-[#1D261F]">{c.crop}</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1B4332]">
                      {c.suitability_score}/100
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${riskBadge(
                          c.risk_level,
                        )}`}
                      >
                        {c.risk_level}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{c.estimates.yield_qtl} qtl</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#9E4227]">
                      ₹{c.estimates.expenses_inr.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      ₹{c.estimates.revenue_inr.toLocaleString()}
                    </td>
                    <td className="py-3 pl-4 text-right font-mono text-xs font-semibold text-[#1B4332]">
                      ₹{c.estimates.profit_inr.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
