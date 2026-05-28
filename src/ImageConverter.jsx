import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Image as ImageIcon, Download, Upload, Trash2, Settings,
  RefreshCcw, Lock, Unlock, RotateCw, RotateCcw,
  SplitSquareHorizontal, CheckCircle, AlertTriangle, Info,
  TrendingDown, TrendingUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Sabitler ────────────────────────────────────────────────────────────────
const FORMAT_OPTIONS = [
  { value: 'webp', label: 'WebP', badge: 'Önerilen', badgeColor: 'emerald', desc: 'Küçük boyut, yüksek kalite' },
  { value: 'png',  label: 'PNG',  badge: 'Kayıpsız', badgeColor: 'blue',    desc: 'Şeffaflık destekler' },
  { value: 'jpeg', label: 'JPEG', badge: null,        badgeColor: null,      desc: 'Fotoğraflar için ideal' },
  { value: 'avif', label: 'AVIF', badge: 'Modern',   badgeColor: 'purple',  desc: 'En iyi sıkıştırma' },
];

const FILTER_OPTIONS = [
  { value: 'none',      label: 'Normal' },
  { value: 'grayscale', label: 'Siyah Beyaz' },
  { value: 'sepia',     label: 'Sepya' },
  { value: 'invert',    label: 'Negatif' },
  { value: 'vivid',     label: 'Canlı' },
  { value: 'cool',      label: 'Soğuk Ton' },
  { value: 'warm',      label: 'Sıcak Ton' },
];

const DEFAULT_PARAMS = {
  format: 'webp',
  quality: 80,
  width: '',
  height: '',
  filter: 'none',
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  rotation: 0,
  aspectLock: true,
};

// ─── Yardımcılar ─────────────────────────────────────────────────────────────
function base64ToBytes(dataUrl) {
  try {
    const base64 = dataUrl.split(',')[1];
    return Math.round((base64.length * 3) / 4);
  } catch {
    return 0;
  }
}

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildFilterString(params) {
  const parts = [];
  if (params.brightness !== 100) parts.push(`brightness(${params.brightness}%)`);
  if (params.contrast   !== 100) parts.push(`contrast(${params.contrast}%)`);
  if (params.saturation !== 100) parts.push(`saturate(${params.saturation}%)`);
  if (params.blur > 0)           parts.push(`blur(${params.blur}px)`);
  if (params.filter === 'grayscale') parts.push('grayscale(100%)');
  if (params.filter === 'sepia')     parts.push('sepia(100%)');
  if (params.filter === 'invert')    parts.push('invert(100%)');
  if (params.filter === 'vivid')     parts.push('saturate(180%) contrast(110%)');
  if (params.filter === 'cool')      parts.push('hue-rotate(30deg) saturate(90%)');
  if (params.filter === 'warm')      parts.push('hue-rotate(-20deg) saturate(120%) brightness(105%)');
  return parts.length ? parts.join(' ') : 'none';
}

// ─── SliderRow ────────────────────────────────────────────────────────────────
const SliderRow = ({ label, paramKey, min, max, unit = '%', step = 1, params, onChange }) => (
  <div>
    <label className="flex justify-between text-sm font-bold mb-1">
      <span>{label}</span>
      <span className="text-indigo-400 tabular-nums">{params[paramKey]}{unit}</span>
    </label>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={params[paramKey]}
      onChange={(e) => onChange(paramKey, Number(e.target.value))}
      className="w-full accent-indigo-500 cursor-pointer"
    />
  </div>
);

