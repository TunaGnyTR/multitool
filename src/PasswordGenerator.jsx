import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { KeyRound, Copy, Check, RefreshCw, Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useToast } from './Toast';

const CHARS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?',
};

function getStrength(password) {
  if (!password) return { score: 0, label: '', color: '' };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (password.length >= 16) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 2) return { score, label: 'Zayıf', color: 'bg-red-500', text: 'text-red-400', icon: ShieldAlert };
  if (score <= 4) return { score, label: 'Orta', color: 'bg-yellow-500', text: 'text-yellow-400', icon: Shield };
  if (score <= 6) return { score, label: 'Güçlü', color: 'bg-green-500', text: 'text-green-400', icon: ShieldCheck };
  return { score, label: 'Çok Güçlü', color: 'bg-emerald-500', text: 'text-emerald-400', icon: ShieldCheck };
}

export default function PasswordGenerator() {
  const [length, setLength] = useState(16);
  const [options, setOptions] = useState({
    upper: true,
    lower: true,
    numbers: true,
    symbols: true,
  });
  const [password, setPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState([]);
  const { toast } = useToast();

  // Kriptografik güvenli rastgele sayı üretici
  const cryptoRandom = (max) => {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % max;
  };

  const generate = useCallback(() => {
    let charset = '';
    if (options.upper) charset += CHARS.upper;
    if (options.lower) charset += CHARS.lower;
    if (options.numbers) charset += CHARS.numbers;
    if (options.symbols) charset += CHARS.symbols;

    if (!charset) return;

    // Her seçili gruptan en az 1 karakter garantile (crypto.getRandomValues ile)
    const required = [];
    if (options.upper) required.push(CHARS.upper[cryptoRandom(CHARS.upper.length)]);
    if (options.lower) required.push(CHARS.lower[cryptoRandom(CHARS.lower.length)]);
    if (options.numbers) required.push(CHARS.numbers[cryptoRandom(CHARS.numbers.length)]);
    if (options.symbols) required.push(CHARS.symbols[cryptoRandom(CHARS.symbols.length)]);

    let result = '';
    for (let i = required.length; i < length; i++) {
      result += charset[cryptoRandom(charset.length)];
    }

    // Fisher-Yates shuffle — crypto.getRandomValues ile
    const combined = (required.join('') + result).split('');
    for (let i = combined.length - 1; i > 0; i--) {
      const j = cryptoRandom(i + 1);
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }

    const newPass = combined.join('');
    setPassword(newPass);
    setHistory(prev => [newPass, ...prev].slice(0, 5));
  }, [length, options]);

  const copy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast('Şifre kopyalandı! 📋', 'success', 2000);
  };

  const strength = getStrength(password);
  const StrengthIcon = strength.icon || Shield;

  const toggleOption = (key) => {
    const newOpts = { ...options, [key]: !options[key] };
    const anyOn = Object.values(newOpts).some(Boolean);
    if (!anyOn) return; // at least one must be on
    setOptions(newOpts);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-2xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        <div className="flex items-center gap-4 mb-8">
          <div className="p-4 bg-green-500/20 rounded-2xl">
            <KeyRound size={40} className="text-green-400" />
          </div>
          <div>
            <h2 className="text-3xl font-bold neon-text text-green-100">Şifre Üretici</h2>
            <p className="opacity-70 mt-1">Güvenli ve rastgele şifreler oluşturun.</p>
          </div>
        </div>

        {/* Password display */}
        <div className="relative mb-6">
          <div className="bg-black/20 dark:bg-black/40 border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 pr-24 min-h-[72px] flex items-center">
            <span className="font-mono text-xl break-all leading-relaxed tracking-wider select-all">
              {password || <span className="opacity-30 text-base">Şifre üretmek için butona tıklayın</span>}
            </span>
          </div>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex gap-2">
            <button
              onClick={() => copy(password)}
              disabled={!password}
              className="p-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors disabled:opacity-40"
              title="Kopyala"
            >
              {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
            </button>
            <button
              onClick={generate}
              className="p-2.5 rounded-xl bg-green-500/20 text-green-400 hover:bg-green-500/30 transition-colors"
              title="Yenile"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>

        {/* Strength bar */}
        {password && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium opacity-70">Güç</span>
              <span className={`text-sm font-bold flex items-center gap-1.5 ${strength.text}`}>
                <StrengthIcon size={14} />
                {strength.label}
              </span>
            </div>
            <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(strength.score / 7) * 100}%` }}
                className={`h-full rounded-full ${strength.color}`}
              />
            </div>
          </motion.div>
        )}

        {/* Length slider */}
        <div className="mb-6">
          <label className="block text-sm font-bold mb-2 opacity-80">
            Uzunluk: <span className="text-green-400">{length} karakter</span>
          </label>
          <input
            type="range"
            min={6}
            max={64}
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
            className="w-full accent-green-500"
          />
          <div className="flex justify-between text-xs opacity-40 mt-1">
            <span>6</span><span>64</span>
          </div>
        </div>

        {/* Options */}
        <div className="grid grid-cols-2 gap-3 mb-8">
          {[
            { key: 'upper', label: 'Büyük Harf', example: 'A-Z' },
            { key: 'lower', label: 'Küçük Harf', example: 'a-z' },
            { key: 'numbers', label: 'Rakamlar', example: '0-9' },
            { key: 'symbols', label: 'Semboller', example: '!@#$' },
          ].map(({ key, label, example }) => (
            <button
              key={key}
              onClick={() => toggleOption(key)}
              className={`flex items-center justify-between p-3 rounded-xl border-2 transition-all text-left ${
                options[key]
                  ? 'border-green-500 bg-green-500/10 text-green-400'
                  : 'border-slate-300 dark:border-slate-700 opacity-50'
              }`}
            >
              <span className="font-semibold text-sm">{label}</span>
              <span className="font-mono text-xs opacity-60">{example}</span>
            </button>
          ))}
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={generate}
          className="w-full py-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-bold text-lg flex items-center justify-center gap-2 shadow-lg shadow-green-500/20"
        >
          <KeyRound size={20} /> Şifre Üret
        </motion.button>

        {/* History */}
        <AnimatePresence>
          {history.length > 1 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-6 overflow-hidden"
            >
              <p className="text-sm font-bold opacity-50 mb-3">Son Üretilenler</p>
              <div className="space-y-2">
                {history.slice(1).map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between bg-black/5 dark:bg-white/5 rounded-xl px-4 py-2 group"
                  >
                    <span className="font-mono text-sm opacity-60 truncate flex-1">{p}</span>
                    <button
                      onClick={() => copy(p)}
                      className="ml-3 p-1.5 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-slate-200"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}