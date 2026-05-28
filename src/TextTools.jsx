import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Type, Copy, Check, Trash2 } from 'lucide-react';

const transforms = [
  { id: 'upper', label: 'BÜYÜK HARF', fn: (t) => t.toUpperCase() },
  { id: 'lower', label: 'küçük harf', fn: (t) => t.toLowerCase() },
  { id: 'title', label: 'Başlık Formatı', fn: (t) => t.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()) },
  { id: 'sentence', label: 'Cümle formatı', fn: (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() },
  { id: 'camel', label: 'camelCase', fn: (t) => t.toLowerCase().replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase()) },
  { id: 'pascal', label: 'PascalCase', fn: (t) => t.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).replace(/\s+/g, '') },
  { id: 'snake', label: 'snake_case', fn: (t) => t.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '') },
  { id: 'kebab', label: 'kebab-case', fn: (t) => t.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') },
  { id: 'slug', label: 'url-slug', fn: (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-') },
  { id: 'reverse', label: 'esreT', fn: (t) => t.split('').reverse().join('') },
  { id: 'trim', label: 'Boşluk Temizle', fn: (t) => t.replace(/\s+/g, ' ').trim() },
  { id: 'removelines', label: 'Boş Satır Sil', fn: (t) => t.split('\n').filter(l => l.trim()).join('\n') },
  { id: 'sortlines', label: 'Satırları Sırala', fn: (t) => t.split('\n').sort().join('\n') },
  { id: 'uniquelines', label: 'Tekrarları Sil', fn: (t) => [...new Set(t.split('\n'))].join('\n') },
];

function getStats(text) {
  if (!text) return { chars: 0, charsNoSpace: 0, words: 0, lines: 0, sentences: 0, paragraphs: 0 };
  return {
    chars: text.length,
    charsNoSpace: text.replace(/\s/g, '').length,
    words: text.trim() ? text.trim().split(/\s+/).length : 0,
    lines: text.split('\n').length,
    sentences: text.split(/[.!?]+/).filter(s => s.trim()).length,
    paragraphs: text.split(/\n\s*\n/).filter(p => p.trim()).length,
  };
}

export default function TextTools() {
  const [text, setText] = useState('');
  const [output, setOutput] = useState('');
  const [activeTransform, setActiveTransform] = useState(null);
  const [copied, setCopied] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseInsensitive, setCaseInsensitive] = useState(false);
  const [useRegex, setUseRegex] = useState(false);

  const stats = getStats(text);
  const outputStats = getStats(output);

  const applyTransform = (t) => {
    setActiveTransform(t.id);
    setOutput(t.fn(text));
  };

  const applyFindReplace = () => {
    if (!findText) return;
    try {
      if (useRegex) {
        const flags = caseInsensitive ? 'gi' : 'g';
        const re = new RegExp(findText, flags);
        setOutput(text.replace(re, replaceText));
      } else if (caseInsensitive) {
        const flags = 'gi';
        const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(escaped, flags);
        setOutput(text.replace(re, replaceText));
      } else {
        setOutput(text.split(findText).join(replaceText));
      }
      setActiveTransform('findreplace');
    } catch {
      setOutput('Geçersiz regex ifadesi.');
    }
  };

  const copy = (val) => {
    navigator.clipboard.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const useOutput = () => {
    setText(output);
    setOutput('');
    setActiveTransform(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-6xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="p-4 bg-rose-500/20 rounded-2xl">
            <Type size={40} className="text-rose-400" />
          </div>
          <div>
            <h2 className="text-3xl font-bold neon-text text-rose-100">Metin Araçları</h2>
            <p className="opacity-70 mt-1">Büyük/küçük harf, slug, kelime sayısı ve daha fazlası.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold opacity-70">Girdi Metni</label>
              <button
                onClick={() => { setText(''); setOutput(''); setActiveTransform(null); }}
                className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
              >
                <Trash2 size={12} /> Temizle
              </button>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Metninizi buraya yazın veya yapıştırın..."
              rows={10}
              className="w-full bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-4 outline-none focus:border-rose-500 transition-colors resize-none text-sm leading-relaxed"
            />

            {/* Stats */}
            {text && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="grid grid-cols-3 gap-2"
              >
                {[
                  { label: 'Karakter', value: stats.chars },
                  { label: 'Boşluksuz', value: stats.charsNoSpace },
                  { label: 'Kelime', value: stats.words },
                  { label: 'Satır', value: stats.lines },
                  { label: 'Cümle', value: stats.sentences },
                  { label: 'Paragraf', value: stats.paragraphs },
                ].map(s => (
                  <div key={s.label} className="bg-black/5 dark:bg-white/5 rounded-xl p-2.5 text-center">
                    <p className="text-lg font-black">{s.value}</p>
                    <p className="text-xs opacity-50">{s.label}</p>
                  </div>
                ))}
              </motion.div>
            )}

            {/* Find & Replace */}
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
              <p className="text-sm font-bold opacity-70">Bul & Değiştir</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                  placeholder={useRegex ? 'Regex ifadesi...' : 'Bul...'}
                  className="flex-1 bg-transparent border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-rose-500 transition-colors font-mono"
                />
                <input
                  type="text"
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                  placeholder="Değiştir..."
                  className="flex-1 bg-transparent border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-rose-500 transition-colors"
                />
                <button
                  onClick={applyFindReplace}
                  disabled={!text || !findText}
                  className="px-3 py-2 bg-rose-500/20 text-rose-400 rounded-lg text-sm font-bold hover:bg-rose-500/30 transition-colors disabled:opacity-40"
                >
                  Uygula
                </button>
              </div>
              {/* Options */}
              <div className="flex gap-4 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={caseInsensitive}
                    onChange={e => setCaseInsensitive(e.target.checked)}
                    className="accent-rose-500 w-3.5 h-3.5"
                  />
                  <span className="opacity-70">Büyük/küçük harf duyarsız</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={useRegex}
                    onChange={e => setUseRegex(e.target.checked)}
                    className="accent-rose-500 w-3.5 h-3.5"
                  />
                  <span className="opacity-70 font-mono">Regex</span>
                </label>
              </div>
            </div>
          </div>

          {/* Transforms + Output */}
          <div className="space-y-4">
            {/* Transform buttons */}
            <div>
              <label className="text-sm font-bold opacity-70 block mb-3">Dönüşümler</label>
              <div className="flex flex-wrap gap-2">
                {transforms.map(t => (
                  <button
                    key={t.id}
                    onClick={() => applyTransform(t)}
                    disabled={!text}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-40 ${
                      activeTransform === t.id
                        ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                        : 'bg-slate-200 dark:bg-slate-700 hover:opacity-80'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Output */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-bold opacity-70">Çıktı</label>
                <div className="flex gap-2">
                  {output && (
                    <>
                      <button
                        onClick={useOutput}
                        className="text-xs text-sky-400 hover:text-sky-300 transition-colors font-medium"
                      >
                        ← Girdiye Taşı
                      </button>
                      <button
                        onClick={() => copy(output)}
                        className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition-colors"
                      >
                        {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
                        Kopyala
                      </button>
                    </>
                  )}
                </div>
              </div>
              <textarea
                value={output}
                readOnly
                placeholder="Dönüşüm sonucu burada görünecek..."
                rows={10}
                className="w-full bg-transparent border-2 border-rose-500/30 rounded-xl p-4 outline-none resize-none text-sm leading-relaxed text-rose-300"
              />
              {output && (
                <div className="flex gap-4 mt-2 text-xs opacity-40">
                  <span>{outputStats.chars} karakter</span>
                  <span>{outputStats.words} kelime</span>
                  <span>{outputStats.lines} satır</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}