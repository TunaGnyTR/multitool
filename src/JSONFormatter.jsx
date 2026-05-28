import React, { useState, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Braces, Copy, Check, Trash2, AlertCircle, CheckCircle2, Minimize2, Maximize2, Eye, EyeOff } from 'lucide-react';

// ─── JSON Syntax Highlighter ──────────────────────────────────────────────────

function highlightJSON(json) {
  if (!json) return '';
  // Escape HTML first
  const escaped = json
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return escaped.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      let cls = 'text-amber-400'; // number
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          cls = 'text-sky-300 font-semibold'; // key
        } else {
          cls = 'text-green-400'; // string value
        }
      } else if (/true|false/.test(match)) {
        cls = 'text-purple-400 font-semibold'; // boolean
      } else if (/null/.test(match)) {
        cls = 'text-red-400 font-semibold'; // null
      }
      return `<span class="${cls}">${match}</span>`;
    }
  );
}

function JSONHighlightView({ json }) {
  const lines = useMemo(() => {
    if (!json) return [];
    return json.split('\n');
  }, [json]);

  return (
    <div className="flex h-full overflow-auto font-mono text-sm leading-6">
      {/* Line numbers */}
      <div className="select-none text-right pr-3 text-slate-600 border-r border-slate-700 min-w-[3rem] pt-4 pb-4 shrink-0">
        {lines.map((_, i) => (
          <div key={i} className="px-2 leading-6">{i + 1}</div>
        ))}
      </div>
      {/* Highlighted code */}
      <pre className="flex-1 p-4 overflow-x-auto whitespace-pre text-slate-300">
        {lines.map((line, i) => (
          <div
            key={i}
            dangerouslySetInnerHTML={{ __html: highlightJSON(line) || '\u00a0' }}
          />
        ))}
      </pre>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

const MAX_JSON_SIZE_MB = 1; // 1 MB üstü uyarı, 5 MB üstü engelle

export default function JSONFormatter() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [isValid, setIsValid] = useState(null);
  const [copied, setCopied] = useState(false);
  const [indent, setIndent] = useState(2);
  const [highlight, setHighlight] = useState(true);
  const [sizeWarning, setSizeWarning] = useState('');

  const format = useCallback((text, spaces) => {
    if (!text.trim()) {
      setOutput('');
      setError('');
      setIsValid(null);
      return;
    }
    try {
      const parsed = JSON.parse(text);
      setOutput(JSON.stringify(parsed, null, spaces));
      setError('');
      setIsValid(true);
    } catch (e) {
      setError(e.message);
      setIsValid(false);
      setOutput('');
    }
  }, []);

  const minify = () => {
    if (!input.trim()) return;
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed));
      setError('');
      setIsValid(true);
    } catch (e) {
      setError(e.message);
      setIsValid(false);
    }
  };

  const handleInput = (val) => {
    setInput(val);
    const sizeMB = new Blob([val]).size / (1024 * 1024);
    if (sizeMB > 5) {
      setSizeWarning(`JSON çok büyük (${sizeMB.toFixed(1)} MB). İşlem tarayıcıyı dondurabilir. Maksimum 5 MB önerilir.`);
      setOutput('');
      setError('');
      setIsValid(null);
      return;
    } else if (sizeMB > MAX_JSON_SIZE_MB) {
      setSizeWarning(`Büyük JSON (${sizeMB.toFixed(1)} MB) — işlem yavaş olabilir.`);
    } else {
      setSizeWarning('');
    }
    format(val, indent);
  };

  const handleIndentChange = (val) => {
    setIndent(val);
    format(input, val);
  };

  const copy = () => {
    navigator.clipboard.writeText(output || input);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const clear = () => {
    setInput('');
    setOutput('');
    setError('');
    setIsValid(null);
  };

  const loadSample = () => {
    const sample = {
      name: 'MultiTool',
      version: '1.0.0',
      active: true,
      score: 9.8,
      tags: null,
      features: ['JSON Formatter', 'QR Generator', 'Translator'],
      settings: {
        theme: 'dark',
        language: 'tr',
        autoSave: true,
      },
      stats: {
        users: 1024,
        tools: 18,
      },
    };
    const text = JSON.stringify(sample);
    setInput(text);
    format(text, indent);
  };

  // Stats
  const stats = useMemo(() => {
    if (!isValid || !output) return null;
    try {
      const parsed = JSON.parse(input);
      const keys = JSON.stringify(parsed).match(/"[^"]+"\s*:/g)?.length || 0;
      const depth = (str) => {
        let max = 0, cur = 0;
        for (const c of str) {
          if (c === '{' || c === '[') { cur++; max = Math.max(max, cur); }
          else if (c === '}' || c === ']') cur--;
        }
        return max;
      };
      return { keys, depth: depth(input), lines: output.split('\n').length };
    } catch { return null; }
  }, [isValid, output, input]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-6xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-amber-500/20 rounded-2xl">
              <Braces size={40} className="text-amber-400" />
            </div>
            <div>
              <h2 className="text-3xl font-bold neon-text text-amber-100">JSON Formatter</h2>
              <p className="opacity-70 mt-1">JSON doğrulama, biçimlendirme ve sözdizimi renklendirme.</p>
            </div>
          </div>

          {isValid !== null && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm ${
                isValid
                  ? 'bg-green-500/10 text-green-400 border border-green-500/30'
                  : 'bg-red-500/10 text-red-400 border border-red-500/30'
              }`}
            >
              {isValid ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              {isValid ? 'Geçerli JSON' : 'Geçersiz JSON'}
            </motion.div>
          )}
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium opacity-70">Girinti:</label>
            {[2, 4].map(n => (
              <button
                key={n}
                onClick={() => handleIndentChange(n)}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${
                  indent === n
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                    : 'bg-slate-200 dark:bg-slate-700 hover:opacity-80'
                }`}
              >
                {n} boşluk
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {/* Highlight toggle */}
            <button
              onClick={() => setHighlight(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                highlight
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  : 'bg-slate-200 dark:bg-slate-700 opacity-60 hover:opacity-100'
              }`}
              title="Sözdizimi Renklendirme"
            >
              {highlight ? <Eye size={14} /> : <EyeOff size={14} />}
              Renk
            </button>
            <button
              onClick={loadSample}
              className="px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-200 dark:bg-slate-700 hover:opacity-80 transition-opacity"
            >
              Örnek Yükle
            </button>
            <button
              onClick={minify}
              disabled={!input.trim() || !isValid}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-200 dark:bg-slate-700 hover:opacity-80 transition-opacity disabled:opacity-40"
            >
              <Minimize2 size={14} /> Sıkıştır
            </button>
            <button
              onClick={() => format(input, indent)}
              disabled={!input.trim()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 transition-colors disabled:opacity-40"
            >
              <Maximize2 size={14} /> Biçimlendir
            </button>
            <button
              onClick={copy}
              disabled={!output && !input}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-200 dark:bg-slate-700 hover:opacity-80 transition-opacity disabled:opacity-40"
            >
              {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
              {copied ? 'Kopyalandı' : 'Kopyala'}
            </button>
            <button
              onClick={clear}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors"
            >
              <Trash2 size={14} /> Temizle
            </button>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-mono flex items-start gap-2"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}

        {/* Editor panels */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Input */}
          {/* Size warning */}
          {sizeWarning && (
            <div className="col-span-2 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-sm mb-2">
              <span>⚠️</span>
              <span>{sizeWarning}</span>
            </div>
          )}

          <div className="flex flex-col rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700">
            <div className="px-4 py-2.5 bg-slate-200 dark:bg-slate-800 text-sm font-bold flex items-center justify-between border-b border-slate-300 dark:border-slate-700 shrink-0">
              <span>Girdi (Ham JSON)</span>
              <span className="text-xs opacity-40 font-normal tabular-nums">{input.length} karakter</span>
            </div>
            <textarea
              value={input}
              onChange={(e) => handleInput(e.target.value)}
              placeholder={'{\n  "key": "value"\n}'}
              spellCheck={false}
              className="flex-1 w-full p-4 bg-transparent outline-none resize-none font-mono text-sm leading-relaxed min-h-[400px] text-slate-800 dark:text-slate-200"
            />
          </div>

          {/* Output */}
          <div className="flex flex-col rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950">
            <div className="px-4 py-2.5 bg-slate-900 text-sm font-bold flex items-center justify-between border-b border-slate-700 shrink-0">
              <span className="text-slate-300">Çıktı (Biçimlendirilmiş)</span>
              <span className="text-xs opacity-40 font-normal tabular-nums">{output.split('\n').length} satır</span>
            </div>
            {highlight && output ? (
              <div className="flex-1 min-h-[400px] overflow-auto">
                <JSONHighlightView json={output} />
              </div>
            ) : (
              <textarea
                value={output}
                readOnly
                placeholder="Biçimlendirilmiş JSON burada görünecek..."
                spellCheck={false}
                className="flex-1 w-full p-4 bg-transparent outline-none resize-none font-mono text-sm leading-relaxed min-h-[400px] text-green-400"
              />
            )}
          </div>
        </div>

        {/* Stats */}
        {stats && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-4 flex flex-wrap gap-4 text-xs opacity-50"
          >
            <span>Ham: {input.length} karakter</span>
            <span>•</span>
            <span>Biçimlendirilmiş: {output.length} karakter</span>
            <span>•</span>
            <span>Anahtar sayısı: ~{stats.keys}</span>
            <span>•</span>
            <span>Derinlik: {stats.depth}</span>
            <span>•</span>
            <span>{stats.lines} satır</span>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}