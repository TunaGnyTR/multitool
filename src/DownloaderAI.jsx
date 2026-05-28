import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download, Link as LinkIcon, X, Copy, Check,
  Zap, ArrowRight, Info, Music, Video, Loader2,
  AlertCircle, FileVideo, FileAudio, RefreshCw, CheckCircle2
} from 'lucide-react';
import { useToast } from './Toast';

function isValidUrl(str) {
  try { const u = new URL(str); return u.protocol === 'http:' || u.protocol === 'https:'; }
  catch { return false; }
}

function detectPlatformKey(url) {
  if (!url) return null;
  try {
    const h = new URL(url).hostname.replace('www.', '');
    if (h.includes('youtube.com') || h.includes('youtu.be')) return 'youtube';
    if (h.includes('instagram.com')) return 'instagram';
    if (h.includes('tiktok.com')) return 'tiktok';
    if (h.includes('twitter.com') || h.includes('x.com')) return 'twitter';
    if (h.includes('facebook.com') || h.includes('fb.watch')) return 'facebook';
    if (h.includes('reddit.com')) return 'reddit';
    if (h.includes('vimeo.com')) return 'vimeo';
    if (h.includes('soundcloud.com')) return 'soundcloud';
    if (h.includes('twitch.tv')) return 'twitch';
    return 'generic';
  } catch { return null; }
}

const PLATFORM_META = {
  youtube:    { name: 'YouTube',    icon: '▶️' },
  instagram:  { name: 'Instagram',  icon: '📸' },
  tiktok:     { name: 'TikTok',     icon: '🎵' },
  twitter:    { name: 'Twitter/X',  icon: '🐦' },
  facebook:   { name: 'Facebook',   icon: '👤' },
  reddit:     { name: 'Reddit',     icon: '🤖' },
  vimeo:      { name: 'Vimeo',      icon: '🎬' },
  soundcloud: { name: 'SoundCloud', icon: '🎧' },
  twitch:     { name: 'Twitch',     icon: '🎮' },
  generic:    { name: 'Web',        icon: '🌐' },
};

const ALL_PLATFORMS = [
  { key: 'youtube',    name: 'YouTube',    icon: '▶️',  color: 'text-red-400' },
  { key: 'instagram',  name: 'Instagram',  icon: '📸',  color: 'text-pink-400' },
  { key: 'tiktok',     name: 'TikTok',     icon: '🎵',  color: 'text-slate-300' },
  { key: 'twitter',    name: 'Twitter/X',  icon: '🐦',  color: 'text-sky-400' },
  { key: 'facebook',   name: 'Facebook',   icon: '👤',  color: 'text-blue-400' },
  { key: 'reddit',     name: 'Reddit',     icon: '🤖',  color: 'text-orange-400' },
  { key: 'vimeo',      name: 'Vimeo',      icon: '🎬',  color: 'text-cyan-400' },
  { key: 'soundcloud', name: 'SoundCloud', icon: '🎧',  color: 'text-orange-300' },
  { key: 'twitch',     name: 'Twitch',     icon: '🎮',  color: 'text-purple-400' },
];

function formatSize(bytes) {
  if (!bytes) return null;
  if (bytes > 1073741824) return (bytes/1073741824).toFixed(1)+' GB';
  if (bytes > 1048576) return (bytes/1048576).toFixed(1)+' MB';
  return (bytes/1024).toFixed(0)+' KB';
}

function formatDuration(sec) {
  if (!sec) return null;
  const h = Math.floor(sec/3600), m = Math.floor((sec%3600)/60), s = sec%60;
  if (h > 0) return h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
  return m+':'+String(s).padStart(2,'0');
}

