import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sprout,
  Trash2,
} from 'lucide-react';
import {
  farmApi,
  getStoredToken,
  type CropRecord,
  type FarmRecord,
  type FieldRecord,
} from '../api';
import { useLanguage } from '../i18n/LanguageContext';

export function FarmManagementPage() {
  const { t } = useLanguage();
  const isLoggedIn = Boolean(getStoredToken());

  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [crops, setCrops] = useState<CropRecord[]>([]);
  const [loading, setLoading] = useState(isLoggedIn);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Farm form
  const [editingFarmId, setEditingFarmId] = useState<string | null>(null);
  const [farmName, setFarmName] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [farmAcres, setFarmAcres] = useState('10');

  // Field form
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [fieldName, setFieldName] = useState('');
  const [fieldAcres, setFieldAcres] = useState('4');
  const [soilType, setSoilType] = useState('Alluvial Loam');
  const [fieldPh, setFieldPh] = useState('6.6');

  // Crop form
  const [cropFieldId, setCropFieldId] = useState('');
  const [cropName, setCropName] = useState('');
  const [cropVariety, setCropVariety] = useState('');
  const [plantingDate, setPlantingDate] = useState(new Date().toISOString().slice(0, 10));
  const [expectedHarvest, setExpectedHarvest] = useState('');
  const [actualHarvest, setActualHarvest] = useState('');
  const [cropStatus, setCropStatus] = useState<'planned' | 'growing' | 'harvested'>('growing');
  const [editingCropId, setEditingCropId] = useState<string | null>(null);

  // Search & filter crops
  const [cropSearch, setCropSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'planned' | 'growing' | 'harvested'>('all');

  const notify = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    if (type === 'ok') setTimeout(() => setBanner(null), 3500);
  };

  useEffect(() => {
    if (!isLoggedIn) return;
    setLoading(true);
    Promise.all([farmApi.listFarms(), farmApi.listFields(), farmApi.listCrops()])
      .then(([fa, fi, cr]) => {
        setFarms(fa.items);
        setFields(fi.items);
        setCrops(cr.items);
        if (fa.items.length > 0) setSelectedFarmId(fa.items[0].id);
        if (fi.items.length > 0) setCropFieldId(fi.items[0].id);
      })
      .catch((err) => notify('err', err instanceof Error ? err.message : 'Failed to load farm data.'))
      .finally(() => setLoading(false));
  }, [isLoggedIn]);

  const handleSaveFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingFarmId) {
        const updated = await farmApi.updateFarm(editingFarmId, {
          name: farmName.trim(),
          location: farmLocation.trim(),
          total_acres: Number(farmAcres),
        });
        setFarms((prev) => prev.map((f) => (f.id === editingFarmId ? updated : f)));
        setEditingFarmId(null);
        notify('ok', `Updated farm "${updated.name}".`);
      } else {
        const created = await farmApi.createFarm({
          name: farmName.trim(),
          location: farmLocation.trim(),
          total_acres: Number(farmAcres),
        });
        setFarms((prev) => [created, ...prev]);
        if (!selectedFarmId) setSelectedFarmId(created.id);
        notify('ok', `Added farm "${created.name}".`);
      }
      setFarmName('');
      setFarmLocation('');
      setFarmAcres('10');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not save farm.');
    }
  };

  const handleDeleteFarm = async (id: string) => {
    try {
      await farmApi.deleteFarm(id);
      setFarms((prev) => prev.filter((f) => f.id !== id));
      notify('ok', 'Farm deleted.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete farm.');
    }
  };

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFarmId) {
      notify('err', 'Create or select a farm first.');
      return;
    }
    try {
      const created = await farmApi.createField({
        farm_id: selectedFarmId,
        name: fieldName.trim(),
        acreage: Number(fieldAcres),
        soil_type: soilType.trim(),
        ph: Number(fieldPh),
      });
      setFields((prev) => [created, ...prev]);
      setCropFieldId(created.id);
      setFieldName('');
      notify('ok', `Added field "${created.name}".`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not add field.');
    }
  };

  const handleDeleteField = async (id: string) => {
    try {
      await farmApi.deleteField(id);
      setFields((prev) => prev.filter((f) => f.id !== id));
      notify('ok', 'Field deleted.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete field.');
    }
  };

  const handleSaveCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cropFieldId) {
      notify('err', 'Create or select a field first.');
      return;
    }
    try {
      if (editingCropId) {
        const updated = await farmApi.updateCrop(editingCropId, {
          name: cropName.trim(),
          variety: cropVariety.trim() || 'Standard',
          planting_date: plantingDate,
          expected_harvest_date: expectedHarvest || undefined,
          actual_harvest_date: actualHarvest || undefined,
          status: cropStatus,
        });
        setCrops((prev) => prev.map((c) => (c.id === editingCropId ? updated : c)));
        setEditingCropId(null);
        notify('ok', `Updated crop "${updated.name}".`);
      } else {
        const created = await farmApi.createCrop({
          field_id: cropFieldId,
          name: cropName.trim(),
          variety: cropVariety.trim() || 'Standard',
          planting_date: plantingDate,
          expected_harvest_date: expectedHarvest || undefined,
          actual_harvest_date: actualHarvest || undefined,
          status: cropStatus,
        });
        setCrops((prev) => [created, ...prev]);
        notify('ok', `Added crop "${created.name}" (${created.variety}).`);
      }
      setCropName('');
      setCropVariety('');
      setExpectedHarvest('');
      setActualHarvest('');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not save crop.');
    }
  };

  const handleDeleteCrop = async (id: string) => {
    try {
      await farmApi.deleteCrop(id);
      setCrops((prev) => prev.filter((c) => c.id !== id));
      notify('ok', 'Crop record deleted.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete crop.');
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-[#C98A2C]/30 bg-[#C98A2C]/10 p-6 text-sm text-[#7C4F0D]">
        {t.farmMgmt.signInRequired}
      </div>
    );
  }

  const fieldMap = new Map(fields.map((f) => [f.id, f.name]));
  const farmMap = new Map(farms.map((f) => [f.id, f.name]));

  const filteredCrops = crops.filter((c) => {
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    const q = cropSearch.trim().toLowerCase();
    const fieldLabel = (fieldMap.get(c.field_id) ?? '').toLowerCase();
    const matchesQuery =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.variety.toLowerCase().includes(q) ||
      fieldLabel.includes(q);
    return matchesStatus && matchesQuery;
  });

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

      {loading && (
        <div className="flex items-center gap-2 text-xs text-[#5C675E]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2D6A4F]" />
          {t.farmMgmt.loading}
        </div>
      )}

      {/* Farms & Fields Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Farms CRUD */}
        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
          <h2 className="font-serif text-xl font-semibold text-[#1D261F]">
            {editingFarmId ? t.farmMgmt.editFarm : t.farmMgmt.yourFarms}
          </h2>
          <form onSubmit={handleSaveFarm} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              minLength={2}
              placeholder="Farm name"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              minLength={2}
              placeholder="Location / District"
              value={farmLocation}
              onChange={(e) => setFarmLocation(e.target.value)}
              className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <input
                type="number"
                required
                min="0.1"
                step="0.1"
                placeholder="Acres"
                value={farmAcres}
                onChange={(e) => setFarmAcres(e.target.value)}
                className="w-24 rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#1B4332] px-3 py-2 text-xs font-medium text-white hover:bg-[#2D6A4F]"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingFarmId ? 'Update' : 'Add'}
              </button>
            </div>
          </form>

          <div className="mt-4 space-y-2.5">
            {farms.map((farm) => (
              <div
                key={farm.id}
                className="flex items-center justify-between rounded-xl border border-[#E3DDD1] bg-[#F6F3EC]/65 px-4 py-3"
              >
                <div>
                  <div className="text-sm font-semibold text-[#1D261F]">{farm.name}</div>
                  <div className="text-xs text-[#5C675E]">
                    {farm.location} · <span className="font-mono">{farm.total_acres} ac</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFarmId(farm.id);
                      setFarmName(farm.name);
                      setFarmLocation(farm.location);
                      setFarmAcres(String(farm.total_acres));
                    }}
                    className="rounded-lg border border-[#E3DDD1] bg-white p-1.5 text-[#5C675E] hover:text-[#1B4332]"
                    title="Edit farm"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteFarm(farm.id)}
                    className="rounded-lg border border-[#E3DDD1] bg-white p-1.5 text-[#9E4227] hover:bg-[#C86D51]/10"
                    title="Delete farm"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Fields under Farm */}
        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
          <h2 className="font-serif text-xl font-semibold text-[#1D261F]">Fields Under Farm</h2>
          <form onSubmit={handleAddField} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={selectedFarmId}
              onChange={(e) => setSelectedFarmId(e.target.value)}
              className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs sm:col-span-2"
            >
              {farms.map((f) => (
                <option key={f.id} value={f.id}>
                  Farm: {f.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              minLength={2}
              placeholder="Field name (e.g. North Plot)"
              value={fieldName}
              onChange={(e) => setFieldName(e.target.value)}
              className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Soil type"
              value={soilType}
              onChange={(e) => setSoilType(e.target.value)}
              className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
            />
            <input
              type="number"
              required
              min="0.1"
              step="0.1"
              placeholder="Acres"
              value={fieldAcres}
              onChange={(e) => setFieldAcres(e.target.value)}
              className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
            />
            <div className="flex gap-2">
              <input
                type="number"
                required
                min="3"
                max="10"
                step="0.1"
                placeholder="pH"
                value={fieldPh}
                onChange={(e) => setFieldPh(e.target.value)}
                className="w-20 rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 font-mono text-xs"
              />
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#1B4332] px-3 py-2 text-xs font-medium text-white hover:bg-[#2D6A4F]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Field
              </button>
            </div>
          </form>

          <div className="mt-4 space-y-2.5">
            {fields.map((field) => (
              <div
                key={field.id}
                className="flex items-center justify-between rounded-xl border border-[#E3DDD1] bg-[#F6F3EC]/65 px-4 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-[#2D6A4F]" />
                  <div>
                    <div className="text-sm font-medium text-[#1D261F]">{field.name}</div>
                    <div className="text-xs text-[#5C675E]">
                      {farmMap.get(field.farm_id) ?? 'Farm'} · {field.soil_type} · pH {field.ph} ·{' '}
                      {field.acreage} ac
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteField(field.id)}
                  className="rounded-lg border border-[#E3DDD1] bg-white p-1.5 text-[#9E4227] hover:bg-[#C86D51]/10"
                  title="Delete field"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Crops on Fields */}
      <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-[#1D261F]">
            {editingCropId ? 'Edit Crop Record' : 'Crops & Harvest Schedule'}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-[#7A847B]" />
              <input
                type="text"
                placeholder="Search crop, variety, field..."
                value={cropSearch}
                onChange={(e) => setCropSearch(e.target.value)}
                className="rounded-xl border border-[#E3DDD1] bg-white py-1.5 pr-3 pl-8 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-1.5 text-xs"
            >
              <option value="all">All Status</option>
              <option value="planned">Planned</option>
              <option value="growing">Growing</option>
              <option value="harvested">Harvested</option>
            </select>
          </div>
        </div>

        <form onSubmit={handleSaveCrop} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <select
            value={cropFieldId}
            required
            onChange={(e) => setCropFieldId(e.target.value)}
            className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
          >
            {fields.length === 0 ? (
              <option value="">-- Add a Field above first --</option>
            ) : (
              fields.map((f) => (
                <option key={f.id} value={f.id}>
                  Field: {f.name}
                </option>
              ))
            )}
          </select>
          <input
            type="text"
            required
            minLength={2}
            placeholder="Crop (e.g. Wheat)"
            value={cropName}
            onChange={(e) => setCropName(e.target.value)}
            className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
          />
          <input
            type="text"
            required
            placeholder="Variety (e.g. HD-2967)"
            value={cropVariety}
            onChange={(e) => setCropVariety(e.target.value)}
            className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
          />
          <select
            value={cropStatus}
            onChange={(e) => setCropStatus(e.target.value as typeof cropStatus)}
            className="rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
          >
            <option value="planned">Planned</option>
            <option value="growing">Growing</option>
            <option value="harvested">Harvested</option>
          </select>

          <div>
            <label className="mb-1 block text-[10px] text-[#5C675E]">Planting Date</label>
            <input
              type="date"
              required
              value={plantingDate}
              onChange={(e) => setPlantingDate(e.target.value)}
              className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-[#5C675E]">Expected Harvest</label>
            <input
              type="date"
              value={expectedHarvest}
              onChange={(e) => setExpectedHarvest(e.target.value)}
              className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-[#5C675E]">Actual Harvest</label>
            <input
              type="date"
              value={actualHarvest}
              onChange={(e) => setActualHarvest(e.target.value)}
              className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B4332] py-2 text-xs font-medium text-white hover:bg-[#2D6A4F]"
            >
              <Sprout className="h-3.5 w-3.5" />
              {editingCropId ? 'Update Crop' : 'Add Crop'}
            </button>
          </div>
        </form>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E3DDD1] text-xs font-medium text-[#5C675E] uppercase">
                <th className="py-2.5 pr-4">Crop &amp; Variety</th>
                <th className="px-4 py-2.5">Field</th>
                <th className="px-4 py-2.5">Planted</th>
                <th className="px-4 py-2.5">Expected Harvest</th>
                <th className="px-4 py-2.5">Actual Harvest</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="py-2.5 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0]">
              {filteredCrops.map((c) => (
                <tr key={c.id} className="hover:bg-[#F6F3EC]/60">
                  <td className="py-3 pr-4">
                    <div className="font-medium text-[#1D261F]">{c.name}</div>
                    <div className="text-xs text-[#5C675E]">{c.variety}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5C675E]">
                    {fieldMap.get(c.field_id) ?? 'Field'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{c.planting_date}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#5C675E]">
                    {c.expected_harvest_date ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#1B4332]">
                    {c.actual_harvest_date ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-[#2D6A4F]/10 px-2.5 py-0.5 text-xs font-medium capitalize text-[#1B4332]">
                      {c.status}
                    </span>
                  </td>
                  <td className="py-3 pl-4 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCropId(c.id);
                          setCropFieldId(c.field_id);
                          setCropName(c.name);
                          setCropVariety(c.variety);
                          setPlantingDate(c.planting_date);
                          setExpectedHarvest(c.expected_harvest_date ?? '');
                          setActualHarvest(c.actual_harvest_date ?? '');
                          setCropStatus(c.status);
                        }}
                        className="rounded-lg border border-[#E3DDD1] bg-white p-1.5 text-[#5C675E] hover:text-[#1B4332]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCrop(c.id)}
                        className="rounded-lg border border-[#E3DDD1] bg-white p-1.5 text-[#9E4227] hover:bg-[#C86D51]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredCrops.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-xs text-[#5C675E]">
                    No crop records match your current filter.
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
