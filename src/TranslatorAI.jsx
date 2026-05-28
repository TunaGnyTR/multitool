import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowRightLeft, Copy, Check, Mic, FileText, UploadCloud, X, LayoutTemplate, Volume2, Loader2, AlertCircle, History, Trash2, ChevronDown, Languages } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from './Toast';

// Translation engines

async function translateWithGoogle(text, from, to) {
  const sl = from === 'auto' ? 'auto' : from;
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${to}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Google API hatası');
  const data = await res.json();
  const translated = data[0]?.map(item => item?.[0] || '').join('') || '';
  if (!translated) throw new Error('Boş yanıt');
  return translated;
}

async function translateWithMyMemory(text, from, to) {
  const sl = from === 'auto' ? 'tr' : from;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sl}|${to}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('MyMemory API hatası');
  const data = await res.json();
  if (data.responseStatus !== 200) throw new Error(data.responseDetails || 'MyMemory hatası');
  const result = data.responseData?.translatedText;
  if (!result || result === text) throw new Error('Çeviri başarısız');
  return result;
}

async function translateWithLibreTranslate(text, from, to) {
  const instances = [
    'https://libretranslate.com',
    'https://translate.argosopentech.com',
    'https://libretranslate.de',
  ];
  const sl = from === 'auto' ? 'auto' : from;
  for (const base of instances) {
    try {
      const res = await fetch(`${base}/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: text, source: sl, target: to, format: 'text' }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data.translatedText) return data.translatedText;
    } catch {}
  }
  throw new Error('LibreTranslate erişilemedi');
}

// Lingva Translate — açık kaynak, ücretsiz, Google Translate proxy
async function translateWithLingva(text, from, to) {
  const instances = [
    'https://lingva.ml',
    'https://lingva.thedaviddelta.com',
    'https://translate.plausibility.cloud',
  ];
  const sl = from === 'auto' ? 'auto' : from;
  for (const base of instances) {
    try {
      const res = await fetch(
        `${base}/api/v1/${sl}/${to}/${encodeURIComponent(text)}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (!res.ok) continue;
      const data = await res.json();
      if (data.translation) return data.translation;
    } catch {}
  }
  throw new Error('Lingva erişilemedi');
}

// MyMemory — günlük 5000 kelime ücretsiz limit
// Google Translate (resmi olmayan public endpoint) — en hızlı, ilk denenir
// Lingva — Google Translate açık kaynak proxy
// LibreTranslate — tamamen bağımsız, yavaş olabilir
// MyMemory — son çare

async function smartTranslate(text, from, to) {
  const engines = [
    { name: 'Google',         fn: () => translateWithGoogle(text, from, to) },
    { name: 'Lingva',         fn: () => translateWithLingva(text, from, to) },
    { name: 'MyMemory',       fn: () => translateWithMyMemory(text, from, to) },
    { name: 'LibreTranslate', fn: () => translateWithLibreTranslate(text, from, to) },
  ];
  let lastError;
  for (const engine of engines) {
    try {
      const result = await engine.fn();
      return { text: result, engine: engine.name };
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError || new Error('Tüm çeviri servisleri başarısız');
}

// Language list
const LANGUAGES = [
  { code: 'auto', name: 'Dili algıla' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'en', name: 'İngilizce' },
  { code: 'ru', name: 'Rusça' },
  { code: 'es', name: 'İspanyolca' },
  { code: 'de', name: 'Almanca' },
  { code: 'fr', name: 'Fransızca' },
  { code: 'it', name: 'İtalyanca' },
  { code: 'zh', name: 'Çince' },
  { code: 'ja', name: 'Japonca' },
  { code: 'ko', name: 'Korece' },
  { code: 'ar', name: 'Arapça' },
  { code: 'pt', name: 'Portekizce' },
  { code: 'hi', name: 'Hintçe' },
  { code: 'nl', name: 'Hollandaca' },
  { code: 'pl', name: 'Lehçe' },
  { code: 'sv', name: 'İsveççe' },
  { code: 'uk', name: 'Ukraynaca' },
  { code: 'el', name: 'Yunanca' },
  { code: 'ro', name: 'Romence' },
  { code: 'cs', name: 'Çekçe' },
  { code: 'hu', name: 'Macarca' },
  { code: 'fi', name: 'Fince' },
  { code: 'da', name: 'Danca' },
  { code: 'no', name: 'Norveççe' },
];

// Düzeltilmiş speech recognition dil kodu haritası
const SR_LANG_MAP = {
  auto: 'tr-TR', tr: 'tr-TR', en: 'en-US', ru: 'ru-RU', es: 'es-ES',
  de: 'de-DE', fr: 'fr-FR', it: 'it-IT', zh: 'zh-CN', ja: 'ja-JP',
  ko: 'ko-KR', ar: 'ar-SA', pt: 'pt-PT', hi: 'hi-IN', nl: 'nl-NL',
  pl: 'pl-PL', sv: 'sv-SE', uk: 'uk-UA', el: 'el-GR', ro: 'ro-RO',
  cs: 'cs-CZ', hu: 'hu-HU', fi: 'fi-FI', da: 'da-DK', no: 'nb-NO',
};

// TTS dil kodu haritası
const TTS_LANG_MAP = {
  zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', ar: 'ar-SA', hi: 'hi-IN',
  tr: 'tr-TR', ru: 'ru-RU', uk: 'uk-UA', el: 'el-GR', cs: 'cs-CZ',
  hu: 'hu-HU', fi: 'fi-FI', da: 'da-DK', no: 'nb-NO',
};

const CHAR_LIMIT = 5000;
const HISTORY_KEY = 'translator_history';

export default function TranslatorAI() {
  const [sourceText, setSourceText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('en');
  const [isTranslating, setIsTranslating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [engineUsed, setEngineUsed] = useState('');
  const [error, setError] = useState('');
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch { return []; }
  });
  const [showHistory, setShowHistory] = useState(false);
  const [mode, setMode] = useState('text');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isListening, setIsListening] = useState(false);

  const fileInputRef = useRef(null);
  const debounceRef = useRef(null);
  const { toast } = useToast();
  const recognitionRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }, [history]);

  // Speech recognition — düzeltilmiş dil kodu haritası
  useEffect(() => {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = SR_LANG_MAP[sourceLang] || 'tr-TR';
    rec.onresult = (e) => {
      let t = '';
      for (let i = e.resultIndex; i < e.results.length; i++) t += e.results[i][0].transcript;
      setSourceText(t);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
  }, [sourceLang]);

  useEffect(() => {
    if (isListening) {
      setSourceText('');
      recognitionRef.current?.start();
    } else {
      recognitionRef.current?.stop();
    }
    return () => recognitionRef.current?.stop();
  }, [isListening]);

  const doTranslate = useCallback(async (text, from, to) => {
    if (!text.trim() || text.length > CHAR_LIMIT) return;
    setIsTranslating(true);
    setError('');
    try {
      const { text: result, engine } = await smartTranslate(text, from, to);
      setTranslatedText(result);
      setEngineUsed(engine);
      const entry = {
        id: Date.now(),
        source: text.slice(0, 80) + (text.length > 80 ? '…' : ''),
        result: result.slice(0, 80) + (result.length > 80 ? '…' : ''),
        from,
        to,
        time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      };
      setHistory(prev => [entry, ...prev.filter(h => h.source !== entry.source)].slice(0, 20));
    } catch (e) {
      setError('Çeviri başarısız: ' + (e.message || 'Bilinmeyen hata'));
      setTranslatedText('');
    } finally {
      setIsTranslating(false);
    }
  }, []);

  useEffect(() => {
    if (mode !== 'text') return;
    clearTimeout(debounceRef.current);
    if (!sourceText.trim()) { setTranslatedText(''); setError(''); return; }
    debounceRef.current = setTimeout(() => doTranslate(sourceText, sourceLang, targetLang), 600);
    return () => clearTimeout(debounceRef.current);
  }, [sourceText, sourceLang, targetLang, mode, doTranslate]);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setSelectedFile(file);
    setMode('document');
  };

  const handleFileTranslate = async () => {
    if (!selectedFile) return;
    setIsTranslating(true);
    setError('');
    try {
      const text = await selectedFile.text();
      const { text: result, engine } = await smartTranslate(text.slice(0, 3000), sourceLang, targetLang);
      setTranslatedText(result);
      setEngineUsed(engine);
    } catch (e) {
      setError('Dosya çevirisi başarısız: ' + e.message);
    } finally {
      setIsTranslating(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast('Çeviri kopyalandı! 📋', 'success', 2000);
  };

  const speakText = () => {
    if (!translatedText || !window.speechSynthesis) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const utt = new SpeechSynthesisUtterance(translatedText);
    utt.lang = TTS_LANG_MAP[targetLang] || `${targetLang}-${targetLang.toUpperCase()}`;
    utt.onend = () => setIsSpeaking(false);
    utt.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utt);
  };

  const swapLanguages = () => {
    const newSrc = sourceLang === 'auto' ? 'en' : sourceLang;
    setSourceLang(targetLang);
    setTargetLang(newSrc);
    if (translatedText) {
      setSourceText(translatedText);
      setTranslatedText('');
    }
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  };

  const charPercent = Math.min((sourceText.length / CHAR_LIMIT) * 100, 100);
  const charColor = charPercent > 90 ? 'bg-red-500' : charPercent > 70 ? 'bg-amber-500' : 'bg-indigo-500';
  const langName = (code) => LANGUAGES.find(l => l.code === code)?.name || code;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-5xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-indigo-500/20 rounded-2xl">
              <Languages size={40} className="text-indigo-400" />
            </div>
            <div>
              <h2 className="text-3xl font-bold neon-text text-indigo-100">Akıllı Çeviri</h2>
              <p className="opacity-70 mt-1">Otomatik motor seçimi ile bağlamsal metin çevirisi.</p>
            </div>
          </div>

          {/* Mode tabs + history */}
          <div className="flex gap-2 flex-wrap">
            {[
              { id: 'text', icon: LayoutTemplate, label: 'Metin' },
              { id: 'document', icon: FileText, label: 'Doküman' },
            ].map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                onClick={() => { setMode(id); setSelectedFile(null); setTranslatedText(''); setError(''); }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm transition-all ${
                  mode === id
                    ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40'
                    : 'bg-slate-200 dark:bg-slate-700 opacity-70 hover:opacity-100'
                }`}
              >
                <Icon className="w-4 h-4" /> {label}
              </button>
            ))}

            <button
              onClick={() => setShowHistory(v => !v)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm transition-all ${
                showHistory
                  ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40'
                  : 'bg-slate-200 dark:bg-slate-700 opacity-70 hover:opacity-100'
              }`}
            >
              <History className="w-4 h-4" />
              Geçmiş
              {history.length > 0 && (
                <span className="bg-indigo-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {history.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Main panel */}
        <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">

          {/* Language bar */}
          <div className="flex flex-col sm:flex-row items-stretch border-b border-slate-200 dark:border-slate-700 bg-slate-100/50 dark:bg-slate-800/50">
            {/* Source lang */}
            <div className="flex-1 relative flex items-center">
              <select
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value)}
                className="w-full bg-transparent font-semibold py-3 pl-4 pr-10 focus:outline-none cursor-pointer appearance-none dark:[&>option]:bg-slate-800 text-sm"
              >
                {LANGUAGES.map(l => <option key={`src-${l.code}`} value={l.code}>{l.name}</option>)}
              </select>
              <ChevronDown size={16} className="absolute right-3 opacity-40 pointer-events-none" />
            </div>

            {/* Swap button */}
            <button
              onClick={swapLanguages}
              className="flex items-center justify-center px-5 py-3 border-x border-slate-200 dark:border-slate-700 text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 transition-colors"
              title="Dilleri Değiştir"
            >
              <ArrowRightLeft className="w-5 h-5" />
            </button>

            {/* Target lang */}
            <div className="flex-1 relative flex items-center">
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="w-full bg-transparent font-semibold py-3 pl-4 pr-10 focus:outline-none cursor-pointer appearance-none dark:[&>option]:bg-slate-800 text-sm"
              >
                {LANGUAGES.filter(l => l.code !== 'auto').map(l => (
                  <option key={`trg-${l.code}`} value={l.code}>{l.name}</option>
                ))}
              </select>
              <ChevronDown size={16} className="absolute right-3 opacity-40 pointer-events-none" />
            </div>
          </div>

          {/* Editor area */}
          <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-700 min-h-[300px]">

            {/* Source */}
            <div className="relative flex flex-col p-5 bg-white/50 dark:bg-slate-800/30">
              {mode === 'text' ? (
                <>
                  <textarea
                    value={sourceText}
                    onChange={(e) => {
                      if (e.target.value.length <= CHAR_LIMIT) setSourceText(e.target.value);
                    }}
                    placeholder="Çevrilecek metni girin..."
                    className="w-full flex-1 bg-transparent resize-none focus:outline-none text-lg text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-normal leading-relaxed min-h-[200px]"
                  />
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/50">
                    <div className="flex items-center justify-between mb-2">
                      <button
                        onClick={() => setIsListening(!isListening)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                          isListening
                            ? 'bg-red-500/10 text-red-400 border border-red-500/30 animate-pulse'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10'
                        }`}
                        title="Sesle Yaz"
                      >
                        <Mic className="w-4 h-4" />
                        {isListening ? 'Dinleniyor...' : 'Sesle Yaz'}
                      </button>
                      <span className={`text-xs font-medium tabular-nums ${sourceText.length > CHAR_LIMIT * 0.9 ? 'text-red-500' : 'text-slate-400'}`}>
                        {sourceText.length.toLocaleString()} / {CHAR_LIMIT.toLocaleString()}
                      </span>
                    </div>
                    {/* Animasyonlu karakter sayacı */}
                    <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${charColor}`}
                        animate={{ width: `${charPercent}%` }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div
                  className="flex-1 flex flex-col items-center justify-center p-6 text-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 cursor-pointer hover:bg-indigo-500/5 hover:border-indigo-500/40 transition-all m-2"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    type="file"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept=".pdf,.doc,.docx,.txt,.md"
                  />
                  {!selectedFile ? (
                    <>
                      <div className="p-4 bg-indigo-500/10 rounded-2xl mb-4 text-indigo-400">
                        <UploadCloud className="w-8 h-8" />
                      </div>
                      <p className="font-semibold mb-1">Dosya Seçin</p>
                      <p className="text-sm opacity-50">.txt, .md, .docx, .pdf</p>
                      <p className="text-xs opacity-30 mt-2">Maks. 3000 karakter çevrilir</p>
                    </>
                  ) : (
                    <div className="flex items-center gap-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 w-full max-w-xs">
                      <FileText className="w-8 h-8 text-indigo-400 shrink-0" />
                      <div className="overflow-hidden text-left flex-1">
                        <p className="font-medium truncate text-sm">{selectedFile.name}</p>
                        <p className="text-xs opacity-50">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); setSelectedFile(null); setTranslatedText(''); }}
                        className="text-slate-400 hover:text-red-400 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Output */}
            <div className="relative flex flex-col p-5 bg-slate-50/50 dark:bg-slate-900/30">
              <div className="flex-1 relative">
                {isTranslating ? (
                  <div className="flex flex-col items-center justify-center h-full min-h-[160px] gap-3">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                    >
                      <Loader2 className="w-8 h-8 text-indigo-400" />
                    </motion.div>
                    <p className="text-sm opacity-50">Çevriliyor...</p>
                  </div>
                ) : error ? (
                  <div className="flex items-start gap-2 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm mt-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                ) : (
                  <textarea
                    readOnly
                    value={translatedText}
                    placeholder="Çeviri burada görünecek..."
                    className="w-full h-full bg-transparent resize-none focus:outline-none text-lg text-slate-800 dark:text-slate-100 placeholder:text-slate-400/50 font-normal leading-relaxed min-h-[200px]"
                  />
                )}
              </div>

              {translatedText && !isTranslating && (
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
                  {/* Engine badge — daha görünür */}
                  <div className="flex items-center gap-2">
                    {engineUsed && (
                      <span className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-medium">
                        ✓ {engineUsed}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {mode === 'text' && (
                      <button
                        onClick={speakText}
                        className={`p-2 rounded-xl transition-all ${
                          isSpeaking
                            ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 animate-pulse'
                            : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-indigo-400'
                        }`}
                        title="Sesli Oku"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    )}
                    <button
                      onClick={copyToClipboard}
                      className="p-2 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-indigo-400 rounded-xl transition-all"
                      title="Kopyala"
                    >
                      {copied ? <Check className="w-5 h-5 text-green-500" /> : <Copy className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Doküman çevir butonu */}
              {mode === 'document' && selectedFile && !translatedText && !isTranslating && (
                <div className="mt-4 flex justify-center">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleFileTranslate}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/20"
                  >
                    <ArrowRightLeft className="w-4 h-4" /> Dosyayı Çevir
                  </motion.button>
                </div>
              )}

              {/* Doküman çeviri sonrası yeniden çevir */}
              {mode === 'document' && translatedText && !isTranslating && (
                <div className="mt-3 flex justify-center">
                  <button
                    onClick={handleFileTranslate}
                    className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" /> Yeniden Çevir
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* History panel */}
        <AnimatePresence>
          {showHistory && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-700/50 bg-slate-100/50 dark:bg-slate-800/50">
                  <h3 className="text-sm font-bold opacity-60 uppercase tracking-widest flex items-center gap-2">
                    <History className="w-4 h-4" /> Çeviri Geçmişi ({history.length})
                  </h3>
                  {history.length > 0 && (
                    <button
                      onClick={clearHistory}
                      className="flex items-center gap-1 text-xs text-red-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Temizle
                    </button>
                  )}
                </div>

                {history.length === 0 ? (
                  <div className="py-10 text-center opacity-40 text-sm">Henüz çeviri yapılmadı.</div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-700/50 max-h-96 overflow-y-auto">
                    {history.map(h => (
                      <button
                        key={h.id}
                        onClick={() => {
                          setSourceLang(h.from);
                          setTargetLang(h.to);
                          setSourceText(h.source.replace(/…$/, ''));
                          setMode('text');
                          setShowHistory(false);
                        }}
                        className="w-full text-left px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors"
                      >
                        <div className="flex items-center gap-2 text-xs opacity-40 mb-1">
                          <span>{langName(h.from)}</span>
                          <ArrowRightLeft className="w-3 h-3" />
                          <span>{langName(h.to)}</span>
                          {h.time && <span className="ml-auto">{h.time}</span>}
                        </div>
                        <p className="text-sm truncate text-slate-700 dark:text-slate-300">{h.source}</p>
                        <p className="text-sm truncate text-indigo-500 dark:text-indigo-400">{h.result}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </motion.div>
  );
}