// ─── Ana Bileşen ──────────────────────────────────────────────────────────────
export default function ImageConverter() {
  const [image, setImage]                     = useState(null);
  const [isProcessing, setIsProcessing]       = useState(false);
  const [processedUrl, setProcessedUrl]       = useState(null);
  const [processedSize, setProcessedSize]     = useState(null);
  const [activeTab, setActiveTab]             = useState('convert');
  const [isDragging, setIsDragging]           = useState(false);
  const [avifWarning, setAvifWarning]         = useState(false);
  const [compareMode, setCompareMode]         = useState(false);
  const [comparePos, setComparePos]           = useState(50);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const [params, setParams]                   = useState(DEFAULT_PARAMS);
  const [successMsg, setSuccessMsg]           = useState('');

  const fileInputRef        = useRef(null);
  const compareRef          = useRef(null);
  const originalDims        = useRef({ w: 0, h: 0 });
  const originalBytes       = useRef(0);
  const isDraggingSliderRef = useRef(false);

  // ── AVIF desteği ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (params.format === 'avif') {
      const canvas = document.createElement('canvas');
      canvas.width = 1; canvas.height = 1;
      const supported = canvas.toDataURL('image/avif').startsWith('data:image/avif');
      setAvifWarning(!supported);
    } else {
      setAvifWarning(false);
    }
  }, [params.format]);

  // ── Görsel yükleme ──────────────────────────────────────────────────────────
  const loadImage = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        originalDims.current = { w: img.naturalWidth, h: img.naturalHeight };
        setParams(p => ({ ...p, width: img.naturalWidth, height: img.naturalHeight, rotation: 0 }));
      };
      img.src = e.target.result;
      originalBytes.current = file.size;
      setImage({ file, url: e.target.result, name: file.name, size: file.size, type: file.type });
      setProcessedUrl(null);
      setProcessedSize(null);
      setCompareMode(false);
      setSuccessMsg('');
    };
    reader.readAsDataURL(file);
  }, []);

  const handleImageUpload = useCallback((e) => loadImage(e.target.files[0]), [loadImage]);

  // BUG 3 FIX: loadImage dependency eklendi
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    loadImage(e.dataTransfer.files[0]);
  }, [loadImage]);

  const handleDragOver  = useCallback((e) => { e.preventDefault(); setIsDragging(true); }, []);
  const handleDragLeave = useCallback(() => setIsDragging(false), []);

  // ── Boyut değişimi ──────────────────────────────────────────────────────────
  const handleDimChange = useCallback((axis, value) => {
    const num = parseInt(value) || '';
    setParams(p => {
      if (!p.aspectLock || !originalDims.current.w) return { ...p, [axis]: num };
      const ratio = originalDims.current.w / originalDims.current.h;
      if (axis === 'width')  return { ...p, width: num,  height: num ? Math.round(num / ratio) : '' };
      return { ...p, height: num, width: num ? Math.round(num * ratio) : '' };
    });
  }, []);

  const updateParam = useCallback((key, value) => {
    setParams(p => ({ ...p, [key]: value }));
  }, []);

  const rotate = useCallback((deg) => {
    setParams(p => ({ ...p, rotation: ((p.rotation + deg) % 360 + 360) % 360 }));
    setProcessedUrl(null);
    setProcessedSize(null);
  }, []);

  // ── Görsel işleme — BUG 2 FIX ───────────────────────────────────────────────
  const processImage = useCallback(() => {
    if (!image) return;
    setIsProcessing(true);
    setSuccessMsg('');

    const img = new window.Image();
    img.onload = () => {
      const rot     = params.rotation;
      const swapped = rot === 90 || rot === 270;
      const srcW    = img.naturalWidth;
      const srcH    = img.naturalHeight;

      const targetW = params.width  ? parseInt(params.width)  : srcW;
      const targetH = params.height ? parseInt(params.height) : srcH;

      // BUG 2 FIX: 90/270° döndürmede canvas boyutları swap edilir
      const canvasW = swapped ? targetH : targetW;
      const canvasH = swapped ? targetW : targetH;

      const canvas = document.createElement('canvas');
      canvas.width  = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');

      ctx.filter = buildFilterString(params);

      ctx.save();
      ctx.translate(canvasW / 2, canvasH / 2);
      ctx.rotate((rot * Math.PI) / 180);
      // Döndürülmüş koordinat sisteminde orijinal hedef boyutlarıyla çiz
      ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
      ctx.restore();

      const mimeMap = { webp: 'image/webp', png: 'image/png', jpeg: 'image/jpeg', avif: 'image/avif' };
      const mime    = mimeMap[params.format] || 'image/webp';
      // BUG 4 NOTE: PNG lossless — quality parametresi PNG için etkisizdir (jpeg/webp/avif için geçerli)
      const quality = params.quality / 100;

      try {
        const dataUrl = canvas.toDataURL(mime, quality);
        if (params.format === 'avif' && !dataUrl.startsWith('data:image/avif')) {
          setAvifWarning(true);
          const fallback = canvas.toDataURL('image/webp', quality);
          setProcessedUrl(fallback);
          setProcessedSize(base64ToBytes(fallback));
        } else {
          setProcessedUrl(dataUrl);
          setProcessedSize(base64ToBytes(dataUrl));
        }
      } catch {
        setAvifWarning(true);
        const fallback = canvas.toDataURL('image/webp', quality);
        setProcessedUrl(fallback);
        setProcessedSize(base64ToBytes(fallback));
      }

      setIsProcessing(false);
      setSuccessMsg('Görsel başarıyla işlendi!');
      setTimeout(() => setSuccessMsg(''), 3000);
    };
    img.src = image.url;
  }, [image, params]);

  // ── İndirme ─────────────────────────────────────────────────────────────────
  const downloadImage = useCallback(() => {
    if (!processedUrl) return;
    const a        = document.createElement('a');
    a.href         = processedUrl;
    const baseName = image.name.replace(/\.[^.]+$/, '');
    const ext      = avifWarning && params.format === 'avif' ? 'webp' : params.format;
    a.download     = `${baseName}_processed.${ext}`;
    a.click();
  }, [processedUrl, image, avifWarning, params.format]);

  const clearImage = useCallback(() => {
    setImage(null);
    setProcessedUrl(null);
    setProcessedSize(null);
    setCompareMode(false);
    setSuccessMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const resetAllParams = useCallback(() => {
    setParams({
      ...DEFAULT_PARAMS,
      width:  originalDims.current.w || '',
      height: originalDims.current.h || '',
    });
    setProcessedUrl(null);
    setProcessedSize(null);
  }, []);

  // ── Compare slider — BUG 1 & BUG 5 FIX ─────────────────────────────────────
  const handleCompareMouseMove = useCallback((e) => {
    if (!isDraggingSliderRef.current || !compareRef.current) return;
    // BUG 5 FIX: touch scroll'u engelle
    if (e.cancelable) e.preventDefault();
    const rect    = compareRef.current.getBoundingClientRect();
    const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
    const x       = clientX - rect.left;
    setComparePos(Math.max(0, Math.min(100, (x / rect.width) * 100)));
  }, []);

  const handleSliderEnd = useCallback(() => {
    isDraggingSliderRef.current = false;
    setIsDraggingSlider(false);
  }, []);

  // BUG 1 FIX: stabil referanslar — removeEventListener artık doğru çalışır
  useEffect(() => {
    if (!isDraggingSlider) return;
    isDraggingSliderRef.current = true;

    // BUG 5 FIX: { passive: false } ile touchmove scroll'u engelle
    window.addEventListener('mousemove', handleCompareMouseMove);
    window.addEventListener('mouseup',   handleSliderEnd);
    window.addEventListener('touchmove', handleCompareMouseMove, { passive: false });
    window.addEventListener('touchend',  handleSliderEnd);

    return () => {
      window.removeEventListener('mousemove', handleCompareMouseMove);
      window.removeEventListener('mouseup',   handleSliderEnd);
      window.removeEventListener('touchmove', handleCompareMouseMove);
      window.removeEventListener('touchend',  handleSliderEnd);
    };
  }, [isDraggingSlider, handleCompareMouseMove, handleSliderEnd]);

  // ── Önizleme stili ──────────────────────────────────────────────────────────
  const previewStyle = {
    filter:     buildFilterString(params),
    transform:  `rotate(${params.rotation}deg)`,
    transition: 'filter 0.2s ease, transform 0.3s ease',
  };

  // ── Boyut karşılaştırma ─────────────────────────────────────────────────────
  const sizeSaving = processedSize && originalBytes.current
    ? Math.round((1 - processedSize / originalBytes.current) * 100)
    : null;

  const showPngQualityNote = params.format === 'png';

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto space-y-6"
    >
      {/* Başlık */}
      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold mb-2 flex items-center justify-center gap-3">
          <ImageIcon className="w-8 h-8 text-indigo-500" />
          Gelişmiş Görsel Araçları
        </h1>
        <p className="opacity-70">Görselleri dönüştürün, boyutlandırın, filtreleyin ve indirin.</p>
      </div>

      {/* Başarı mesajı */}
      <AnimatePresence>
        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center gap-2 bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 px-4 py-3 rounded-xl text-sm font-semibold"
          >
            <CheckCircle className="w-4 h-4 shrink-0" />
            {successMsg}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid lg:grid-cols-3 gap-6">

        {/* ══ Kontrol Paneli ══ */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-5">

          {/* Tab switcher */}
          <div className="flex bg-slate-100 dark:bg-slate-900/50 p-1 rounded-xl">
            {[
              { id: 'convert', label: 'Dönüştür' },
              { id: 'edit',    label: 'Düzenle' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-colors ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-800 shadow-sm'
                    : 'opacity-60 hover:opacity-90'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.15 }}
            >

              {/* ── Dönüştür ── */}
              {activeTab === 'convert' && (
                <div className="space-y-4">

                  {/* Format seçimi — kart grid */}
                  <div>
                    <label className="block text-sm font-bold mb-2">Çıktı Formatı</label>
                    <div className="grid grid-cols-2 gap-2">
                      {FORMAT_OPTIONS.map(fmt => (
                        <button
                          key={fmt.value}
                          onClick={() => updateParam('format', fmt.value)}
                          className={`relative p-3 rounded-xl border-2 text-left transition-all ${
                            params.format === fmt.value
                              ? 'border-indigo-500 bg-indigo-500/10'
                              : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="font-bold text-sm">{fmt.label}</span>
                            {fmt.badge && (
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold
                                ${fmt.badgeColor === 'emerald' ? 'bg-emerald-500/20 text-emerald-400' : ''}
                                ${fmt.badgeColor === 'blue'    ? 'bg-blue-500/20 text-blue-400'       : ''}
                                ${fmt.badgeColor === 'purple'  ? 'bg-purple-500/20 text-purple-400'   : ''}
                              `}>
                                {fmt.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] opacity-60 leading-tight">{fmt.desc}</p>
                        </button>
                      ))}
                    </div>

                    {/* AVIF uyarısı */}
                    {avifWarning && (
                      <div className="flex items-start gap-2 mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-400">
                          Tarayıcınız AVIF desteklemiyor, WebP olarak kaydedilecek.
                        </p>
                      </div>
                    )}

                    {/* BUG 4 FIX: PNG kalite notu */}
                    {showPngQualityNote && (
                      <div className="flex items-start gap-2 mt-2 p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/30">
                        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-blue-400">
                          PNG kayıpsız formattır — kalite kaydırıcısı dosya boyutunu etkilemez.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Kalite */}
                  <div>
                    <label className="flex justify-between text-sm font-bold mb-2">
                      <span>
                        Kalite
                        {showPngQualityNote && (
                          <span className="text-xs font-normal opacity-40 ml-1">(PNG'de etkisiz)</span>
                        )}
                      </span>
                      <span className={`tabular-nums ${showPngQualityNote ? 'opacity-30' : 'text-indigo-500'}`}>
                        {params.quality}%
                      </span>
                    </label>
                    <input
                      type="range" min="10" max="100"
                      value={params.quality}
                      disabled={showPngQualityNote}
                      onChange={(e) => updateParam('quality', Number(e.target.value))}
                      className={`w-full accent-indigo-500 ${showPngQualityNote ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
                    />
                  </div>

                  {/* Boyutlar */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-bold">Boyutlar (px)</label>
                      <button
                        onClick={() => setParams(p => ({ ...p, aspectLock: !p.aspectLock }))}
                        className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg transition-colors ${
                          params.aspectLock
                            ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                            : 'bg-slate-200 dark:bg-slate-700 opacity-60 hover:opacity-100'
                        }`}
                      >
                        {params.aspectLock ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        {params.aspectLock ? 'Kilitli' : 'Serbest'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { axis: 'width',  label: 'Genişlik' },
                        { axis: 'height', label: 'Yükseklik' },
                      ].map(({ axis, label }) => (
                        <div key={axis}>
                          <label className="block text-xs opacity-60 mb-1">{label}</label>
                          <input
                            type="number"
                            placeholder="Oto"
                            min="1"
                            value={params[axis]}
                            onChange={(e) => handleDimChange(axis, e.target.value)}
                            className="w-full bg-transparent border-2 border-slate-200 dark:border-slate-700 rounded-xl p-2 text-sm focus:border-indigo-500 outline-none transition-colors"
                          />
                        </div>
                      ))}
                    </div>
                    {originalDims.current.w > 0 && (
                      <p className="text-xs opacity-50 mt-1.5">
                        Orijinal: {originalDims.current.w}×{originalDims.current.h}px
                      </p>
                    )}
                  </div>

                  {/* Döndürme */}
                  <div>
                    <label className="block text-sm font-bold mb-2">
                      Döndür <span className="text-indigo-400 font-normal">({params.rotation}°)</span>
                    </label>
                    <div className="flex gap-2">
                      <button
                        onClick={() => rotate(-90)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-200 dark:bg-slate-700 rounded-xl text-sm font-medium hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" /> −90°
                      </button>
                      <button
                        onClick={() => rotate(90)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-200 dark:bg-slate-700 rounded-xl text-sm font-medium hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
                      >
                        <RotateCw className="w-4 h-4" /> +90°
                      </button>
                      {params.rotation !== 0 && (
                        <button
                          onClick={() => {
                            setParams(p => ({ ...p, rotation: 0 }));
                            setProcessedUrl(null);
                            setProcessedSize(null);
                          }}
                          className="px-3 py-2 bg-red-500/10 text-red-400 rounded-xl text-xs hover:bg-red-500/20 transition-colors"
                        >
                          Sıfırla
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ── Düzenle ── */}
              {activeTab === 'edit' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold mb-2">Filtre Efekti</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {FILTER_OPTIONS.map(f => (
                        <button
                          key={f.value}
                          onClick={() => updateParam('filter', f.value)}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                            params.filter === f.value
                              ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/30'
                              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <SliderRow label="Parlaklık"  paramKey="brightness" min={0}  max={200} params={params} onChange={updateParam} />
                  <SliderRow label="Kontrast"   paramKey="contrast"   min={0}  max={200} params={params} onChange={updateParam} />
                  <SliderRow label="Doygunluk"  paramKey="saturation" min={0}  max={200} params={params} onChange={updateParam} />
                  <SliderRow label="Bulanıklık" paramKey="blur"       min={0}  max={20}  unit="px" params={params} onChange={updateParam} />

                  <button
                    onClick={() => setParams(p => ({
                      ...p, brightness: 100, contrast: 100, saturation: 100, blur: 0, filter: 'none'
                    }))}
                    className="w-full py-2 text-sm text-slate-400 hover:text-slate-200 transition-colors border border-slate-600 rounded-xl hover:border-slate-400"
                  >
                    Düzenlemeyi Sıfırla
                  </button>
                </div>
              )}

            </motion.div>
          </AnimatePresence>

          {/* ── İşle butonu ── */}
          <button
            onClick={processImage}
            disabled={!image || isProcessing}
            className="w-full mt-2 py-4 bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-600 hover:to-indigo-700 text-white rounded-xl font-bold text-lg transition-transform transform hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
          >
            {isProcessing ? <RefreshCcw className="animate-spin w-5 h-5" /> : <Settings className="w-5 h-5" />}
            {isProcessing ? 'İşleniyor...' : 'Uygula & İşle'}
          </button>

          {/* ── Tüm ayarları sıfırla ── */}
          {image && (
            <button
              onClick={resetAllParams}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-300 transition-colors"
            >
              Tüm Ayarları Sıfırla
            </button>
          )}
        </div>

        {/* ══ Önizleme Paneli ══ */}
        <div className="lg:col-span-2 space-y-4">

          {/* Boyut karşılaştırma bandı — BUG 7 & 9 FIX */}
          <AnimatePresence>
            {processedSize !== null && originalBytes.current > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-semibold ${
                  sizeSaving > 0
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                }`}
              >
                <div className="flex items-center gap-2">
                  {sizeSaving > 0 ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                  <span>
                    {formatBytes(originalBytes.current)} → {formatBytes(processedSize)}
                  </span>
                </div>
                <span className="font-bold">
                  {sizeSaving > 0
                    ? `%${sizeSaving} küçüldü`
                    : sizeSaving < 0
                    ? `%${Math.abs(sizeSaving)} büyüdü`
                    : 'Boyut değişmedi'}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Görsel alanı */}
          <div
            className={`glass-panel p-2 rounded-2xl border-2 transition-colors ${
              isDragging
                ? 'border-indigo-500 bg-indigo-500/10'
                : 'border-slate-200 dark:border-slate-800'
            } bg-slate-50/50 dark:bg-slate-900/20 flex flex-col items-center justify-center relative shadow-inner overflow-hidden`}
            style={{ minHeight: '500px' }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {!image ? (
              /* ── Upload alanı ── */
              <div
                className="w-full h-full min-h-[480px] flex flex-col items-center justify-center cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 transition-colors ${
                  isDragging
                    ? 'bg-indigo-500/30 text-indigo-400'
                    : 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-500'
                }`}>
                  <Upload className="w-10 h-10" />
                </div>
                <h3 className="text-2xl font-bold mb-2">
                  {isDragging ? 'Bırakın!' : 'Görsel Yükle veya Sürükle'}
                </h3>
                <p className="opacity-60 font-medium">PNG, JPG, WEBP, AVIF desteklenir</p>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                  accept="image/*"
                  className="hidden"
                />
              </div>
            ) : (
              /* ── Görsel görünümü ── */
              <div className="w-full h-full flex flex-col items-center">

                {/* Toolbar */}
                <div className="absolute top-4 right-4 z-10 flex gap-2">
                  {processedUrl && (
                    <button
                      onClick={() => setCompareMode(v => !v)}
                      className={`p-2 rounded-lg shadow-lg transition-colors ${
                        compareMode
                          ? 'bg-indigo-500 text-white'
                          : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                      title="Önce/Sonra Karşılaştır"
                    >
                      <SplitSquareHorizontal className="w-5 h-5" />
                    </button>
                  )}
                  <button
                    onClick={clearImage}
                    className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-lg shadow-lg transition-colors"
                    title="Görseli Kaldır"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>

                {/* Görsel */}
                <div className="flex-1 w-full h-full flex items-center justify-center overflow-hidden p-4">
                  {compareMode && processedUrl ? (
                    /* ── Before/After slider — BUG 1 & 5 FIX ── */
                    <div
                      ref={compareRef}
                      className="relative select-none rounded-lg shadow-2xl cursor-col-resize"
                      style={{ display: 'inline-block', maxWidth: '100%' }}
                      onMouseDown={() => setIsDraggingSlider(true)}
                      onTouchStart={() => setIsDraggingSlider(true)}
                    >
                      {/* Sonra (işlenmiş) — alt katman */}
                      <img
                        src={processedUrl}
                        alt="Sonra"
                        className="block max-w-full max-h-[400px] object-contain rounded-lg"
                        draggable={false}
                      />
                      {/* Önce (orijinal) — clipPath ile sol kısım */}
                      <img
                        src={image.url}
                        alt="Önce"
                        className="absolute inset-0 block max-w-full max-h-[400px] object-contain rounded-lg"
                        style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                        draggable={false}
                      />
                      {/* Bölücü çizgi + tutamaç */}
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg pointer-events-none"
                        style={{ left: `${comparePos}%` }}
                      >
                        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 bg-white rounded-full shadow-xl flex items-center justify-center">
                          <SplitSquareHorizontal className="w-4 h-4 text-slate-700" />
                        </div>
                      </div>
                      {/* Etiketler */}
                      <span className="absolute top-2 left-2 text-xs bg-black/60 text-white px-2 py-0.5 rounded-full pointer-events-none">Önce</span>
                      <span className="absolute top-2 right-2 text-xs bg-black/60 text-white px-2 py-0.5 rounded-full pointer-events-none">Sonra</span>
                    </div>
                  ) : (
                    <img
                      src={processedUrl || image.url}
                      alt="Önizleme"
                      className="max-w-full max-h-[400px] object-contain rounded-lg shadow-2xl transition-all duration-500"
                      style={!processedUrl ? previewStyle : {}}
                    />
                  )}
                </div>

                {/* Alt bilgi çubuğu */}
                <div className="w-full bg-slate-200/50 dark:bg-slate-800/80 p-4 rounded-xl flex justify-between items-center backdrop-blur-md gap-4">
                  <div className="min-w-0">
                    <p className="font-bold truncate" title={image.name}>{image.name}</p>
                    <p className="text-sm opacity-70">
                      {formatBytes(image.size)} • {originalDims.current.w}×{originalDims.current.h}px
                    </p>
                  </div>

                  <div className="flex gap-2 shrink-0">
                    {isProcessing ? (
                      <div className="flex items-center gap-2 text-indigo-400 font-bold text-sm">
                        <RefreshCcw className="animate-spin w-4 h-4" /> İşleniyor...
                      </div>
                    ) : processedUrl ? (
                      <button
                        onClick={downloadImage}
                        className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-2 rounded-lg transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        İndir (.{avifWarning && params.format === 'avif' ? 'webp' : params.format})
                      </button>
                    ) : (
                      <button
                        onClick={processImage}
                        className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-2 rounded-lg transition-colors"
                      >
                        <Settings className="w-4 h-4" /> İşle
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
