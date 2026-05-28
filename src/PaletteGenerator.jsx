import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Palette, Copy, Check, RefreshCw, Download, AlertTriangle, CheckCircle, Bookmark, BookmarkCheck, Trash2 } from 'lucide-react';

const SAVED_PALETTES_KEY = 'multitool_saved_palettes';

// ─── Color math helpers ───────────────────────────────────────────────────────

function hexToHSL(hex) {
  let r = 0, g = 0, b = 0;
  if (hex.length === 4) {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else if (hex.length === 7) {
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  }
  r /= 255; g /= 255; b /= 255;
  const cmin = Math.min(r, g, b), cmax = Math.max(r, g, b), delta = cmax - cmin;
  let h = 0, s = 0, l = (cmax + cmin) / 2;
  if (delta !== 0) {
    if (cmax === r) h = ((g - b) / delta) % 6;
    else if (cmax === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
    s = delta / (1 - Math.abs(2 * l - 1));
  }
  return { h, s: +(s * 100).toFixed(1), l: +(l * 100).toFixed(1) };
}

function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60)       { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else              { r = c; g = 0; b = x; }
  const toHex = v => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { r, g, b };
}

// WCAG relative luminance
function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hex1, hex2) {
  const l1 = luminance(hex1);
  const l2 = luminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return +((lighter + 0.05) / (darker + 0.05)).toFixed(2);
}

function wcagLevel(ratio) {
  if (ratio >= 7)   return { level: 'AAA', color: 'text-green-400', icon: 'AAA' };
  if (ratio >= 4.5) return { level: 'AA',  color: 'text-green-400', icon: 'AA' };
  if (ratio >= 3)   return { level: 'AA Large', color: 'text-amber-400', icon: 'AA+' };
  return { level: 'Fail', color: 'text-red-400', icon: '✗' };
}

// ─── Scheme generators ────────────────────────────────────────────────────────

