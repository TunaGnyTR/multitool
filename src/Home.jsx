import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useGuestLimit } from './GuestLimit';
import {
  Code2, Image as ImageIcon, Languages, Bitcoin,
  FileText, Activity, ChefHat, Search, Edit3, Film, FileBox, MonitorPlay, DownloadCloud,
  Globe, Palette, QrCode, KeyRound, Braces, Ruler, Type, Clock, TrendingUp, Wrench
} from 'lucide-react';
import { getToolSettings } from './AdminPanel';

const USAGE_KEY = 'multitool_usage';
const RECENT_KEY = 'multitool_recent';

// Tools marked as "new" (id-based)
// NEW_TOOLS: araç id'si + ekleme tarihi (timestamp). 30 gün içindekiler "Yeni" gösterilir.
const NEW_TOOL_DATES = {
  'timezone':       new Date('2026-05-01').getTime(),
  'palette':        new Date('2026-05-01').getTime(),
  'qr':             new Date('2026-05-01').getTime(),
  'password':       new Date('2026-05-01').getTime(),
  'json':           new Date('2026-05-01').getTime(),
  'units':          new Date('2026-05-01').getTime(),
  'text-tools':     new Date('2026-05-01').getTime(),
};
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
function isNewTool(id) {
  const added = NEW_TOOL_DATES[id];
  if (!added) return false;
  return Date.now() - added < THIRTY_DAYS;
}

const allTools = [
  // AI Tools
  { id: 'translator',     path: '/translator',        icon: Languages,     title: 'Akıllı Çeviri',         desc: 'Bağlamsal metin çevirisi',          color: 'from-indigo-500 to-purple-500',   category: 'ai' },
  { id: 'code',           path: '/code-converter',    icon: Code2,         title: 'Kod Dönüştürücü',       desc: 'Diller arası kod çevirisi',         color: 'from-blue-500 to-cyan-500',       category: 'ai' },
  { id: 'video-enhancer', path: '/video-enhancer',    icon: MonitorPlay,   title: 'Video İyileştirici',    desc: 'FPS Artırma ve Çözünürlük Değiştir',color: 'from-purple-500 to-indigo-600',   category: 'ai' },

  // Converters
  { id: 'image',          path: '/image-tools',       icon: ImageIcon,     title: 'Gelişmiş Görsel Aracı', desc: 'Filtre, Boyut, Format Dönüşümü',   color: 'from-orange-500 to-red-500',      category: 'converter' },
  { id: 'document',       path: '/document-converter',icon: FileBox,       title: 'Belge Dönüştürücü',     desc: 'PDF, DOCX, XLSX Arası',             color: 'from-amber-500 to-orange-600',    category: 'converter' },
  { id: 'media',          path: '/media-converter',   icon: Film,          title: 'Medya Dönüştürücü',     desc: 'MP4, MP3 Çeviri ve Sıkıştırma',    color: 'from-teal-500 to-emerald-500',    category: 'converter' },
  { id: 'units',          path: '/units',             icon: Ruler,         title: 'Birim Dönüştürücü',     desc: 'Uzunluk, ağırlık, sıcaklık',       color: 'from-sky-500 to-blue-600',        category: 'converter' },

  // Developer
  { id: 'json',           path: '/json',              icon: Braces,        title: 'JSON Formatter',        desc: 'Doğrulama ve biçimlendirme',        color: 'from-amber-400 to-yellow-600',    category: 'dev' },
  { id: 'markdown',       path: '/markdown',          icon: FileText,      title: 'Markdown Editor',       desc: 'Canlı önizlemeli editör',           color: 'from-slate-500 to-slate-700',     category: 'dev' },
  { id: 'text-tools',     path: '/text-tools',        icon: Type,          title: 'Metin Araçları',        desc: 'Büyük/küçük harf, slug, sayım',    color: 'from-rose-500 to-pink-600',       category: 'dev' },
  { id: 'qr',             path: '/qr',                icon: QrCode,        title: 'QR Kod Üretici',        desc: 'Anında QR kod oluştur',             color: 'from-violet-500 to-purple-600',   category: 'dev' },
  { id: 'password',       path: '/password',          icon: KeyRound,      title: 'Şifre Üretici',         desc: 'Güvenli rastgele şifre',            color: 'from-green-500 to-emerald-600',   category: 'dev' },

  // Finance
  { id: 'crypto',         path: '/crypto',            icon: Bitcoin,       title: 'Kripto & Altın Paneli', desc: 'Canlı Borsa ve Döviz',              color: 'from-yellow-400 to-yellow-600',   category: 'finance' },
  { id: 'downloader',     path: '/downloader',        icon: DownloadCloud, title: 'Evrensel İndirici',     desc: 'YouTube, Insta, TikTok İndir',      color: 'from-cyan-500 to-blue-600',       category: 'utility' },

  // Health & Life
  { id: 'health',         path: '/health',            icon: Activity,      title: 'Takviye Takibi',        desc: 'Günlük vitamin planlayıcı',         color: 'from-emerald-500 to-green-600',   category: 'health' },
  { id: 'recipe',         path: '/recipe',            icon: ChefHat,       title: 'Tarif Ölçekleyici',     desc: 'Porsiyon bazlı reçete hesabı',      color: 'from-red-400 to-orange-500',      category: 'health' },

  // Utilities
  { id: 'timezone',       path: '/timezone',          icon: Globe,         title: 'Dünya Saatleri',        desc: 'Canlı saat dilimi takibi',          color: 'from-indigo-400 to-blue-500',     category: 'utility' },
  { id: 'palette',        path: '/palette',           icon: Palette,       title: 'Renk Paleti',           desc: 'Tailwind uyumlu renk üretici',      color: 'from-pink-500 to-rose-500',       category: 'utility' },
];

