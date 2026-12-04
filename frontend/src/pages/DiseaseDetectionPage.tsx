import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Info,
  Loader2,
  ScanSearch,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { diseaseApi, farmApi, getStoredToken, type DiseaseScanRecord, type FieldRecord } from '../api';
import { useLanguage } from '../i18n/LanguageContext';

const CROPS = [
  'Tomato',
  'Potato',
  'Corn (Maize)',
  'Apple',
  'Cherry',
  'Grape',
  'Orange',
  'Peach',
  'Pepper Bell',
  'Strawberry',
  'Squash',
  'Soybean',
];

export function DiseaseDetectionPage() {
  const { language, t } = useLanguage();
  const [crop, setCrop] = useState(CROPS[0]);
  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [parcel, setParcel] = useState('Primary Field');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [modelTrained, setModelTrained] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<DiseaseScanRecord | null>(null);
  const [history, setHistory] = useState<DiseaseScanRecord[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isLoggedIn = Boolean(getStoredToken());

  useEffect(() => {
    diseaseApi
      .getModelStatus()
      .then((res) => setModelTrained(res.model_trained))
      .catch(() => setModelTrained(null));

    if (isLoggedIn) {
      diseaseApi
        .listScans()
        .then((res) => setHistory(res.items))
        .catch(() => {
          /* ignore if unauthenticated */
        });
      farmApi
        .listFields()
        .then((res) => {
          setFields(res.items);
          if (res.items.length > 0) {
            setParcel(res.items[0].name);
          }
        })
        .catch(() => {
          /* ignore */
        });
    }
  }, [isLoggedIn]);

  const handleSelectFile = (selected: File) => {
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setError(null);
  };

  const handleClear = () => {
    setFile(null);
    setPreviewUrl(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      if (isLoggedIn) {
        const record = await diseaseApi.predictLeaf(file, crop, parcel);
        setLatestResult(record);
        setHistory((prev) => [record, ...prev]);
      } else {
        const record = await diseaseApi.predictPublic(file);
        setLatestResult({
          ...record,
          crop_name: record.crop ?? crop,
          field_name: parcel,
          image_filename: file.name,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prediction failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Image Uploader */}
        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-[#1D261F]">
            {t.disease.uploadTitle}
          </h2>
          <p className="mt-1 text-xs text-[#5C675E]">{t.disease.uploadDesc}</p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C675E]">
                {t.disease.cropType}
              </label>
              <select
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs font-medium text-[#1D261F]"
              >
                {CROPS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C675E]">Field Parcel</label>
              <select
                value={parcel}
                onChange={(e) => setParcel(e.target.value)}
                className="w-full rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs font-medium text-[#1D261F]"
              >
                {fields.length > 0 ? (
                  fields.map((f) => (
                    <option key={f.id} value={f.name}>
                      {f.name}
                    </option>
                  ))
                ) : (
                  <option value="Primary Field">Primary Field</option>
                )}
              </select>
            </div>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleSelectFile(f);
            }}
            onClick={() => inputRef.current?.click()}
            className="mt-4 flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D5CEC0] bg-[#F6F3EC]/70 p-6 text-center transition hover:border-[#2D6A4F]"
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleSelectFile(f);
              }}
            />
            {previewUrl ? (
              <div className="space-y-2">
                <img
                  src={previewUrl}
                  alt="Leaf preview"
                  className="mx-auto h-40 w-40 rounded-xl border border-[#E3DDD1] object-cover"
                />
                <div className="text-xs font-medium text-[#1B4332]">{file?.name}</div>
              </div>
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2D6A4F]/10 text-[#1B4332]">
                  <ImagePlus className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-medium text-[#1D261F]">{t.disease.dropText}</p>
                <p className="mt-1 text-xs text-[#5C675E]">{t.disease.fileHint}</p>
              </>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            {file ? (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DDD1] bg-white px-3 py-2 text-xs font-medium text-[#9E4227] hover:bg-[#C86D51]/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.disease.clear}
              </button>
            ) : (
              <span className="text-[11px] text-[#5C675E]">
                {isLoggedIn ? t.disease.saveHint : t.disease.signInHint}
              </span>
            )}

            <button
              type="button"
              disabled={!file || loading}
              onClick={() => void handleAnalyze()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2D6A4F] disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanSearch className="h-3.5 w-3.5" />}
              {loading ? t.disease.analyzing : t.disease.analyze}
            </button>
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#C86D51]/30 bg-[#C86D51]/10 p-3 text-xs text-[#9E4227]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Right: Prediction Result & Guidance */}
        <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-[#1D261F]">
            {t.disease.resultTitle}
          </h2>

          {loading ? (
            <div className="mt-6 flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border border-[#E3DDD1] bg-[#F6F3EC]/60 p-6 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#2D6A4F]" />
              <div className="text-sm font-medium text-[#1D261F]">{t.disease.analyzing}</div>
            </div>
          ) : latestResult ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#E3DDD1] bg-[#F6F3EC] p-5">
                <div className="flex items-start gap-3">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Uploaded leaf"
                      className="h-16 w-16 shrink-0 rounded-xl border border-[#E3DDD1] object-cover"
                    />
                  )}
                  <div>
                    <div className="text-xs text-[#5C675E]">
                      {latestResult.crop ?? latestResult.crop_name ?? crop} ·{' '}
                      {latestResult.field_name ?? 'Primary Field'}
                    </div>
                    <h3 className="mt-1 font-serif text-2xl font-semibold text-[#1D261F]">
                      {latestResult.disease ?? latestResult.predicted_class}
                    </h3>
                    <div className="mt-0.5 text-[11px] text-[#5C675E]">
                      {latestResult.predicted_class}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-[#E3DDD1] bg-white px-4 py-2 text-right">
                  <div className="text-[11px] text-[#5C675E]">{t.disease.confidence}</div>
                  <div
                    className={`font-mono text-lg font-semibold ${
                      latestResult.low_confidence ? 'text-[#9E4227]' : 'text-[#1B4332]'
                    }`}
                  >
                    {latestResult.confidence}%
                  </div>
                </div>
              </div>

              {latestResult.top_predictions && latestResult.top_predictions.length > 0 && (
                <div className="rounded-xl border border-[#E3DDD1] bg-[#F6F3EC]/50 p-4">
                  <div className="mb-2 text-[11px] font-semibold tracking-wider text-[#5C675E] uppercase">
                    {language === 'hi' ? 'शीर्ष 3 संभावित परिणाम' : 'Top 3 Predictions'}
                  </div>
                  <div className="space-y-2">
                    {latestResult.top_predictions.map((pred) => (
                      <div key={pred.raw_class} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#1D261F]">{pred.predicted_class}</span>
                          <span className="font-mono text-[#2D6A4F]">{pred.confidence}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E3DDD1]">
                          <div
                            className="h-full rounded-full bg-[#2D6A4F]"
                            style={{ width: `${Math.min(100, Math.max(2, pred.confidence))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {latestResult.low_confidence && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#C98A2C]/35 bg-[#C98A2C]/12 p-3.5 text-xs text-[#8C5B12]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong>{t.disease.lowConfTitle}</strong> {t.disease.lowConfDesc}
                  </span>
                </div>
              )}

              <p className="text-sm leading-relaxed text-[#465148]">
                {language === 'hi' && latestResult.description_hi
                  ? latestResult.description_hi
                  : latestResult.description}
              </p>

              <div className="rounded-xl border border-[#2D6A4F]/20 bg-[#2D6A4F]/8 p-4">
                <div className="text-xs font-semibold tracking-wider text-[#1B4332] uppercase">
                  {t.disease.guidanceTitle}
                </div>
                <ul className="mt-2.5 space-y-2">
                  {(language === 'hi' && latestResult.prevention_guidance_hi
                    ? latestResult.prevention_guidance_hi
                    : latestResult.prevention_guidance
                  ).map((tip) => (
                    <li key={tip} className="flex items-start gap-2 text-xs text-[#2B372E]">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2D6A4F]" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {(latestResult.disclaimer || latestResult.disclaimer_hi) && (
                <p className="text-[11px] text-[#5C675E]">
                  {language === 'hi' && latestResult.disclaimer_hi
                    ? latestResult.disclaimer_hi
                    : latestResult.disclaimer}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-[#E3DDD1] bg-[#F6F3EC]/70 p-5">
                <div className="flex items-start gap-3">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#2D6A4F]" />
                  <div className="text-xs leading-relaxed text-[#5C675E]">
                    {modelTrained === false ? t.disease.untrainedNote : t.disease.readyNote}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Farmer Scan History */}
      <div className="rounded-2xl border border-[#E3DDD1] bg-[#FCFBF8] p-6 shadow-xs">
        <h3 className="font-serif text-lg font-semibold text-[#1D261F]">
          {t.disease.historyTitle}
        </h3>
        {!isLoggedIn ? (
          <p className="mt-2 text-xs text-[#5C675E]">{t.disease.signInHistory}</p>
        ) : history.length === 0 ? (
          <p className="mt-2 text-xs text-[#5C675E]">{t.disease.noHistory}</p>
        ) : (
          <div className="mt-4 divide-y divide-[#EFEAE0]">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLatestResult(item)}
                className="flex w-full items-center justify-between py-3 text-left hover:bg-[#F6F3EC]/60"
              >
                <div>
                  <div className="text-sm font-medium text-[#1D261F]">{item.predicted_class}</div>
                  <div className="text-xs text-[#5C675E]">
                    {item.crop_name} · {item.image_filename}
                  </div>
                </div>
                <div className="text-right font-mono text-xs">
                  <div className={item.low_confidence ? 'text-[#9E4227]' : 'text-[#1B4332]'}>
                    {item.confidence}%
                  </div>
                  <div className="text-[11px] text-[#7A847B]">
                    {item.created_at ? item.created_at.slice(0, 10) : ''}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
