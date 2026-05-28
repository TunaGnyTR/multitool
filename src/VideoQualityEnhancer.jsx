import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Video, Upload, Settings, Download, MonitorPlay, Info, Film, Clock, HardDrive, Layers, Loader2, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useToast } from './Toast';

// ─── FFmpeg loader (same pattern as MediaConverter) ───────────────────────────

let ffmpegInstance = null;
let ffmpegLoaded = false;

async function getFFmpeg() {
  if (ffmpegLoaded && ffmpegInstance) return ffmpegInstance;
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const { fetchFile, toBlobURL } = await import('@ffmpeg/util');
  const ffmpeg = new FFmpeg();
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });
  ffmpegInstance = { ffmpeg, fetchFile };
  ffmpegLoaded = true;
  return ffmpegInstance;
}

// ─── Video metadata via HTML5 video element ───────────────────────────────────

function readVideoMetadata(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      resolve({
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
        url,
      });
      // Don't revoke yet — we need url for thumbnail
    };
    video.onerror = () => resolve({ duration: 0, width: 0, height: 0, url });
    video.src = url;
  });
}

function formatDuration(secs) {
  if (!secs || isNaN(secs)) return '—';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(2) + ' MB';
}

// ─── Resolution presets ───────────────────────────────────────────────────────

const PRESETS = [
  { label: '4K',    value: '2160', w: 3840, h: 2160 },
  { label: '2K',    value: '1440', w: 2560, h: 1440 },
  { label: '1080p', value: '1080', w: 1920, h: 1080 },
  { label: '720p',  value: '720',  w: 1280, h: 720  },
  { label: '480p',  value: '480',  w: 854,  h: 480  },
  { label: '360p',  value: '360',  w: 640,  h: 360  },
];

const FPS_OPTIONS = ['60', '30', '24', '15'];

// ─── Component ────────────────────────────────────────────────────────────────