function generateTints(hex) {
  if (!/^#[0-9A-F]{6}$/i.test(hex) && !/^#[0-9A-F]{3}$/i.test(hex)) return [];
  const { h, s } = hexToHSL(hex);
  return [95, 85, 75, 65, 50, 40, 30, 20, 10].map((l, i) => ({
    id: i, hex: hslToHex(h, s, l), label: `${(i + 1) * 100}`, isDark: l < 50,
  }));
}

function generateScheme(hex, type) {
  if (!/^#[0-9A-F]{6}$/i.test(hex) && !/^#[0-9A-F]{3}$/i.test(hex)) return [];
  const { h, s, l } = hexToHSL(hex);
  const mk = (hue, sat = s, lig = l) => hslToHex((hue + 360) % 360, Math.min(sat, 100), Math.max(10, Math.min(90, lig)));

  if (type === 'complementary') {
    return [
      { hex, label: 'Ana' },
      { hex: mk(h + 30), label: 'Analog +' },
      { hex: mk(h - 30), label: 'Analog -' },
      { hex: mk(h + 180), label: 'Tamamlayıcı' },
      { hex: mk(h + 210), label: 'Tamamlayıcı +' },
    ];
  }
  if (type === 'triadic') {
    return [
      { hex, label: 'Ana' },
      { hex: mk(h + 120), label: 'Triadik 2' },
      { hex: mk(h + 240), label: 'Triadik 3' },
      { hex: mk(h, s, l > 50 ? l - 20 : l + 20), label: 'Koyu Ton' },
      { hex: mk(h, s * 0.4, 90), label: 'Açık Ton' },
    ];
  }
  if (type === 'analogous') {
    return [-40, -20, 0, 20, 40].map((offset, i) => ({
      hex: mk(h + offset),
      label: offset === 0 ? 'Ana' : `${offset > 0 ? '+' : ''}${offset}°`,
    }));
  }
  if (type === 'monochromatic') {
    return [90, 75, 60, l, 35, 20, 8].map((lig, i) => ({
      hex: mk(h, s, lig),
      label: `${Math.round(lig)}%`,
    }));
  }
  return [];
}

// ─── CSS Export ───────────────────────────────────────────────────────────────

function exportCSS(palette, baseColor) {
  const vars = palette.map(c => `  --color-${c.label.toLowerCase().replace(/\s+/g, '-')}: ${c.hex};`).join('\n');
  return `:root {\n  /* Generated from ${baseColor} */\n${vars}\n}`;
}

function exportTailwind(palette) {
  const obj = palette.map(c => `    '${c.label}': '${c.hex}',`).join('\n');
  return `// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n        brand: {\n${obj}\n        },\n      },\n    },\n  },\n};`;
}

// ─── Component ───────────────────────────────────────────────────────────────

const SCHEME_TABS = [
  { id: 'tints',          label: 'Tonlar' },
  { id: 'complementary',  label: 'Tamamlayıcı' },
  { id: 'analogous',      label: 'Analog' },
  { id: 'triadic',        label: 'Triadik' },
  { id: 'monochromatic',  label: 'Monokromatik' },
];

export default function PaletteGenerator({ theme }) {
  const [baseColor, setBaseColor] = useState('#6366f1');
  const [scheme, setScheme] = useState('tints');
  const [palette, setPalette] = useState([]);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [showExport, setShowExport] = useState(false);
  const [exportType, setExportType] = useState('css');
  const [exportCopied, setExportCopied] = useState(false);
  const [wcagBg, setWcagBg] = useState('#ffffff');
  const [savedPalettes, setSavedPalettes] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SAVED_PALETTES_KEY) || '[]'); } catch { return []; }
  });
  const [showSaved, setShowSaved] = useState(false);

  const savePalette = () => {
    if (!palette.length) return;
    const entry = {
      id: Date.now(),
      baseColor,
      scheme,
      palette,
      savedAt: new Date().toLocaleDateString('tr-TR'),
    };
    const updated = [entry, ...savedPalettes].slice(0, 10);
    setSavedPalettes(updated);
    localStorage.setItem(SAVED_PALETTES_KEY, JSON.stringify(updated));
  };

  const deleteSavedPalette = (id) => {
    const updated = savedPalettes.filter(p => p.id !== id);
    setSavedPalettes(updated);
    localStorage.setItem(SAVED_PALETTES_KEY, JSON.stringify(updated));
  };

  const loadSavedPalette = (entry) => {
    setBaseColor(entry.baseColor);
    setScheme(entry.scheme);
    setPalette(entry.palette);
    setShowSaved(false);
  };

  const isSaved = savedPalettes.some(p => p.baseColor === baseColor && p.scheme === scheme);

  const generatePalette = useCallback((color, schemeType) => {
    if (schemeType === 'tints') {
      setPalette(generateTints(color));
    } else {
      setPalette(generateScheme(color, schemeType));
    }
  }, []);

  useEffect(() => {
    generatePalette(baseColor, scheme);
  }, [baseColor, scheme, generatePalette]);

  const handleCopy = (hex, index) => {
    navigator.clipboard.writeText(hex);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 1500);
  };

  const randomColor = () => {
    setBaseColor('#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'));
  };

  const exportCode = exportType === 'css' ? exportCSS(palette, baseColor) : exportTailwind(palette);

  const copyExport = () => {
    navigator.clipboard.writeText(exportCode);
    setExportCopied(true);
    setTimeout(() => setExportCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="max-w-5xl mx-auto p-6 mt-10"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-pink-500/20 rounded-2xl">
              <Palette size={40} className="text-pink-500" />
            </div>
            <div>
              <h2 className={`text-3xl font-bold ${theme === 'space' ? 'neon-text text-purple-100' : ''}`}>
                Renk Paleti Jeneratörü
              </h2>
              <p className="opacity-70 mt-1">Tailwind uyumlu renk şemaları ve WCAG kontrast analizi.</p>
            </div>
          </div>

          {/* Save / Saved palettes buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={savePalette}
              disabled={!palette.length}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold transition-colors disabled:opacity-40 ${
                isSaved
                  ? 'bg-pink-500/20 text-pink-400 border border-pink-500/40'
                  : 'bg-slate-200 dark:bg-slate-700 hover:bg-pink-500/20 hover:text-pink-400'
              }`}
              aria-label="Paleti kaydet"
            >
              {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
              {isSaved ? 'Kaydedildi' : 'Kaydet'}
            </button>
            <button
              onClick={() => setShowSaved(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold transition-colors ${
                showSaved
                  ? 'bg-pink-500/20 text-pink-400 border border-pink-500/40'
                  : 'bg-slate-200 dark:bg-slate-700 hover:opacity-80'
              }`}
            >
              <Bookmark size={15} />
              Kaydedilenler {savedPalettes.length > 0 && <span className="bg-pink-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">{savedPalettes.length}</span>}
            </button>
          </div>

          {/* Color picker */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <div
                className="w-12 h-12 rounded-full shadow-inner border-2 border-white/20 absolute left-2 top-2 pointer-events-none"
                style={{ backgroundColor: baseColor }}
              />
              <input
                type="color"
                value={baseColor}
                onChange={e => setBaseColor(e.target.value)}
                className="w-16 h-16 opacity-0 cursor-pointer"
              />
            </div>
            <input
              type="text"
              value={baseColor}
              onChange={e => setBaseColor(e.target.value)}
              className="bg-transparent border-b-2 border-slate-300 dark:border-slate-700 outline-none uppercase font-mono w-24 text-xl"
              maxLength={7}
            />
            <button
              onClick={randomColor}
              className="p-3 bg-slate-200 dark:bg-slate-700 rounded-xl hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
              title="Rastgele Renk"
            >
              <RefreshCw size={22} />
            </button>
            <button
              onClick={() => setShowExport(v => !v)}
              className={`p-3 rounded-xl transition-colors ${showExport ? 'bg-pink-500/20 text-pink-400' : 'bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600'}`}
              title="CSS / Tailwind Dışa Aktar"
            >
              <Download size={22} />
            </button>
          </div>
        </div>

        {/* Scheme tabs */}
        <div className="flex flex-wrap gap-2">
          {SCHEME_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setScheme(tab.id)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                scheme === tab.id
                  ? 'bg-pink-500/20 text-pink-400 border border-pink-500/40'
                  : 'bg-slate-200 dark:bg-slate-700 opacity-70 hover:opacity-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Palette display */}
        <div className={`grid gap-2 rounded-2xl overflow-hidden shadow-lg border border-slate-200 dark:border-slate-800 ${
          scheme === 'tints' ? 'grid-cols-9 h-48' : 'grid-cols-5 h-48'
        }`}>
          {palette.map((color, index) => {
            const cr = contrastRatio(color.hex, '#ffffff');
            const crDark = contrastRatio(color.hex, '#000000');
            const best = cr >= crDark ? { bg: '#ffffff', ratio: cr } : { bg: '#000000', ratio: crDark };
            const wl = wcagLevel(best.ratio);
            return (
              <motion.div
                key={index}
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: index * 0.04 }}
                onClick={() => handleCopy(color.hex, index)}
                className="group relative cursor-pointer flex flex-col justify-end p-2 transition-all hover:flex-[1.5]"
                style={{ backgroundColor: color.hex }}
              >
                <div className={`flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity absolute inset-0 ${color.isDark !== false && luminance(color.hex) < 0.18 ? 'text-white' : 'text-slate-900'}`}>
                  {copiedIndex === index ? <Check size={28} /> : <Copy size={28} />}
                </div>
                <div className={`text-center font-mono text-xs font-bold z-10 ${luminance(color.hex) < 0.18 ? 'text-white/90' : 'text-slate-900/90'}`}>
                  <div className="hidden group-hover:block text-[10px] mb-0.5 opacity-70">{wl.icon}</div>
                  {color.label}
                  <br />
                  <span className="text-[10px] font-normal opacity-70 uppercase">{color.hex}</span>
                </div>
              </motion.div>
            );
          })}
        </div>

        <p className="text-center text-sm opacity-50">Kopyalamak için rengin üzerine tıklayın.</p>

        {/* WCAG Contrast checker */}
        <div className="bg-slate-100 dark:bg-slate-800/60 rounded-2xl p-5">
          <h3 className="font-bold mb-4 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-400" /> WCAG Kontrast Analizi
          </h3>
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center mb-4">
            <div className="flex items-center gap-3">
              <label className="text-sm opacity-70">Arka Plan:</label>
              <input type="color" value={wcagBg} onChange={e => setWcagBg(e.target.value)} className="w-8 h-8 rounded cursor-pointer border-0" />
              <span className="font-mono text-sm">{wcagBg}</span>
            </div>
            <div className="flex gap-2">
              {['#ffffff', '#000000', '#1e293b', '#f8fafc'].map(bg => (
                <button key={bg} onClick={() => setWcagBg(bg)} className="w-7 h-7 rounded-lg border-2 border-white/20 shadow" style={{ backgroundColor: bg }} title={bg} />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {palette.map((color, i) => {
              const ratio = contrastRatio(color.hex, wcagBg);
              const wl = wcagLevel(ratio);
              return (
                <div key={i} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                  <div className="h-10 flex items-center justify-center font-bold text-sm" style={{ backgroundColor: wcagBg, color: color.hex }}>
                    Aa
                  </div>
                  <div className="p-2 text-center">
                    <div className="text-xs font-mono opacity-60">{color.hex}</div>
                    <div className={`text-xs font-bold mt-0.5 ${wl.color}`}>{wl.level}</div>
                    <div className="text-xs opacity-50">{ratio}:1</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Export panel */}
        <AnimatePresence>
          {showExport && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-slate-100 dark:bg-slate-800/60 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold flex items-center gap-2">
                    <Download size={18} /> Dışa Aktar
                  </h3>
                  <div className="flex gap-2">
                    {['css', 'tailwind'].map(t => (
                      <button
                        key={t}
                        onClick={() => setExportType(t)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${exportType === t ? 'bg-pink-500/20 text-pink-400' : 'bg-slate-200 dark:bg-slate-700 opacity-70'}`}
                      >
                        {t === 'css' ? 'CSS Variables' : 'Tailwind Config'}
                      </button>
                    ))}
                    <button
                      onClick={copyExport}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-pink-500/20 text-pink-400 rounded-lg text-sm font-semibold hover:bg-pink-500/30 transition-colors"
                    >
                      {exportCopied ? <Check size={14} /> : <Copy size={14} />}
                      {exportCopied ? 'Kopyalandı!' : 'Kopyala'}
                    </button>
                  </div>
                </div>
                <pre className="text-xs font-mono bg-slate-900 text-slate-300 rounded-xl p-4 overflow-x-auto whitespace-pre">
                  {exportCode}
                </pre>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Saved palettes panel */}
        <AnimatePresence>
          {showSaved && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="border border-pink-500/20 rounded-2xl p-5 bg-pink-500/5"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold opacity-70 uppercase tracking-widest flex items-center gap-2">
                  <Bookmark size={14} /> Kaydedilen Paletler ({savedPalettes.length})
                </h3>
              </div>
              {savedPalettes.length === 0 ? (
                <p className="text-sm opacity-50 text-center py-4">Henüz kaydedilen palet yok.</p>
              ) : (
                <div className="space-y-3">
                  {savedPalettes.map(entry => (
                    <div key={entry.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/40 border border-slate-700/50">
                      <div className="flex gap-1 shrink-0">
                        {entry.palette.slice(0, 5).map((c, i) => (
                          <div key={i} className="w-6 h-6 rounded-md" style={{ backgroundColor: c.hex }} title={c.hex} />
                        ))}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold truncate">{entry.baseColor} — {entry.scheme}</p>
                        <p className="text-xs opacity-40">{entry.savedAt}</p>
                      </div>
                      <button
                        onClick={() => loadSavedPalette(entry)}
                        className="text-xs px-2 py-1 bg-pink-500/20 text-pink-400 rounded-lg hover:bg-pink-500/30 transition-colors font-bold shrink-0"
                      >
                        Yükle
                      </button>
                      <button
                        onClick={() => deleteSavedPalette(entry.id)}
                        className="p-1 text-slate-500 hover:text-red-400 transition-colors shrink-0"
                        aria-label="Paleti sil"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}