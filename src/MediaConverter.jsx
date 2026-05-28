import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Video, Music, Upload, Download, ArrowRight, Settings,
  Loader2, AlertCircle, CheckCircle2, X, RefreshCw,
  TrendingDown, TrendingUp, Play, Volume2
} from 'lucide-react';
import { useToast } from './Toast';

// ─── FFmpeg loader ────────────────────────────────────────────────────────────
// fetchFile ve toBlobURL her çağrıda aynı — sadece FFmpeg instance yenilenir
let _fetchFile = null;
let _toBlobURL = null;
let _ffmpegLoaded = false; // core yüklendi mi (sadece bir kez)

async function loadFFmpegCore() {
  if (!_fetchFile) {
    const util = await import('@ffmpeg/util');
    _fetchFile = util.fetchFile;
    _toBlobURL = util.toBlobURL;
  }
}

// Her dönüşüm için taze FFmpeg instance — listener birikimi yok
async function createFFmpeg() {
  await loadFFmpegCore();
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const ffmpeg = new FFmpeg();
  if (!_ffmpegLoaded) {
    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
    await ffmpeg.load({
      coreURL: await _toBlobURL(`${baseURL}/ffmpeg-core.js`,   'text/javascript'),
      wasmURL: await _toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    });
    _ffmpegLoaded = true;
  } else {
    // Core zaten indirildi — sadece yeni instance yükle
    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
    await ffmpeg.load({
      coreURL: await _toBlobURL(`${baseURL}/ffmpeg-core.js`,   'text/javascript'),
      wasmURL: await _toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    });
  }
  return { ffmpeg, fetchFile: _fetchFile };
}

// ─── Format config ────────────────────────────────────────────────────────────
const VIDEO_EXTS = ['mp4','webm','avi','mov','mkv','flv','wmv','m4v','3gp'];
const AUDIO_EXTS = ['mp3','wav','ogg','aac','flac','m4a','opus','wma'];

const FORMATS = {
  video: [
    { value: 'mp4',  label: 'MP4 (H.264)',      ext: 'mp4',  args: (q) => ['-c:v','libx264','-crf',String(q),'-c:a','aac','-preset','fast'] },
    { value: 'webm', label: 'WebM (VP9)',         ext: 'webm', args: (q) => ['-c:v','libvpx-vp9','-crf',String(q),'-b:v','0','-c:a','libopus'] },
    { value: 'avi',  label: 'AVI',                ext: 'avi',  args: ()  => ['-c:v','mpeg4','-c:a','mp3'] },
    { value: 'mov',  label: 'MOV (QuickTime)',    ext: 'mov',  args: (q) => ['-c:v','libx264','-crf',String(q),'-c:a','aac'] },
    { value: 'mkv',  label: 'MKV (H.264)',        ext: 'mkv',  args: (q) => ['-c:v','libx264','-crf',String(q),'-c:a','aac'] },
    { value: 'gif',  label: 'GIF (Animasyon)',    ext: 'gif',  args: ()  => ['-vf','fps=10,scale=480:-1:flags=lanczos','-loop','0'] },
  ],
  audio: [
    { value: 'mp3_128', label: 'MP3 (128 kbps)', ext: 'mp3',  args: ()  => ['-vn','-c:a','libmp3lame','-b:a','128k'] },
    { value: 'mp3_192', label: 'MP3 (192 kbps)', ext: 'mp3',  args: ()  => ['-vn','-c:a','libmp3lame','-b:a','192k'] },
    { value: 'mp3_320', label: 'MP3 (320 kbps)', ext: 'mp3',  args: ()  => ['-vn','-c:a','libmp3lame','-b:a','320k'] },
    { value: 'wav',     label: 'WAV (Kayıpsız)', ext: 'wav',  args: ()  => ['-vn','-c:a','pcm_s16le'] },
    { value: 'ogg',     label: 'OGG Vorbis',     ext: 'ogg',  args: ()  => ['-vn','-c:a','libvorbis','-q:a','4'] },
    { value: 'aac',     label: 'AAC (192 kbps)', ext: 'aac',  args: ()  => ['-vn','-c:a','aac','-b:a','192k'] },
    { value: 'flac',    label: 'FLAC (Kayıpsız)',ext: 'flac', args: ()  => ['-vn','-c:a','flac'] },
    { value: 'm4a',     label: 'M4A (AAC)',       ext: 'm4a',  args: ()  => ['-vn','-c:a','aac','-b:a','192k'] },
    { value: 'opus',    label: 'OPUS',            ext: 'opus', args: ()  => ['-vn','-c:a','libopus','-b:a','128k'] },
  ],
};