function DownloadProgress({ label }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="flex flex-col items-center gap-4 py-8"
    >
      <div className="relative w-20 h-20">
        <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
          <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(6,182,212,0.15)" strokeWidth="6" />
          <motion.circle
            cx="40" cy="40" r="34" fill="none" stroke="#06b6d4"
            strokeWidth="6" strokeLinecap="round" strokeDasharray="213.6"
            initial={{ strokeDashoffset: 213.6 }}
            animate={{ strokeDashoffset: [213.6, 53.4, 213.6] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <Download size={22} className="text-cyan-400" />
        </div>
      </div>
      <div className="flex items-end gap-1 h-8">
        {[0,1,2,3,4].map((i) => (
          <motion.div
            key={i}
            className="w-1.5 rounded-full bg-gradient-to-t from-cyan-600 to-blue-400"
            animate={{ height: ['8px','28px','8px'] }}
            transition={{ duration: 0.8, repeat: Infinity, delay: i*0.12, ease: 'easeInOut' }}
          />
        ))}
      </div>
      <div className="text-center">
        <p className="text-cyan-300 font-bold text-sm">{label}</p>
        <p className="text-slate-500 text-xs mt-1">Lütfen bekleyin, bu biraz sürebilir...</p>
      </div>
      <div className="w-48 h-1 bg-slate-800 rounded-full overflow-hidden">
        <motion.div
          className="h-full w-16 bg-gradient-to-r from-transparent via-cyan-400 to-transparent rounded-full"
          animate={{ x: [-64, 192] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
        />
      </div>
    </motion.div>
  );
}

export default function DownloaderAI() {
  const [url, setUrl] = useState('');
  const [analyzedUrl, setAnalyzedUrl] = useState('');
  const [platformKey, setPlatformKey] = useState(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [loading, setLoading] = useState(false);
  const [videoInfo, setVideoInfo] = useState(null);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(null);
  const [downloadDone, setDownloadDone] = useState(null);
  const [serverStatus, setServerStatus] = useState('checking'); // 'checking' | 'online' | 'offline'
  const inputRef = useRef(null);
  const { toast } = useToast();

  // Sunucu sağlık kontrolü — bileşen yüklenince bir kez çalışır
  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/health', { signal: AbortSignal.timeout(4000) })
      .then(r => { if (!cancelled) setServerStatus(r.ok ? 'online' : 'offline'); })
      .catch(() => { if (!cancelled) setServerStatus('offline'); });
    return () => { cancelled = true; };
  }, []);

  const handleUrlChange = useCallback((val) => {
    setUrl(val);
    setVideoInfo(null);
    setError(null);
    setDownloadDone(null);
    setAnalyzedUrl('');
    if (isValidUrl(val)) setPlatformKey(detectPlatformKey(val));
    else setPlatformKey(null);
  }, []);

  const handleAnalyze = async () => {
    const trimmed = url.trim();
    if (!trimmed || !isValidUrl(trimmed)) { toast('Geçerli bir URL girin', 'error'); return; }
    if (serverStatus === 'offline') {
      toast('Sunucu çevrimdışı — önce backend\'i başlatın', 'error', 5000);
      return;
    }
    setLoading(true); setVideoInfo(null); setError(null); setDownloadDone(null);
    setAnalyzedUrl(trimmed);
    try {
      const res = await fetch('/api/info?url='+encodeURIComponent(trimmed));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Hata');
      setVideoInfo(data);
      toast('Video bilgisi alındı!', 'success', 2000);
    } catch (err) {
      // Sunucu bağlantı hatası mı yoksa yt-dlp hatası mı?
      const isNetworkErr = err.message.includes('fetch') || err.message.includes('Failed') || err.message.includes('NetworkError');
      if (isNetworkErr) setServerStatus('offline');
      setError(err.message); setAnalyzedUrl('');
      toast('Hata: '+err.message, 'error', 4000);
    } finally { setLoading(false); }
  };

  const handleDownload = async (formatId, audioOnly = false) => {
    if (!analyzedUrl) { toast('Önce URL analiz edin', 'error'); return; }
    const dlKey = audioOnly ? 'audio' : (formatId || 'best');
    setDownloading(dlKey); setDownloadDone(null);
    try {
      const params = new URLSearchParams({ url: analyzedUrl });
      if (audioOnly) params.set('audio_only', 'true');
      else if (formatId) params.set('format_id', formatId);
      const res = await fetch('/api/download?'+params);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'İndirme hatası');
      setDownloadDone(data);
      toast('Dosya hazır!', 'success', 3000);
      const a = document.createElement('a');
      a.href = data.file; a.download = data.name;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } catch (err) {
      toast('İndirme hatası: '+err.message, 'error', 5000);
    } finally { setDownloading(null); }
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) { handleUrlChange(text.trim()); toast('Link yapıştırıldı!', 'success', 1500); }
    } catch { toast('Pano erişimi reddedildi.', 'error', 2000); }
  };

  const copyUrl = () => {
    if (!url) return;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedUrl(true); setTimeout(() => setCopiedUrl(false), 2000);
      toast('Link kopyalandı!', 'success', 1500);
    });
  };

  const platformMeta = platformKey ? PLATFORM_META[platformKey] : null;
  const videoFormats = videoInfo ? videoInfo.formats.filter(f => f.vcodec && f.vcodec !== 'none') : [];
  const audioFormats = videoInfo ? videoInfo.formats.filter(f => f.vcodec === 'none' && f.acodec && f.acodec !== 'none') : [];
  const isDownloading = downloading !== null;
  const urlChanged = analyzedUrl && url.trim() !== analyzedUrl;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="max-w-4xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl border border-cyan-500/30 overflow-hidden relative">
        <div className="absolute top-0 right-0 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl -z-10 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl -z-10 pointer-events-none" />

        <div className="flex items-center gap-4 mb-6">
          <div className="p-4 bg-cyan-500/20 rounded-2xl">
            <Download size={36} className="text-cyan-400" />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-cyan-100">Evrensel Medya İndirici</h2>
            <p className="opacity-60 mt-1 text-sm">yt-dlp destekli — YouTube, Instagram, TikTok ve 1000+ platform</p>
          </div>
        </div>

        {/* Sunucu durum banner'ı */}
        <AnimatePresence>
          {serverStatus === 'checking' && (
            <motion.div
              initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              className="flex items-center gap-2 mb-4 px-4 py-3 rounded-xl bg-slate-700/50 border border-slate-600 text-slate-400 text-sm"
            >
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              Sunucu bağlantısı kontrol ediliyor...
            </motion.div>
          )}
          {serverStatus === 'offline' && (
            <motion.div
              initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              className="flex flex-col gap-3 mb-4 px-4 py-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-base mb-1">Backend sunucusu çevrimdışı</p>
                  <p className="opacity-80 text-xs leading-relaxed">
                    Evrensel İndirici, arka planda çalışan bir Node.js sunucusuna ihtiyaç duyar.
                    Aşağıdaki adımları takip ederek sunucuyu başlatın:
                  </p>
                </div>
              </div>
              <div className="ml-8 space-y-2 text-xs">
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center shrink-0 font-bold text-[10px]">1</span>
                  <span className="opacity-80">Python ve yt-dlp kurulu olmalı: <code className="bg-red-500/20 px-1.5 py-0.5 rounded font-mono">pip install yt-dlp</code></span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center shrink-0 font-bold text-[10px]">2</span>
                  <span className="opacity-80">Terminalde çalıştırın: <code className="bg-red-500/20 px-1.5 py-0.5 rounded font-mono">npm run server</code></span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center shrink-0 font-bold text-[10px]">3</span>
                  <span className="opacity-80">Sunucu başladıktan sonra bu sayfayı yenileyin</span>
                </div>
              </div>
              <button
                onClick={() => {
                  setServerStatus('checking');
                  fetch('/api/health', { signal: AbortSignal.timeout(4000) })
                    .then(r => setServerStatus(r.ok ? 'online' : 'offline'))
                    .catch(() => setServerStatus('offline'));
                }}
                className="ml-8 self-start flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 transition-colors text-xs font-semibold"
              >
                <RefreshCw size={12} /> Tekrar Dene
              </button>
            </motion.div>
          )}
          {serverStatus === 'online' && (
            <motion.div
              initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="flex items-center gap-2 mb-4 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Sunucu çevrimiçi — indirmeye hazır
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mb-6">
          <div className="relative flex items-center">
            <div className="absolute left-4 flex items-center pointer-events-none z-10">
              {platformMeta ? <span className="text-xl">{platformMeta.icon}</span> : <LinkIcon size={20} className="text-slate-400" />}
            </div>
            <input
              ref={inputRef} type="url" value={url}
              onChange={(e) => handleUrlChange(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
              placeholder="https://youtube.com/watch?v=... veya herhangi bir medya linki"
              className="w-full pl-12 pr-32 py-4 rounded-xl border border-slate-600 bg-slate-900/60 backdrop-blur-sm focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 outline-none text-base transition-all placeholder:text-slate-500"
              autoComplete="off" spellCheck={false}
            />
            <div className="absolute right-2 flex items-center gap-1">
              {url && (
                <>
                  <button onClick={copyUrl} className="p-1.5 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-slate-700" title="Kopyala">
                    {copiedUrl ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                  </button>
                  <button onClick={() => { handleUrlChange(''); inputRef.current?.focus(); }} className="p-1.5 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-slate-700" title="Temizle">
                    <X size={14} />
                  </button>
                </>
              )}
              <button onClick={pasteFromClipboard} className="px-3 py-1.5 text-xs font-bold bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg transition-colors">Yapıştır</button>
            </div>
          </div>
          {platformMeta && url && (
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mt-2 bg-slate-800/60 border border-slate-700">
              <span>{platformMeta.icon}</span>
              <span className="text-slate-300">{platformMeta.name} tespit edildi</span>
              <span className="text-green-400">✓</span>
            </motion.div>
          )}
          {urlChanged && (
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 mt-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-400">
              <RefreshCw size={12} />
              <span>URL değişti — yeni linki analiz etmek için butona tıklayın</span>
            </motion.div>
          )}
        </div>

        <button
          onClick={handleAnalyze}
          disabled={!url.trim() || !isValidUrl(url) || loading || isDownloading}
          className="w-full flex items-center justify-center gap-3 py-4 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-2xl font-bold text-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-xl shadow-cyan-500/20 hover:shadow-cyan-500/30 mb-6"
        >
          {loading ? (
            <><Loader2 size={22} className="animate-spin" />Video bilgisi alınıyor...</>
          ) : (
            <><Zap size={22} />{videoInfo ? 'Yeniden Analiz Et' : 'Analiz Et ve İndir'}<ArrowRight size={20} /></>
          )}
        </button>

        <AnimatePresence>
          {error && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="flex items-start gap-3 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl mb-4 text-red-400">
              <AlertCircle size={20} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">Hata oluştu</p>
                <p className="text-xs mt-1 opacity-80">{error}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isDownloading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="mb-4 p-6 bg-slate-800/60 border border-cyan-500/20 rounded-2xl">
              <DownloadProgress label={
                downloading === 'audio' ? 'MP3 indiriliyor ve dönüştürülüyor...' :
                downloading === 'best' ? 'En iyi kalite video indiriliyor...' :
                'Format indiriliyor...'
              } />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {downloadDone && !isDownloading && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/30 rounded-2xl mb-4">
              <CheckCircle2 size={20} className="text-green-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-green-400 font-bold text-sm">İndirme tamamlandı!</p>
                <p className="text-slate-400 text-xs truncate mt-0.5">{downloadDone.name}</p>
              </div>
              <a href={downloadDone.file} download={downloadDone.name}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded-xl text-xs font-bold transition-colors shrink-0">
                <Download size={12} />Tekrar İndir
              </a>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {videoInfo && !isDownloading && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <div className="flex gap-4 p-4 bg-slate-800/60 border border-slate-700 rounded-2xl mb-5">
                {videoInfo.thumbnail && (
                  <img src={videoInfo.thumbnail} alt="thumbnail"
                    className="w-28 h-16 object-cover rounded-xl shrink-0"
                    onError={(e) => { e.target.style.display='none'; }} />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-white text-sm leading-tight line-clamp-2">{videoInfo.title}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400 flex-wrap">
                    {videoInfo.uploader && <span>👤 {videoInfo.uploader}</span>}
                    {videoInfo.duration && <span>⏱ {formatDuration(videoInfo.duration)}</span>}
                    {videoInfo.platform && <span>🌐 {videoInfo.platform}</span>}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-5">
                <button onClick={() => handleDownload(null, false)} disabled={isDownloading}
                  className="flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl font-bold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  <FileVideo size={16} />En İyi Video (MP4)
                </button>
                <button onClick={() => handleDownload(null, true)} disabled={isDownloading}
                  className="flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white rounded-xl font-bold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  <FileAudio size={16} />Sadece Ses (MP3)
                </button>
              </div>

              {videoFormats.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs text-slate-500 uppercase tracking-widest font-bold mb-2 flex items-center gap-2">
                    <Video size={12} /> Video Formatları
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {videoFormats.slice(0,8).map((f) => (
                      <motion.button key={f.format_id}
                        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                        onClick={() => handleDownload(f.format_id)} disabled={isDownloading}
                        className="flex items-center gap-3 p-3 rounded-xl border border-slate-700 bg-slate-800/60 hover:border-cyan-500/50 hover:bg-slate-700/60 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                        <div className="w-8 h-8 rounded-lg bg-cyan-500/20 flex items-center justify-center shrink-0">
                          {downloading === f.format_id
                            ? <Loader2 size={14} className="animate-spin text-cyan-400" />
                            : <Download size={14} className="text-cyan-400" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">{f.resolution || f.format_id}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-400 uppercase">{f.ext}</span>
                          </div>
                          <p className="text-[10px] text-slate-500 truncate">{f.note || f.format_id}{f.filesize ? ' • '+formatSize(f.filesize) : ''}</p>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              {audioFormats.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs text-slate-500 uppercase tracking-widest font-bold mb-2 flex items-center gap-2">
                    <Music size={12} /> Ses Formatları
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {audioFormats.slice(0,4).map((f) => (
                      <motion.button key={f.format_id}
                        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                        onClick={() => handleDownload(f.format_id)} disabled={isDownloading}
                        className="flex items-center gap-3 p-3 rounded-xl border border-slate-700 bg-slate-800/60 hover:border-purple-500/50 hover:bg-slate-700/60 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                        <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center shrink-0">
                          {downloading === f.format_id
                            ? <Loader2 size={14} className="animate-spin text-purple-400" />
                            : <Music size={14} className="text-purple-400" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">{f.ext.toUpperCase()}</span>
                            {f.acodec && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-400">{f.acodec}</span>}
                          </div>
                          <p className="text-[10px] text-slate-500 truncate">{f.note || f.format_id}{f.filesize ? ' • '+formatSize(f.filesize) : ''}</p>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 p-3 bg-slate-800/40 border border-slate-700/50 rounded-xl text-xs text-slate-500 mt-4">
                <Info size={14} className="shrink-0 mt-0.5 text-slate-600" />
                <p>Dosyalar sunucuya indirilir ve tarayıcınıza aktarılır. Büyük dosyalar için lütfen bekleyin.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {!videoInfo && !loading && (
          <div className="mt-2">
            <p className="text-xs text-slate-600 text-center mb-3 uppercase tracking-widest font-bold">Desteklenen Platformlar</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {ALL_PLATFORMS.map((p) => (
                <span key={p.key} className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-slate-800/60 border border-slate-700 ${p.color}`}>
                  {p.icon} {p.name}
                </span>
              ))}
              <span className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-slate-800/60 border border-slate-700 text-slate-400">🌐 1000+ platform</span>
            </div>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-center gap-2 text-xs text-slate-700">
          <span>yt-dlp v2026 destekli</span>
          <span>•</span>
          <span>Verileriniz bu uygulama tarafından kaydedilmez</span>
        </div>
      </div>
    </motion.div>
  );
}
