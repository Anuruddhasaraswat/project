import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { farmApi, financeApi, getStoredToken, type FieldRecord, type FinanceSummary } from '../api';
import { useLanguage } from '../i18n/LanguageContext';

const COLORS = ['#1B4332', '#2D6A4F', '#C98A2C', '#C86D51', '#5C675E'];

export function AnalyticsPage() {
  const { t } = useLanguage();
  const isLoggedIn = Boolean(getStoredToken());

  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [finance, setFinance] = useState<FinanceSummary | null>(null);

  useEffect(() => {
    if (!isLoggedIn) return;
    Promise.all([farmApi.listFields(), financeApi.getSummary()])
      .then(([fi, fin]) => {
        setFields(fi.items);
        setFinance(fin);
      })
      .catch(() => {
        /* ignore */
      });
  }, [isLoggedIn]);

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-[#C98A2C]/30 bg-[#C98A2C]/10 p-6 text-sm text-[#7C4F0D]">
        {t.farmMgmt.signInRequired}
      </div>
    );
  }

  const fieldPieData = fields.map((f, idx) => ({
    name: f.name,
    acres: f.acreage,
    color: COLORS[idx % COLORS.length],
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-7">
          <h2 className="font-serif text-lg font-semibold text-[#1D261F]">
            Crop-Wise Revenue &amp; Profit (₹)
          </h2>
          <p className="mt-0.5 text-xs text-[#5C675E]">
            Aggregated from your MongoDB sales &amp; expenses
          </p>

          <div className="mt-4 h-72 w-full">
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
                  <Bar dataKey="revenue" name="Revenue (₹)" fill="#1B4332" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="profit_loss" name="Profit (₹)" fill="#C98A2C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#5C675E]">
                {t.finance.noRecords}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-5">
          <h2 className="font-serif text-lg font-semibold text-[#1D261F]">
            {t.analytics.allocTitle}
          </h2>
          <p className="mt-0.5 text-xs text-[#5C675E]">{fields.length} fields registered</p>

          <div className="mt-4 h-56 w-full">
            {fieldPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={fieldPieData}
                    dataKey="acres"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {fieldPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#5C675E]">
                No fields added yet.
              </div>
            )}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            {fieldPieData.map((c) => (
              <div key={c.name} className="flex items-center gap-2 text-xs">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: c.color }}
                />
                <span className="truncate text-[#465148]">{c.name}</span>
                <span className="ml-auto font-mono text-[#1D261F]">{c.acres}a</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