export default function VideoQualityEnhancer({ theme }) {
  const [file, setFile] = useState(null);
  const [meta, setMeta] = useState(null);
  const [thumbnail, setThumbnail] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const [targetRes, setTargetRes] = useState('1080');
  const [targetFps, setTargetFps] = useState('30');
  const [crf, setCrf] = useState(23); // quality: lower = better
  const [status, setStatus] = useState('idle'); // idle | loading | converting | done | error
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [outputBlob, setOutputBlob] = useState(null);
  const [outputFilename, setOutputFilename] = useState('');
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);
  const { toast } = useToast();

  const loadFile = async (f) => {
    if (!f || !f.type.startsWith('video/')) return;
    setFile(f);
    setMeta(null);
    setThumbnail(null);
    setOutputBlob(null);
    setStatus('idle');
    setError('');

    const info = await readVideoMetadata(f);
    setMeta({ ...info, size: f.size, type: f.type, name: f.name });

    // Capture thumbnail at 1s
    try {
      const video = document.createElement('video');
      video.src = info.url;
      video.currentTime = 1;
      video.oncanplay = () => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(info.width, 640);
        canvas.height = Math.round((canvas.width / info.width) * info.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        setThumbnail(canvas.toDataURL('image/jpeg', 0.7));
      };
    } catch {}
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    loadFile(e.dataTransfer.files[0]);
  };

  const convertVideo = async () => {
    if (!file) return;
    setStatus('loading');
    setProgress(0);
    setProgressMsg('FFmpeg yükleniyor...');
    setError('');
    setOutputBlob(null);

    try {
      const { ffmpeg, fetchFile } = await getFFmpeg();

      ffmpeg.on('progress', ({ progress: p }) => {
        const pct = Math.round(p * 100);
        setProgress(pct);
        setProgressMsg(`Dönüştürülüyor... ${pct}%`);
      });

      setStatus('converting');
      setProgressMsg('Dosya okunuyor...');

      const ext = file.name.split('.').pop().toLowerCase();
      const inputName = `input.${ext}`;
      const outputName = `output_${targetRes}p.mp4`;

      await ffmpeg.writeFile(inputName, await fetchFile(file));

      const preset = PRESETS.find(p => p.value === targetRes);
      const scaleFilter = preset
        ? `scale=${preset.w}:${preset.h}:force_original_aspect_ratio=decrease,pad=${preset.w}:${preset.h}:(ow-iw)/2:(oh-ih)/2`
        : `scale=-2:${targetRes}`;

      setProgressMsg('Video işleniyor...');
      await ffmpeg.exec([
        '-i', inputName,
        '-vf', scaleFilter,
        '-r', targetFps,
        '-c:v', 'libx264',
        '-crf', String(crf),
        '-preset', 'fast',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-movflags', '+faststart',
        outputName,
      ]);

      const data = await ffmpeg.readFile(outputName);
      const blob = new Blob([data.buffer], { type: 'video/mp4' });
      const baseName = file.name.replace(/\.[^.]+$/, '');
      const outName = `${baseName}_${targetRes}p_${targetFps}fps.mp4`;

      setOutputBlob(blob);
      setOutputFilename(outName);
      setStatus('done');
      setProgress(100);
      toast(`Dönüşüm tamamlandı! ${outName}`, 'success');

      await ffmpeg.deleteFile(inputName);
      await ffmpeg.deleteFile(outputName);
    } catch (e) {
      console.error(e);
      setError(e.message || 'Dönüşüm başarısız');
      setStatus('error');
      toast('Dönüşüm başarısız: ' + e.message, 'error');
    }
  };

  const downloadOutput = () => {
    if (!outputBlob) return;
    const url = URL.createObjectURL(outputBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outputFilename;
    a.click();
    URL.revokeObjectURL(url);
    toast(`${outputFilename} indirildi!`, 'success');
  };

  const reset = () => {
    setFile(null);
    setMeta(null);
    setThumbnail(null);
    setOutputBlob(null);
    setStatus('idle');
    setProgress(0);
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const currentPreset = PRESETS.find(p => p.value === targetRes);
  const qualityLabel = crf <= 18 ? 'Yüksek Kalite' : crf <= 23 ? 'Dengeli' : crf <= 28 ? 'Küçük Boyut' : 'Çok Küçük';

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="max-w-5xl mx-auto p-6 mt-6">
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-purple-500/20 rounded-2xl">
              <MonitorPlay size={40} className="text-purple-500" />
            </div>
            <div>
              <h2 className={`text-3xl font-bold ${theme === 'space' ? 'neon-text text-purple-100' : ''}`}>
                Video Dönüştürücü & Bilgi
              </h2>
              <p className="opacity-70 mt-1">FFmpeg.wasm ile çözünürlük, FPS ve kalite dönüşümü.</p>
            </div>
          </div>
          {file && (
            <button onClick={reset} className="p-2 text-slate-400 hover:text-red-400 transition-colors">
              <X size={20} />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Upload + metadata */}
          <div className="flex flex-col gap-4">
            {/* Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden ${
                isDragging ? 'border-purple-500 bg-purple-500/10' : 'border-purple-400/40 hover:bg-purple-500/5'
              }`}
              style={{ minHeight: '200px' }}
              onClick={() => !file && fileInputRef.current?.click()}
            >
              <input
                type="file"
                accept="video/*"
                ref={fileInputRef}
                onChange={(e) => loadFile(e.target.files[0])}
                className="hidden"
              />
              {thumbnail ? (
                <div className="relative w-full">
                  <img src={thumbnail} alt="thumbnail" className="w-full object-cover rounded-xl" />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity rounded-xl">
                    <p className="text-white font-bold text-sm">Değiştirmek için tıkla</p>
                  </div>
                </div>
              ) : file ? (
                <div className="text-center px-4 py-8">
                  <Video size={48} className="text-purple-500 mx-auto mb-3" />
                  <p className="font-bold truncate max-w-xs">{file.name}</p>
                  <p className="text-sm opacity-60 mt-1">{formatSize(file.size)}</p>
                </div>
              ) : (
                <div className="text-center px-4 py-10">
                  <Upload size={48} className="text-purple-500 mx-auto mb-4" />
                  <p className="font-bold text-lg">{isDragging ? 'Bırakın!' : 'Video Yükle veya Sürükle'}</p>
                  <p className="text-sm opacity-60 mt-2">MP4, MKV, AVI, MOV, WebM</p>
                </div>
              )}
            </div>

            {/* Metadata panel */}
            <AnimatePresence>
              {meta && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-slate-100 dark:bg-slate-800/60 rounded-2xl p-4"
                >
                  <h3 className="font-bold text-sm mb-3 flex items-center gap-2 opacity-70">
                    <Info size={15} /> Video Bilgileri
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { icon: Film,      label: 'Çözünürlük', value: meta.width && meta.height ? `${meta.width}×${meta.height}` : '—' },
                      { icon: Clock,     label: 'Süre',        value: formatDuration(meta.duration) },
                      { icon: HardDrive, label: 'Boyut',       value: formatSize(meta.size) },
                      { icon: Layers,    label: 'Format',      value: meta.type?.split('/')[1]?.toUpperCase() || '—' },
                    ].map(({ icon: Icon, label, value }) => (
                      <div key={label} className="flex items-center gap-2 bg-white/50 dark:bg-slate-700/50 rounded-xl p-3">
                        <Icon size={16} className="text-purple-400 shrink-0" />
                        <div>
                          <p className="text-xs opacity-50">{label}</p>
                          <p className="font-bold text-sm">{value}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  {meta.width && meta.height && (
                    <p className="text-xs opacity-40 mt-2 text-center">
                      En-Boy Oranı: {(meta.width / meta.height).toFixed(2)}:1
                      {Math.abs(meta.width / meta.height - 16 / 9) < 0.05 ? ' (16:9)' :
                       Math.abs(meta.width / meta.height - 4 / 3) < 0.05 ? ' (4:3)' :
                       Math.abs(meta.width / meta.height - 1) < 0.05 ? ' (1:1)' : ''}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right: Settings + action */}
          <div className="flex flex-col gap-5">
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-black/5 space-y-5">
              <h3 className="font-bold flex items-center gap-2">
                <Settings size={18} /> Dönüşüm Ayarları
              </h3>

              {/* Resolution */}
              <div>
                <label className="block text-sm font-bold mb-2 opacity-80">Hedef Çözünürlük</label>
                <div className="grid grid-cols-3 gap-2">
                  {PRESETS.map(p => (
                    <button
                      key={p.value}
                      onClick={() => setTargetRes(p.value)}
                      className={`py-2 rounded-xl text-sm font-bold transition-all ${
                        targetRes === p.value
                          ? 'bg-purple-500/20 text-purple-400 border border-purple-500/40'
                          : 'bg-slate-200 dark:bg-slate-700 opacity-60 hover:opacity-100'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                {currentPreset && (
                  <p className="text-xs opacity-40 mt-1">{currentPreset.w}×{currentPreset.h} piksel</p>
                )}
              </div>

              {/* FPS */}
              <div>
                <label className="block text-sm font-bold mb-2 opacity-80">Kare Hızı (FPS)</label>
                <div className="flex gap-2">
                  {FPS_OPTIONS.map(f => (
                    <button
                      key={f}
                      onClick={() => setTargetFps(f)}
                      className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${
                        targetFps === f
                          ? 'bg-purple-500/20 text-purple-400 border border-purple-500/40'
                          : 'bg-slate-200 dark:bg-slate-700 opacity-60 hover:opacity-100'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quality (CRF) */}
              <div>
                <label className="flex justify-between text-sm font-bold mb-2 opacity-80">
                  <span>Kalite (CRF)</span>
                  <span className="text-purple-400">{crf} — {qualityLabel}</span>
                </label>
                <input
                  type="range" min={15} max={35} step={1}
                  value={crf}
                  onChange={e => setCrf(Number(e.target.value))}
                  className="w-full accent-purple-500"
                />
                <div className="flex justify-between text-xs opacity-40 mt-1">
                  <span>Yüksek Kalite (Büyük)</span>
                  <span>Küçük Boyut</span>
                </div>
              </div>
            </div>

            {/* FFmpeg note */}
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
              ⚡ İlk dönüşümde FFmpeg (~30MB) indirilir. Sonraki dönüşümler hızlıdır.
            </div>

            {/* Progress / action */}
            {status === 'loading' || status === 'converting' ? (
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-purple-400 font-bold flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" /> {progressMsg}
                  </span>
                  <span className="font-mono">{progress}%</span>
                </div>
                <div className="h-3 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    className="bg-gradient-to-r from-purple-500 to-indigo-500 h-full rounded-full"
                  />
                </div>
              </div>
            ) : status === 'error' ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  {error}
                </div>
                <button onClick={reset} className="w-full py-3 bg-slate-200 dark:bg-slate-700 rounded-xl font-bold hover:opacity-80 transition-opacity">
                  Tekrar Dene
                </button>
              </div>
            ) : status === 'done' ? (
              <motion.button
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={downloadOutput}
                className="w-full py-4 bg-green-600 hover:bg-green-500 text-white rounded-xl font-bold flex justify-center items-center gap-2 shadow-lg transition-colors"
              >
                <Download size={20} /> İndir ({outputFilename})
              </motion.button>
            ) : (
              <button
                onClick={convertVideo}
                disabled={!file}
                className="w-full py-4 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl font-bold flex justify-center items-center gap-2 shadow-lg shadow-purple-500/25 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-purple-500/40 transition-all"
              >
                <Settings size={20} /> Dönüştür
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
