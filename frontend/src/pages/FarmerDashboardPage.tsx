import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, FlaskConical, Leaf, Loader2, MapPin, Wallet } from 'lucide-react';
import {
  farmApi,
  financeApi,
  getStoredToken,
  type CropRecord,
  type FarmRecord,
  type FieldRecord,
  type FinanceSummary,
} from '../api';
import { useLanguage } from '../i18n/LanguageContext';

interface FarmerDashboardPageProps {
  onNavigate: (page: 'disease' | 'weather' | 'farm-mgmt' | 'finance') => void;
}

export function FarmerDashboardPage({ onNavigate }: FarmerDashboardPageProps) {
  const { t } = useLanguage();
  const isLoggedIn = Boolean(getStoredToken());

  const [loading, setLoading] = useState(isLoggedIn);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [crops, setCrops] = useState<CropRecord[]>([]);
  const [finance, setFinance] = useState<FinanceSummary | null>(null);

  useEffect(() => {
    if (!isLoggedIn) return;
    setLoading(true);
    Promise.all([
      farmApi.listFarms(),
      farmApi.listFields(),
      farmApi.listCrops(),
      financeApi.getSummary(),
    ])
      .then(([fa, fi, cr, fin]) => {
        setFarms(fa.items);
        setFields(fi.items);
        setCrops(cr.items);
        setFinance(fin);
      })
      .catch(() => {
        /* ignore */
      })
      .finally(() => setLoading(false));
  }, [isLoggedIn]);

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-[#C98A2C]/30 bg-[#C98A2C]/10 p-6 text-sm text-[#7C4F0D]">
        {t.farmMgmt.signInRequired}
      </div>
    );
  }

  const totalAcres = farms.reduce((sum, f) => sum + f.total_acres, 0);
  const avgPh =
    fields.length > 0
      ? (fields.reduce((sum, f) => sum + f.ph, 0) / fields.length).toFixed(1)
      : '—';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2D6A4F]/25 bg-[#2D6A4F]/10 px-3 py-1 text-xs font-medium text-[#1B4332]">
          {farms.length} Farm(s) · {totalAcres.toFixed(1)} Acres
        </span>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-xs text-[#5C675E]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2D6A4F]" />
          {t.farmMgmt.loading}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-white/80 bg-white/75 p-5 shadow-xs backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5C675E]">Active Crops</span>
            <Leaf className="h-4 w-4 text-[#2D6A4F]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#1D261F]">{crops.length}</div>
          <p className="mt-1 text-xs text-[#5C675E]">{farms.length} registered farms</p>
        </div>

        <div className="rounded-2xl border border-white/80 bg-white/75 p-5 shadow-xs backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5C675E]">{t.finance.netProfit}</span>
            <Wallet className="h-4 w-4 text-[#2D6A4F]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#1D261F]">
            ₹{(finance?.net_profit ?? 0).toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-[#5C675E]">
            {t.finance.totalRev}: ₹{(finance?.total_revenue ?? 0).toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-white/80 bg-white/75 p-5 shadow-xs backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5C675E]">{t.dashboard.phCard}</span>
            <FlaskConical className="h-4 w-4 text-[#C98A2C]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#1D261F]">{avgPh}</div>
          <p className="mt-1 text-xs text-[#5C675E]">{t.dashboard.phSub}</p>
        </div>

        <div className="rounded-2xl border border-white/80 bg-white/75 p-5 shadow-xs backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5C675E]">{t.dashboard.parcelsCard}</span>
            <MapPin className="h-4 w-4 text-[#1B4332]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#1D261F]">{fields.length}</div>
          <button
            type="button"
            onClick={() => onNavigate('farm-mgmt')}
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#2D6A4F] hover:underline"
          >
            {t.dashboard.manageLink} <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Live Financial Chart + Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-2">
          <h2 className="font-serif text-lg font-semibold text-[#1D261F]">
            {t.finance.chartRevExp}
          </h2>
          <div className="mt-4 h-64 w-full">
            {(finance?.crop_wise ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={finance?.crop_wise ?? []}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D6" />
                  <XAxis dataKey="crop" tick={{ fontSize: 11, fill: '#5C675E' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#5C675E' }} />
                  <Tooltip />
                  <Bar dataKey="revenue" name="Revenue" fill="#2D6A4F" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#C86D51" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#5C675E]">
                {t.finance.noRecords}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
          <h2 className="font-serif text-lg font-semibold text-[#1D261F]">
            {t.dashboard.quickTitle}
          </h2>
          <p className="mt-1 text-xs text-[#5C675E]">{t.dashboard.quickSub}</p>
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('disease')}
              className="flex w-full items-center justify-between rounded-xl border border-[#E3DDD1] bg-[#F6F3EC] px-4 py-3 text-left text-xs font-medium text-[#1D261F] transition hover:border-[#2D6A4F]"
            >
              <span>{t.dashboard.qaDisease}</span>
              <ArrowUpRight className="h-4 w-4 text-[#2D6A4F]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('weather')}
              className="flex w-full items-center justify-between rounded-xl border border-[#E3DDD1] bg-[#F6F3EC] px-4 py-3 text-left text-xs font-medium text-[#1D261F] transition hover:border-[#2D6A4F]"
            >
              <span>{t.dashboard.qaWeather}</span>
              <ArrowUpRight className="h-4 w-4 text-[#2D6A4F]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('farm-mgmt')}
              className="flex w-full items-center justify-between rounded-xl border border-[#E3DDD1] bg-[#F6F3EC] px-4 py-3 text-left text-xs font-medium text-[#1D261F] transition hover:border-[#2D6A4F]"
            >
              <span>{t.dashboard.qaFarm}</span>
              <ArrowUpRight className="h-4 w-4 text-[#2D6A4F]" />
            </button>
          </div>
        </div>
      </div>

      {/* Field Parcels Table */}
      <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
        <h2 className="mb-4 font-serif text-lg font-semibold text-[#1D261F]">
          {t.dashboard.tableTitle}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E3DDD1] text-xs font-medium text-[#5C675E] uppercase">
                <th className="py-2.5 pr-4">{t.dashboard.colParcel}</th>
                <th className="px-4 py-2.5">Soil Type</th>
                <th className="px-4 py-2.5">{t.dashboard.colAcreage}</th>
                <th className="px-4 py-2.5">pH</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0]">
              {fields.map((f) => (
                <tr key={f.id}>
                  <td className="py-3 pr-4 font-medium text-[#1D261F]">{f.name}</td>
                  <td className="px-4 py-3 text-xs text-[#5C675E]">{f.soil_type}</td>
                  <td className="px-4 py-3 font-mono text-xs">{f.acreage} ac</td>
                  <td className="px-4 py-3 font-mono text-xs">{f.ph}</td>
                </tr>
              ))}
              {fields.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-xs text-[#5C675E]">
                    No fields added yet. Open Farm Management to add your first field.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