// ─── Yardımcılar ──────────────────────────────────────────────────────────────
function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileGroup(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  if (VIDEO_EXTS.includes(ext)) return 'video';
  if (AUDIO_EXTS.includes(ext)) return 'audio';
  return 'video';
}

// ─── Ana Bileşen ──────────────────────────────────────────────────────────────
export default function MediaConverter() {
  const [file, setFile]               = useState(null);
  const [outputFormat, setOutputFormat] = useState('mp4');
  const [formatGroup, setFormatGroup] = useState('video');
  const [status, setStatus]           = useState('idle');
  const [progress, setProgress]       = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [outputBlob, setOutputBlob]   = useState(null);
  const [outputUrl, setOutputUrl]     = useState(null);
  const [outputFilename, setOutputFilename] = useState('');
  const [outputSize, setOutputSize]   = useState(0);
  const [error, setError]             = useState('');
  const [isDragging, setIsDragging]   = useState(false);
  const [videoCrf, setVideoCrf]       = useState(23); // 0=lossless, 51=worst, 23=default
  const [previewUrl, setPreviewUrl]   = useState(null);

  const fileInputRef = useRef(null);
  const { toast }    = useToast();

  // Çıktı URL'ini temizle (memory leak önleme)
  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [outputUrl, previewUrl]);

  const selectedFormat = [...FORMATS.video, ...FORMATS.audio].find(f => f.value === outputFormat);

  const handleFile = useCallback((f) => {
    if (!f) return;
    const sizeMB = f.size / (1024 * 1024);
    if (sizeMB > 500) {
      toast(`Dosya çok büyük (${sizeMB.toFixed(0)} MB). Maksimum 500 MB desteklenmektedir.`, 'error', 5000);
      return;
    }

    // Önizleme URL'i oluştur
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const prev = URL.createObjectURL(f);
    setPreviewUrl(prev);

    // Dosya grubunu otomatik algıla
    const group = getFileGroup(f.name);
    setFormatGroup(group);
    setOutputFormat(group === 'video' ? 'mp4' : 'mp3_192');

    setFile({ file: f, name: f.name, size: f.size, sizeMB: sizeMB.toFixed(2) });
    setOutputBlob(null);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
    setOutputSize(0);
    setStatus('idle');
    setError('');
    setProgress(0);

    if (sizeMB > 100) {
      toast(`Büyük dosya (${sizeMB.toFixed(0)} MB) — dönüşüm uzun sürebilir.`, 'info', 5000);
    }
  }, [previewUrl, outputUrl, toast]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    handleFile(e.dataTransfer.files[0]);
  }, [handleFile]);

  const convertFile = async () => {
    if (!file || !selectedFormat) return;
    setStatus('loading-ffmpeg');
    setProgress(0);
    setProgressMsg('FFmpeg yükleniyor...');
    setError('');
    setOutputBlob(null);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);

    try {
      // Her dönüşümde taze FFmpeg instance — listener birikimi yok
      const { ffmpeg, fetchFile } = await createFFmpeg();

      ffmpeg.on('progress', ({ progress: p }) => {
        const pct = Math.min(99, Math.round(p * 100));
        setProgress(pct);
        setProgressMsg(`Dönüştürülüyor... ${pct}%`);
      });

      ffmpeg.on('log', ({ message }) => {
        if (message.includes('time=')) {
          const t = message.split('time=')[1]?.split(' ')[0];
          if (t) setProgressMsg(`Dönüştürülüyor... ${t}`);
        }
      });

      setStatus('converting');
      setProgressMsg('Dosya okunuyor...');

      const inputExt  = file.name.split('.').pop().toLowerCase();
      const inputName = `input.${inputExt}`;
      const outputName = `output.${selectedFormat.ext}`;

      await ffmpeg.writeFile(inputName, await fetchFile(file.file));

      setProgressMsg('Dönüştürülüyor...');

      // BUG 1 FIX: args fonksiyon olarak çağrılıyor (CRF parametresi geçiliyor)
      const args = selectedFormat.args(videoCrf);
      await ffmpeg.exec(['-i', inputName, ...args, outputName]);

      const data = await ffmpeg.readFile(outputName);

      const mimeMap = {
        mp4: 'video/mp4', webm: 'video/webm', avi: 'video/x-msvideo',
        mov: 'video/quicktime', mkv: 'video/x-matroska', gif: 'image/gif',
        mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg',
        aac: 'audio/aac', flac: 'audio/flac', m4a: 'audio/mp4',
        opus: 'audio/opus',
      };
      const mime = mimeMap[selectedFormat.ext] || 'application/octet-stream';

      // BUG 2 FIX: data zaten Uint8Array — .buffer kullanma
      const blob = new Blob([data], { type: mime });
      const url  = URL.createObjectURL(blob);

      const baseName = file.name.replace(/\.[^.]+$/, '');
      const outFilename = `${baseName}_converted.${selectedFormat.ext}`;

      setOutputBlob(blob);
      setOutputUrl(url);
      setOutputSize(blob.size);
      setOutputFilename(outFilename);
      setStatus('done');
      setProgress(100);
      toast(`Dönüşüm tamamlandı! ${outFilename}`, 'success');

      // BUG 4 FIX: cleanup try/catch ile
      try { await ffmpeg.deleteFile(inputName); } catch {}
      try { await ffmpeg.deleteFile(outputName); } catch {}

    } catch (e) {
      console.error(e);
      setError(e.message || 'Dönüşüm başarısız');
      setStatus('error');
      toast('Dönüşüm başarısız: ' + e.message, 'error');
    }
  };

  const downloadOutput = useCallback(() => {
    if (!outputUrl) return;
    const a = document.createElement('a');
    a.href = outputUrl;
    a.download = outputFilename;
    a.click();
    toast(`${outputFilename} indirildi!`, 'success');
  }, [outputUrl, outputFilename, toast]);

  const reset = useCallback(() => {
    setFile(null);
    setOutputBlob(null);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setOutputSize(0);
    setStatus('idle');
    setProgress(0);
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [outputUrl, previewUrl]);

  // Boyut karşılaştırması
  const sizeSaving = outputSize && file?.size
    ? Math.round((1 - outputSize / file.size) * 100)
    : null;

  // Dosya tipi
  const fileGroup = file ? getFileGroup(file.name) : null;
  const isAudioFile = fileGroup === 'audio';

  // Aktif format listesi — ses dosyasında video formatlarını gizle
  const activeFormats = isAudioFile ? FORMATS.audio : FORMATS[formatGroup];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-5xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-red-500/20 rounded-2xl">
              <Video size={40} className="text-red-500" />
            </div>
            <div>
              <h2 className="text-3xl font-bold text-red-100">Medya Dönüştürücü</h2>
              <p className="opacity-70 mt-1 text-sm">FFmpeg.wasm ile tarayıcıda gerçek video/ses dönüşümü.</p>
            </div>
          </div>
          {file && (
            <button
              onClick={reset}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
            >
              <RefreshCw size={14} /> Sıfırla
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

          {/* ── Sol: Yükleme + Önizleme ── */}
          <div className="flex flex-col gap-4">

            {/* Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden ${
                isDragging ? 'border-red-500 bg-red-500/10' : 'border-slate-400/50 hover:bg-red-500/5'
              } ${file ? 'min-h-[120px]' : 'min-h-[200px]'}`}
              onClick={() => !file && fileInputRef.current?.click()}
            >
              <input
                type="file"
                onChange={(e) => handleFile(e.target.files[0])}
                className="hidden"
                ref={fileInputRef}
                accept="video/*,audio/*"
              />
              {file ? (
                <div className="w-full p-4 flex items-center gap-3">
                  {/* BUG 3 FIX: dosya tipine göre ikon */}
                  <div className={`p-3 rounded-xl shrink-0 ${isAudioFile ? 'bg-purple-500/20' : 'bg-red-500/20'}`}>
                    {isAudioFile
                      ? <Music size={24} className="text-purple-400" />
                      : <Video size={24} className="text-red-400" />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate text-sm">{file.name}</p>
                    <p className="text-xs opacity-60">{formatBytes(file.size)}</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); reset(); }}
                    className="p-1.5 text-slate-400 hover:text-red-400 transition-colors shrink-0"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="text-center px-6 py-8">
                  <Upload size={40} className="text-red-500 mx-auto mb-3" />
                  <p className="font-bold text-base">{isDragging ? 'Bırakın!' : 'Dosya Seç veya Sürükle'}</p>
                  <p className="text-xs opacity-50 mt-1">MP4, AVI, MOV, MKV, MP3, WAV, FLAC, M4A...</p>
                </div>
              )}
            </div>

            {/* Önizleme player — BUG 3 FIX: dosya tipine göre */}
            <AnimatePresence>
              {previewUrl && file && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black/20"
                >
                  <p className="text-xs font-semibold opacity-50 px-3 pt-2 pb-1 flex items-center gap-1">
                    <Play size={10} /> Orijinal Önizleme
                  </p>
                  {isAudioFile ? (
                    <audio controls src={previewUrl} className="w-full px-3 pb-3" />
                  ) : (
                    <video
                      controls
                      src={previewUrl}
                      className="w-full max-h-48 object-contain"
                      preload="metadata"
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Çıktı önizleme */}
            <AnimatePresence>
              {outputUrl && status === 'done' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl overflow-hidden border border-emerald-500/30 bg-emerald-500/5"
                >
                  <p className="text-xs font-semibold text-emerald-400 px-3 pt-2 pb-1 flex items-center gap-1">
                    <CheckCircle2 size={10} /> Dönüştürülmüş Önizleme
                  </p>
                  {selectedFormat?.ext && AUDIO_EXTS.includes(selectedFormat.ext) ? (
                    <audio controls src={outputUrl} className="w-full px-3 pb-3" />
                  ) : (
                    <video
                      controls
                      src={outputUrl}
                      className="w-full max-h-48 object-contain"
                      preload="metadata"
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* FFmpeg notu */}
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
              ⚡ İlk dönüşümde FFmpeg (~30 MB) indirilir. Sonraki dönüşümler hızlıdır.
            </div>
          </div>

          {/* ── Sağ: Ayarlar + Aksiyon ── */}
          <div className="flex flex-col gap-5">

            {/* Format grubu — ses dosyasında sadece ses göster */}
            {!isAudioFile && (
              <div className="flex bg-slate-200 dark:bg-slate-800 rounded-xl p-1 gap-1">
                <button
                  onClick={() => { setFormatGroup('video'); setOutputFormat('mp4'); }}
                  className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-1.5 ${
                    formatGroup === 'video' ? 'bg-white dark:bg-slate-700 shadow-sm' : 'opacity-60 hover:opacity-100'
                  }`}
                >
                  <Video size={14} /> Video
                </button>
                <button
                  onClick={() => { setFormatGroup('audio'); setOutputFormat('mp3_192'); }}
                  className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-1.5 ${
                    formatGroup === 'audio' ? 'bg-white dark:bg-slate-700 shadow-sm' : 'opacity-60 hover:opacity-100'
                  }`}
                >
                  <Music size={14} /> Ses
                </button>
              </div>
            )}

            {isAudioFile && (
              <div className="flex items-center gap-2 px-3 py-2 bg-purple-500/10 border border-purple-500/20 rounded-xl text-purple-400 text-xs">
                <Music size={14} />
                Ses dosyası algılandı — ses formatları gösteriliyor
              </div>
            )}

            {/* Format seçimi */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-black/5">
              <label className="block text-sm font-bold mb-3 flex items-center gap-2">
                <Settings size={16} /> Hedef Format
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {activeFormats.map(fmt => (
                  <button
                    key={fmt.value}
                    onClick={() => setOutputFormat(fmt.value)}
                    className={`text-left px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      outputFormat === fmt.value
                        ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                        : 'hover:bg-slate-200 dark:hover:bg-slate-700 border border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Video kalite ayarı (CRF) */}
            {(formatGroup === 'video' && !isAudioFile) && (
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-black/5">
                <label className="flex justify-between text-sm font-bold mb-2">
                  <span>Video Kalitesi</span>
                  <span className="text-red-400 tabular-nums">
                    {videoCrf <= 18 ? 'Yüksek' : videoCrf <= 28 ? 'Orta' : 'Düşük'} (CRF {videoCrf})
                  </span>
                </label>
                <input
                  type="range" min="10" max="40" step="1"
                  value={videoCrf}
                  onChange={(e) => setVideoCrf(Number(e.target.value))}
                  className="w-full accent-red-500 cursor-pointer"
                />
                <div className="flex justify-between text-xs opacity-40 mt-1">
                  <span>Yüksek kalite (büyük dosya)</span>
                  <span>Düşük kalite (küçük dosya)</span>
                </div>
              </div>
            )}

            {/* Boyut karşılaştırması */}
            <AnimatePresence>
              {sizeSaving !== null && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-semibold ${
                    sizeSaving > 0
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {sizeSaving > 0 ? <TrendingDown size={16} /> : <TrendingUp size={16} />}
                    <span>{formatBytes(file.size)} → {formatBytes(outputSize)}</span>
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

            {/* Progress / aksiyon */}
            {status === 'loading-ffmpeg' ? (
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-sm">
                  <div className="flex items-center gap-2 text-amber-400 font-bold mb-2">
                    <Loader2 size={14} className="animate-spin" /> FFmpeg motoru indiriliyor...
                  </div>
                  <p className="text-amber-300/70 text-xs leading-relaxed mb-3">
                    İlk kullanımda FFmpeg WASM motoru (~30 MB) tarayıcıya indirilmektedir.
                    İnternet hızınıza göre 10–60 saniye sürebilir. <strong className="text-amber-400">Lütfen sayfayı kapatmayın.</strong>
                  </p>
                  <div className="flex items-center gap-3 text-xs text-amber-300/60">
                    <span>⚡ Sonraki kullanımlarda anlık başlar</span>
                    <span>•</span>
                    <span>🔒 Tüm işlemler tarayıcıda gerçekleşir</span>
                  </div>
                </div>
                <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full"
                    animate={{ width: ['5%', '85%', '5%'] }}
                    transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
                  />
                </div>
              </div>
            ) : status === 'converting' ? (
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-teal-400 font-bold flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" /> {progressMsg}
                  </span>
                  <span className="font-mono tabular-nums text-teal-300">{progress}%</span>
                </div>
                <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.3 }}
                    className="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full"
                  />
                </div>
                <p className="text-xs text-slate-500 text-center">Tüm işlemler tarayıcınızda gerçekleşiyor — dosyalarınız hiçbir sunucuya gönderilmiyor</p>
              </div>
            ) : status === 'error' ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
                <button
                  onClick={() => setStatus('idle')}
                  className="w-full py-3 bg-slate-700 rounded-xl font-bold hover:opacity-80 transition-opacity"
                >
                  Tekrar Dene
                </button>
              </div>
            ) : status === 'done' ? (
              <div className="space-y-2">
                <motion.button
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  onClick={downloadOutput}
                  className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex justify-center items-center gap-2 shadow-lg transition-colors"
                >
                  <Download size={20} /> İndir ({outputFilename})
                </motion.button>
                <button
                  onClick={() => { setStatus('idle'); setOutputBlob(null); if(outputUrl){URL.revokeObjectURL(outputUrl);} setOutputUrl(null); setOutputSize(0); }}
                  className="w-full py-2 text-xs text-slate-400 hover:text-slate-200 border border-slate-600 rounded-xl hover:border-slate-400 transition-colors"
                >
                  Yeni Dönüşüm
                </button>
              </div>
            ) : (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={convertFile}
                disabled={!file}
                className="w-full py-4 bg-gradient-to-r from-red-500 to-orange-500 text-white rounded-xl font-bold flex justify-center items-center gap-2 shadow-lg disabled:opacity-50 transition-all"
              >
                Dönüştür <ArrowRight size={20} />
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}