const CATEGORIES = [
  { id: 'all',       label: 'Tümü',          icon: '✨' },
  { id: 'ai',        label: 'AI Araçları',   icon: '🤖' },
  { id: 'converter', label: 'Dönüştürücüler',icon: '🔄' },
  { id: 'dev',       label: 'Geliştirici',   icon: '💻' },
  { id: 'finance',   label: 'Finans',        icon: '💰' },
  { id: 'health',    label: 'Sağlık',        icon: '🏃' },
  { id: 'utility',   label: 'Araçlar',       icon: '🛠️' },
];

function loadUsage() {
  try { return JSON.parse(localStorage.getItem(USAGE_KEY) || '{}'); } catch { return {}; }
}

function saveUsage(usage) {
  localStorage.setItem(USAGE_KEY, JSON.stringify(usage));
}

export default function Home({ isAdmin }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [recentTools, setRecentTools] = useState([]);
  const [usageMap, setUsageMap] = useState({});
  const [sortBy, setSortBy] = useState('default'); // 'default' | 'popular'
  const [toolSettings, setToolSettings] = useState(() => getToolSettings());
  const { recordUsage } = useGuestLimit();
  const navigate = useNavigate();

  // Admin ayarları değişince yenile
  useEffect(() => {
    const onStorage = () => setToolSettings(getToolSettings());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEY);
      if (saved) setRecentTools(JSON.parse(saved));
    } catch {}
    setUsageMap(loadUsage());
  }, []);

  const handleToolClick = (tool, e) => {
    // Misafir limit kontrolü — izin verilmezse navigasyonu engelle
    const allowed = recordUsage();
    if (!allowed) {
      if (e) e.preventDefault();
      return;
    }

    // Update recent
    const updatedRecent = [tool.id, ...recentTools.filter(id => id !== tool.id)].slice(0, 4);
    setRecentTools(updatedRecent);
    localStorage.setItem(RECENT_KEY, JSON.stringify(updatedRecent));

    // Update usage count
    const usage = loadUsage();
    usage[tool.id] = (usage[tool.id] || 0) + 1;
    saveUsage(usage);
    setUsageMap({ ...usage });
  };

  const filteredTools = allTools
    .filter(tool => {
      // Admin değilse gizli araçları gösterme
      const s = toolSettings[tool.id];
      if (!isAdmin && s?.hidden) return false;

      const matchesSearch = !searchTerm ||
        tool.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tool.desc.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = activeCategory === 'all' || tool.category === activeCategory;
      return matchesSearch && matchesCategory;
    })
    .sort((a, b) => {
      if (sortBy === 'popular') return (usageMap[b.id] || 0) - (usageMap[a.id] || 0);
      return 0;
    });

  const recentToolObjects = recentTools
    .map(id => allTools.find(t => t.id === id))
    .filter(Boolean);

  const totalUsage = Object.values(usageMap).reduce((s, v) => s + v, 0);

  return (
    <div className="space-y-8">
      {/* Hero */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-6">
        <h1 className="text-4xl md:text-6xl font-black mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500">
          Tüm Araçlar Tek Yerde
        </h1>
        <p className="text-lg opacity-70 max-w-2xl mx-auto mb-2">
          Yapay zeka destekli çeviriciler, görsel ve medya editörleri, kurlar ve daha fazlası.
        </p>
        {totalUsage > 0 && (
          <p className="text-sm opacity-40 mb-6">
            Toplam {totalUsage} araç kullanımı kaydedildi
          </p>
        )}

        {/* Search */}
        <div className="max-w-2xl mx-auto relative group">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Search className="w-6 h-6 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
          </div>
          <input
            type="text"
            placeholder="Araç Ara... (Örn: PDF, Altın, Çeviri, QR)"
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setActiveCategory('all'); }}
            className="w-full bg-slate-100 dark:bg-slate-800/80 border-2 border-slate-200 dark:border-slate-700 rounded-full py-4 pl-14 pr-6 text-lg focus:outline-none focus:border-indigo-500 transition-all shadow-xl shadow-indigo-500/5 group-focus-within:shadow-indigo-500/20"
          />
        </div>
      </motion.div>

      {/* Recently used */}
      <AnimatePresence>
        {recentToolObjects.length > 0 && !searchTerm && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <h2 className="text-sm font-bold opacity-50 uppercase tracking-widest mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4" /> Son Kullanılanlar
            </h2>
            <div className="flex flex-wrap gap-3">
              {recentToolObjects.map(tool => (
                <Link
                  key={tool.id}
                  to={tool.path}
                  onClick={(e) => handleToolClick(tool, e)}
                  className="flex items-center gap-2 px-4 py-2 glass-panel rounded-xl border border-slate-800 hover:border-indigo-500 transition-all text-sm font-medium"
                >
                  <div className={`w-6 h-6 rounded-lg bg-gradient-to-br ${tool.color} flex items-center justify-center`}>
                    <tool.icon className="w-3.5 h-3.5 text-white" />
                  </div>
                  {tool.title}
                  {usageMap[tool.id] > 0 && (
                    <span className="text-xs opacity-40 tabular-nums">{usageMap[tool.id]}×</span>
                  )}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Category filter + sort */}
      {!searchTerm && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-wrap gap-2 items-center"
        >
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                activeCategory === cat.id
                  ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40 shadow-sm shadow-indigo-500/20'
                  : 'bg-slate-200/50 dark:bg-slate-800/50 hover:bg-slate-300/50 dark:hover:bg-slate-700/50 border border-transparent'
              }`}
            >
              <span>{cat.icon}</span>
              {cat.label}
            </button>
          ))}

          {/* Sort by popular */}
          <button
            onClick={() => setSortBy(s => s === 'popular' ? 'default' : 'popular')}
            className={`ml-auto flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-all border ${
              sortBy === 'popular'
                ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/40'
                : 'border-transparent bg-slate-200/50 dark:bg-slate-800/50 hover:bg-slate-300/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            Popüler
          </button>
        </motion.div>
      )}

      {/* Tools grid */}
      {filteredTools.length === 0 ? (
        <div className="text-center py-12 opacity-50">
          <h2 className="text-2xl font-bold">Sonuç bulunamadı</h2>
          <p>Farklı bir kelime ile aramayı deneyin.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredTools.map((tool, i) => {
            const useCount = usageMap[tool.id] || 0;
            const isNew = isNewTool(tool.id);
            const ts = toolSettings[tool.id] || {};
            const isMaintenance = ts.maintenance;
            const isHiddenForAdmin = isAdmin && ts.hidden;
            return (
              <motion.div
                key={tool.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.04 }}
              >
                <Link
                  to={isMaintenance && !isAdmin ? '#' : tool.path}
                  onClick={(e) => {
                    if (isMaintenance && !isAdmin) { e.preventDefault(); return; }
                    handleToolClick(tool, e);
                  }}
                  className={`glass-panel p-6 rounded-2xl block transition-all duration-300 border group relative overflow-hidden ${
                    isMaintenance && !isAdmin
                      ? 'border-amber-500/20 opacity-60 cursor-not-allowed'
                      : isHiddenForAdmin
                      ? 'border-red-500/30 opacity-70 hover:-translate-y-1'
                      : 'hover:-translate-y-2 border-slate-800 hover:border-indigo-500'
                  }`}
                >
                  {/* Admin: gizli araç göstergesi */}
                  {isHiddenForAdmin && (
                    <span className="absolute top-3 left-3 bg-red-500/20 text-red-400 border border-red-500/30 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider z-10">
                      Gizli
                    </span>
                  )}

                  {/* Admin edit button */}
                  {isAdmin && (
                    <button
                      className="absolute top-4 right-4 p-2 bg-indigo-500 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity z-20 hover:bg-indigo-600 shadow-md"
                      title="Aracı Düzenle"
                      onClick={(e) => e.preventDefault()}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}

                  {/* Bakım modu badge */}
                  {isMaintenance && (
                    <span className="absolute top-3 right-3 bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-md z-10 flex items-center gap-1">
                      <Wrench className="w-2.5 h-2.5" /> Bakımda
                    </span>
                  )}

                  {/* NEW badge — bakım yoksa göster */}
                  {isNew && !isMaintenance && (
                    <span className="absolute top-3 right-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-md z-10">
                      Yeni
                    </span>
                  )}

                  <div className={`w-12 h-12 rounded-xl mb-4 flex items-center justify-center bg-gradient-to-br ${tool.color} text-white shadow-lg relative z-10`}>
                    <tool.icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold mb-1 relative z-10">{tool.title}</h3>
                  <p className="opacity-70 text-sm relative z-10 mb-3">{tool.desc}</p>

                  {/* Usage count */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs opacity-25 font-medium capitalize">
                      {CATEGORIES.find(c => c.id === tool.category)?.icon}
                    </span>
                    {useCount > 0 && (
                      <span className="flex items-center gap-1 text-xs opacity-40 font-medium">
                        <TrendingUp className="w-3 h-3" />
                        {useCount} kullanım
                      </span>
                    )}
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Stats bar */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="text-center py-4 opacity-30 text-sm"
      >
        {allTools.length} araç • Ücretsiz • Tarayıcı tabanlı • Kayıt gerektirmez
        {totalUsage > 0 && ` • ${totalUsage} toplam kullanım`}
      </motion.div>
    </div>
  );
}
