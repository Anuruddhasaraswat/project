import { useCallback, useEffect, useState } from 'react';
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
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Filter,
  Loader2,
  Percent,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { financeApi, getStoredToken, type ExpenseRecord, type FinanceSummary } from '../api';
import { useLanguage } from '../i18n/LanguageContext';

const EXPENSE_CATEGORIES: ExpenseRecord['category'][] = [
  'seeds',
  'labour',
  'fertilizer',
  'irrigation',
  'other',
];

const PIE_COLORS = ['#1B4332', '#2D6A4F', '#C98A2C', '#C86D51', '#7A847B'];

export function FinancialManagementPage() {
  const { t } = useLanguage();
  const isLoggedIn = Boolean(getStoredToken());

  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [loading, setLoading] = useState(isLoggedIn);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [filterCrop, setFilterCrop] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Expense form
  const [expCrop, setExpCrop] = useState('Wheat');
  const [expCategory, setExpCategory] = useState<ExpenseRecord['category']>('seeds');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expDesc, setExpDesc] = useState('');

  // Sale form
  const [saleCrop, setSaleCrop] = useState('Wheat');
  const [harvestedQty, setHarvestedQty] = useState('');
  const [soldQty, setSoldQty] = useState('');
  const [pricePerKg, setPricePerKg] = useState('');
  const [saleDate, setSaleDate] = useState(new Date().toISOString().slice(0, 10));
  const [saleMsg, setSaleMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const notify = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    if (type === 'ok') setTimeout(() => setBanner(null), 3500);
  };

  const loadSummary = useCallback(async () => {
    if (!isLoggedIn) return;
    setLoading(true);
    try {
      const data = await financeApi.getSummary({
        crop: filterCrop,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      });
      setSummary(data);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to load financial summary.');
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn, filterCrop, startDate, endDate]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await financeApi.createExpense({
        crop_name: expCrop.trim() || 'General Farm',
        category: expCategory,
        amount: Number(expAmount),
        date: expDate,
        description: expDesc.trim(),
      });
      setExpAmount('');
      setExpDesc('');
      notify('ok', 'Expense recorded in MongoDB.');
      await loadSummary();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not save expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaleMsg(null);
    const sQty = Number(soldQty);
    const hQty = harvestedQty ? Number(harvestedQty) : sQty;
    const price = Number(pricePerKg);
    if (sQty <= 0 || price <= 0) {
      setSaleMsg({ type: 'err', text: 'Please enter valid positive quantity and price.' });
      return;
    }
    if (sQty > hQty) {
      setSaleMsg({ type: 'err', text: t.finance.errSoldExceeds });
      return;
    }
    setSaving(true);
    try {
      await financeApi.createSale({
        crop_name: saleCrop.trim(),
        harvested_qty_kg: hQty,
        sold_qty_kg: sQty,
        price_per_kg: price,
        date: saleDate,
      });
      setHarvestedQty('');
      setSoldQty('');
      setPricePerKg('');
      setSaleMsg({ type: 'ok', text: 'Harvest & sale recorded in MongoDB.' });
      notify('ok', 'Harvest & sale recorded in MongoDB.');
      await loadSummary();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save sale.';
      setSaleMsg({ type: 'err', text: msg });
      notify('err', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      await financeApi.deleteExpense(id);
      notify('ok', 'Expense deleted.');
      await loadSummary();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete expense.');
    }
  };

  const handleDeleteSale = async (id: string) => {
    try {
      await financeApi.deleteSale(id);
      notify('ok', 'Sale deleted.');
      await loadSummary();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete sale.');
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-[#C98A2C]/30 bg-[#C98A2C]/10 p-6 text-sm text-[#7C4F0D]">
        {t.finance.signInRequired}
      </div>
    );
  }

  const previewRevenue =
    (Number(soldQty) > 0 && Number(pricePerKg) > 0
      ? Number(soldQty) * Number(pricePerKg)
      : 0
    ).toLocaleString();

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === 'ok'
              ? 'border-[#2D6A4F]/30 bg-[#2D6A4F]/10 text-[#1B4332]'
              : 'border-[#C86D51]/30 bg-[#C86D51]/10 text-[#9E4227]'
          }`}
        >
          {banner.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#1D261F]">
          <Filter className="h-4 w-4 text-[#2D6A4F]" />
          {t.finance.filterTitle}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterCrop}
            onChange={(e) => setFilterCrop(e.target.value)}
            className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-1.5 text-xs"
          >
            <option value="All">{t.finance.allCrops}</option>
            {(summary?.available_crops ?? []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-1.5 text-xs"
            aria-label="Start date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-1.5 text-xs"
            aria-label="End date"
          />
          {(filterCrop !== 'All' || startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setFilterCrop('All');
                setStartDate('');
                setEndDate('');
              }}
              className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-1.5 text-xs text-[#9E4227]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {loading && !summary ? (
        <div className="flex items-center gap-2 text-xs text-[#5C675E]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2D6A4F]" />
          Loading financial metrics...
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-[#5C675E]">
                <span>Total Revenue</span>
                <ArrowDownLeft className="h-4 w-4 text-[#2D6A4F]" />
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-[#1B4332]">
                ₹{(summary?.total_revenue ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-[#5C675E]">
                <span>Total Expenses</span>
                <ArrowUpRight className="h-4 w-4 text-[#C86D51]" />
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-[#9E4227]">
                ₹{(summary?.total_expenses ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-[#5C675E]">
                <span>Net Profit / Loss</span>
                <Wallet className="h-4 w-4 text-[#1B4332]" />
              </div>
              <div
                className={`mt-2 font-mono text-2xl font-semibold ${
                  (summary?.net_profit ?? 0) >= 0 ? 'text-[#1B4332]' : 'text-[#9E4227]'
                }`}
              >
                ₹{(summary?.net_profit ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-[#5C675E]">
                <span>Return on Investment (ROI)</span>
                <Percent className="h-4 w-4 text-[#C98A2C]" />
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-[#1D261F]">
                {summary?.roi_pct !== null && summary?.roi_pct !== undefined
                  ? `${summary.roi_pct}%`
                  : '—'}
              </div>
            </div>
          </div>

          {/* Forms Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Add Expense */}
            <form
              onSubmit={handleAddExpense}
              className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#1D261F]">Add Expense</h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="Crop (e.g. Wheat)"
                  value={expCrop}
                  onChange={(e) => setExpCrop(e.target.value)}
                  className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
                />
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value as ExpenseRecord['category'])}
                  className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs capitalize"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  placeholder="Amount (₹)"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
                />
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="Description (e.g. Certified wheat seed 50kg)"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs sm:col-span-2"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B4332] py-2.5 text-xs font-medium text-white hover:bg-[#2D6A4F] disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                Record Expense
              </button>
            </form>

            {/* Record Harvest & Sale */}
            <form
              onSubmit={handleAddSale}
              className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#1D261F]">
                  Record Harvest &amp; Sale
                </h2>
                <span className="font-mono text-xs text-[#2D6A4F]">
                  Est. Rev: ₹{previewRevenue}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="Crop (e.g. Wheat)"
                  value={saleCrop}
                  onChange={(e) => setSaleCrop(e.target.value)}
                  className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="date"
                  required
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  placeholder="Harvested Qty (kg, optional)"
                  value={harvestedQty}
                  onChange={(e) => setHarvestedQty(e.target.value)}
                  className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
                />
                <input
                  type="number"
                  required
                  min="0.1"
                  step="0.1"
                  placeholder="Sold Qty (kg)"
                  value={soldQty}
                  onChange={(e) => setSoldQty(e.target.value)}
                  className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
                />
                <input
                  type="number"
                  required
                  min="0.1"
                  step="0.01"
                  placeholder="Selling Price (₹ / kg)"
                  value={pricePerKg}
                  onChange={(e) => setPricePerKg(e.target.value)}
                  className="col-span-2 rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
                />
              </div>
              {saleMsg && (
                <div
                  className={`mt-3 rounded-xl border px-3 py-2 text-xs ${
                    saleMsg.type === 'ok'
                      ? 'border-[#2D6A4F]/30 bg-[#2D6A4F]/10 text-[#1B4332]'
                      : 'border-[#C86D51]/30 bg-[#C86D51]/10 text-[#9E4227]'
                  }`}
                >
                  {saleMsg.text}
                </div>
              )}
              <button
                type="submit"
                disabled={saving}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2D6A4F] py-2.5 text-xs font-medium text-white hover:bg-[#1B4332] disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                Record Sale
              </button>
            </form>
          </div>

          {/* Recharts Row */}
          {summary && (summary.crop_wise.length > 0 || summary.by_category.length > 0) && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-7">
                <h2 className="font-serif text-lg font-semibold text-[#1D261F]">
                  Crop-Wise Revenue vs. Expenses (₹)
                </h2>
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={summary.crop_wise}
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
                </div>
              </div>

              <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-5">
                <h2 className="font-serif text-lg font-semibold text-[#1D261F]">
                  Expenses by Category
                </h2>
                <div className="mt-4 h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={summary.by_category}
                        dataKey="amount"
                        nameKey="category"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {summary.by_category.map((entry, idx) => (
                          <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {summary.by_category.map((c, idx) => (
                    <div key={c.category} className="flex items-center gap-2 text-xs capitalize">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span>{c.category}</span>
                      <span className="ml-auto font-mono">₹{c.amount.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Crop-wise P&L + ROI Table */}
          <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
            <h2 className="font-serif text-lg font-semibold text-[#1D261F]">
              Crop-Wise Profit, Loss &amp; ROI
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E3DDD1] text-xs font-medium text-[#5C675E] uppercase">
                    <th className="py-2.5 pr-4">Crop</th>
                    <th className="px-4 py-2.5">Harvested / Sold</th>
                    <th className="px-4 py-2.5">Expenses</th>
                    <th className="px-4 py-2.5">Revenue</th>
                    <th className="px-4 py-2.5">Profit / Loss</th>
                    <th className="py-2.5 pl-4 text-right">ROI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {(summary?.crop_wise ?? []).map((row) => (
                    <tr key={row.crop}>
                      <td className="py-3 pr-4 font-medium text-[#1D261F]">{row.crop}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#5C675E]">
                        {row.harvested_qty_kg} / {row.sold_qty_kg} kg
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#9E4227]">
                        ₹{row.expenses.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#1B4332]">
                        ₹{row.revenue.toLocaleString()}
                      </td>
                      <td
                        className={`px-4 py-3 font-mono text-xs font-semibold ${
                          row.profit_loss >= 0 ? 'text-[#1B4332]' : 'text-[#9E4227]'
                        }`}
                      >
                        ₹{row.profit_loss.toLocaleString()}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono text-xs">
                        {row.roi_pct !== null ? `${row.roi_pct}%` : '—'}
                      </td>
                    </tr>
                  ))}
                  {(summary?.crop_wise ?? []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-xs text-[#5C675E]">
                        No financial records yet. Add an expense or sale above to begin.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Expenses & Sales Ledgers */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
              <h3 className="font-serif text-base font-semibold text-[#1D261F]">Expenses</h3>
              <div className="mt-3 divide-y divide-[#EFEAE0]">
                {(summary?.expenses ?? []).map((e) => (
                  <div key={e.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <div className="font-medium text-[#1D261F]">{e.description}</div>
                      <div className="text-[#5C675E] capitalize">
                        {e.crop_name} · {e.category} · {e.date}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#9E4227]">
                        -₹{e.amount.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteExpense(e.id)}
                        className="rounded p-1 text-[#9E4227] hover:bg-[#C86D51]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
              <h3 className="font-serif text-base font-semibold text-[#1D261F]">Harvest &amp; Sales</h3>
              <div className="mt-3 divide-y divide-[#EFEAE0]">
                {(summary?.sales ?? []).map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <div className="font-medium text-[#1D261F]">{s.crop_name}</div>
                      <div className="text-[#5C675E]">
                        {s.sold_qty_kg}/{s.harvested_qty_kg} kg @ ₹{s.price_per_kg}/kg · {s.date}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#1B4332]">
                        +₹{s.total_revenue.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSale(s.id)}
                        className="rounded p-1 text-[#9E4227] hover:bg-[#C86D51]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
