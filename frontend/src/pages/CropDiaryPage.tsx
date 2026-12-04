import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  diaryApi,
  farmApi,
  getStoredToken,
  type ActivityRecord,
  type CropRecord,
  type FieldRecord,
} from '../api';
import { useLanguage } from '../i18n/LanguageContext';

const ACTIVITY_TYPES: ActivityRecord['activity_type'][] = [
  'Irrigation',
  'Fertilization',
  'Treatment',
  'Observation',
  'Sowing',
  'Harvest',
];

export function CropDiaryPage() {
  const { t } = useLanguage();
  const isLoggedIn = Boolean(getStoredToken());

  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [crops, setCrops] = useState<CropRecord[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [loading, setLoading] = useState(isLoggedIn);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form state
  const [fieldId, setFieldId] = useState('');
  const [cropId, setCropId] = useState('');
  const [activityType, setActivityType] = useState<ActivityRecord['activity_type']>('Irrigation');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [dose, setDose] = useState('');
  const [notes, setNotes] = useState('');
  const [imageName, setImageName] = useState('');
  const [imageData, setImageData] = useState('');

  // Filters
  const [filterType, setFilterType] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const notify = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    if (type === 'ok') setTimeout(() => setBanner(null), 3500);
  };

  useEffect(() => {
    if (!isLoggedIn) return;
    setLoading(true);
    Promise.all([farmApi.listFields(), farmApi.listCrops(), diaryApi.listActivities()])
      .then(([fi, cr, ac]) => {
        setFields(fi.items);
        setCrops(cr.items);
        setActivities(ac.items);
        if (fi.items.length > 0) setFieldId(fi.items[0].id);
      })
      .catch((err) => notify('err', err instanceof Error ? err.message : 'Failed to load diary.'))
      .finally(() => setLoading(false));
  }, [isLoggedIn]);

  const handleImagePick = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('err', 'Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 1.8 * 1024 * 1024) {
      notify('err', 'Image size must be under 1.8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageName(file.name);
      setImageData(String(reader.result ?? ''));
    };
    reader.readAsDataURL(file);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldId) {
      notify('err', 'Please create a field in Farm Management first.');
      return;
    }
    if (notes.trim().length < 2) {
      notify('err', 'Please enter activity notes.');
      return;
    }
    try {
      const created = await diaryApi.createActivity({
        field_id: fieldId,
        crop_id: cropId || undefined,
        activity_type: activityType,
        date,
        quantity_or_dose: dose.trim() || undefined,
        notes: notes.trim(),
        image_name: imageName || undefined,
        image_data: imageData || undefined,
      });
      setActivities((prev) => [created, ...prev]);
      setDose('');
      setNotes('');
      setImageName('');
      setImageData('');
      notify('ok', `Recorded ${created.activity_type} entry.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save diary entry.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await diaryApi.deleteActivity(id);
      setActivities((prev) => prev.filter((a) => a.id !== id));
      notify('ok', 'Diary entry deleted.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete entry.');
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-[#C98A2C]/30 bg-[#C98A2C]/10 p-6 text-sm text-[#7C4F0D]">
        {t.diary.signInRequired}
      </div>
    );
  }

  const fieldMap = new Map(fields.map((f) => [f.id, f.name]));
  const cropMap = new Map(crops.map((c) => [c.id, `${c.name} (${c.variety})`]));

  const timeline = [...activities]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((item) => {
      const matchesType = filterType === 'All' || item.activity_type === filterType;
      const q = searchQuery.trim().toLowerCase();
      const fieldLabel = (fieldMap.get(item.field_id) ?? '').toLowerCase();
      const cropLabel = (item.crop_id ? cropMap.get(item.crop_id) ?? '' : '').toLowerCase();
      const matchesQuery =
        !q ||
        item.notes.toLowerCase().includes(q) ||
        fieldLabel.includes(q) ||
        cropLabel.includes(q);
      return matchesType && matchesQuery;
    });

  return (
    <div className="space-y-4">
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Add Entry Form */}
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-4"
        >
          <h2 className="font-serif text-xl font-semibold text-[#1D261F]">{t.diary.recordTitle}</h2>
          <p className="mt-1 text-xs text-[#5C675E]">{t.diary.recordSub}</p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#465148]">Field</label>
              <select
                value={fieldId}
                required
                onChange={(e) => setFieldId(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
              >
                {fields.length === 0 ? (
                  <option value="">-- Add a Field in Farm Management first --</option>
                ) : (
                  fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#465148]">
                Crop (Optional)
              </label>
              <select
                value={cropId}
                onChange={(e) => setCropId(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
              >
                <option value="">All / General Field</option>
                {crops
                  .filter((c) => !fieldId || c.field_id === fieldId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.variety})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#465148]">Activity</label>
                <select
                  value={activityType}
                  onChange={(e) =>
                    setActivityType(e.target.value as ActivityRecord['activity_type'])
                  }
                  className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
                >
                  {ACTIVITY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#465148]">Date</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <input
              type="text"
              placeholder="Quantity / Dose (e.g. 45 mins drip, 25 kg Urea)"
              value={dose}
              onChange={(e) => setDose(e.target.value)}
              className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
            />

            <textarea
              rows={3}
              required
              minLength={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observations, weather notes, or treatment details..."
              className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs"
            />

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#D5CEC0] bg-[#F6F3EC]/70 px-3 py-2 text-xs text-[#465148] hover:border-[#2D6A4F]">
              <span className="flex items-center gap-2 truncate">
                <ImagePlus className="h-4 w-4 shrink-0 text-[#2D6A4F]" />
                {imageName ? imageName : 'Attach field photo (optional)'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImagePick(e.target.files?.[0])}
              />
            </label>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B4332] py-2.5 text-xs font-medium text-white hover:bg-[#2D6A4F]"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Diary Entry
            </button>
          </div>
        </form>

        {/* Chronological Timeline */}
        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold text-[#1D261F]">
              Chronological Crop Activity Timeline
            </h2>
            <div className="relative">
              <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-[#7A847B]" />
              <input
                type="text"
                placeholder="Search notes, field, crop..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="rounded-xl border border-[#E3DDD1] bg-white py-1.5 pr-3 pl-8 text-xs"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {['All', ...ACTIVITY_TYPES].map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => setFilterType(act)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  filterType === act
                    ? 'bg-[#1B4332] text-white'
                    : 'border border-[#E3DDD1] bg-white text-[#5C675E]'
                }`}
              >
                {act}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="mt-6 flex items-center gap-2 text-xs text-[#5C675E]">
              <Loader2 className="h-4 w-4 animate-spin text-[#2D6A4F]" />
              Loading timeline...
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {timeline.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-[#E3DDD1] bg-[#F6F3EC]/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <BookOpen className="h-4 w-4 text-[#2D6A4F]" />
                      <span className="text-sm font-semibold text-[#1D261F]">
                        {fieldMap.get(entry.field_id) ?? 'Field'}
                      </span>
                      {entry.crop_id && cropMap.get(entry.crop_id) && (
                        <span className="text-xs text-[#5C675E]">
                          · {cropMap.get(entry.crop_id)}
                        </span>
                      )}
                      <span className="rounded-full bg-[#2D6A4F]/10 px-2 py-0.5 text-[11px] font-medium text-[#1B4332]">
                        {entry.activity_type}
                      </span>
                      {entry.quantity_or_dose && (
                        <span className="font-mono text-[11px] text-[#8C5B12]">
                          ({entry.quantity_or_dose})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#5C675E]">{entry.date}</span>
                      <button
                        type="button"
                        onClick={() => void handleDelete(entry.id)}
                        className="rounded-lg p-1 text-[#9E4227] hover:bg-[#C86D51]/10"
                        title="Delete entry"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[#465148]">{entry.notes}</p>

                  {entry.image_data && (
                    <img
                      src={entry.image_data}
                      alt={entry.image_name ?? 'Diary attachment'}
                      className="mt-3 max-h-48 rounded-xl border border-[#E3DDD1] object-cover"
                    />
                  )}
                </div>
              ))}
              {timeline.length === 0 && (
                <p className="py-6 text-center text-xs text-[#5C675E]">
                  No diary entries match your current filter.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
