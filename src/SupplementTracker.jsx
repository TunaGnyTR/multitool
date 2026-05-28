import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, Beaker, Scale, CheckCircle2, Circle, RotateCcw, Info, Download } from 'lucide-react';

const SUPPLEMENT_DEFS = [
  {
    key: 'creatine',
    name: 'Kreatin Monohidrat',
    icon: '💪',
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    calc: (w) => ({
      main: `${5}g / gün (İdame)`,
      sub: `İlk 5 gün yükleme: ${(w * 0.3).toFixed(1)}g / gün`,
      dose: 5,
    }),
    info: 'Kas gücü ve hacmini artırır. Kreatin fosfat depolarını doldurur.',
  },
  {
    key: 'protein',
    name: 'Günlük Protein',
    icon: '🥩',
    color: 'text-orange-400',
    bg: 'bg-orange-500/10',
    calc: (w) => ({
      main: `${(w * 1.6).toFixed(0)}g – ${(w * 2.2).toFixed(0)}g / gün`,
      sub: 'Kas kütlesi kazanımı için önerilen aralık.',
      dose: Math.round(w * 1.8),
    }),
    info: 'Kas onarımı ve büyümesi için temel yapı taşı.',
  },
  {
    key: 'bcaa',
    name: 'BCAA / EAA',
    icon: '⚡',
    color: 'text-green-400',
    bg: 'bg-green-500/10',
    calc: (w) => ({
      main: `${(w * 0.2).toFixed(1)}g / antrenman`,
      sub: 'Antrenman esnasında veya hemen öncesinde.',
      dose: parseFloat((w * 0.2).toFixed(1)),
    }),
    info: 'Kas yıkımını önler, toparlanmayı hızlandırır.',
  },
  {
    key: 'vitaminD',
    name: 'Vitamin D3',
    icon: '☀️',
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/10',
    calc: (w) => ({
      main: '2000 – 4000 IU / gün',
      sub: 'Güneş ışığı yetersizse daha yüksek doz gerekebilir.',
      dose: 2000,
    }),
    info: 'Kemik sağlığı, bağışıklık sistemi ve hormon üretimi için kritik.',
  },
  {
    key: 'omega3',
    name: 'Omega-3 (EPA+DHA)',
    icon: '🐟',
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/10',
    calc: (w) => ({
      main: '1000 – 3000 mg / gün',
      sub: 'EPA+DHA toplamı. Yemekle birlikte alın.',
      dose: 2000,
    }),
    info: 'Kalp sağlığı, beyin fonksiyonu ve iltihaplanma azaltma.',
  },
  {
    key: 'magnesium',
    name: 'Magnezyum',
    icon: '🧲',
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    calc: (w) => ({
      main: `${Math.round(w * 5)}mg / gün`,
      sub: 'Gece yatmadan önce alınması önerilir.',
      dose: Math.round(w * 5),
    }),
    info: 'Kas gevşemesi, uyku kalitesi ve 300+ enzim reaksiyonu.',
  },
  {
    key: 'zinc',
    name: 'Çinko',
    icon: '🔩',
    color: 'text-slate-400',
    bg: 'bg-slate-500/10',
    calc: (w) => ({
      main: '15 – 30 mg / gün',
      sub: 'Aç karnına alınmaması önerilir.',
      dose: 20,
    }),
    info: 'Testosteron üretimi, bağışıklık ve yara iyileşmesi.',
  },
  {
    key: 'caffeine',
    name: 'Kafein',
    icon: '☕',
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    calc: (w) => ({
      main: `${(w * 3).toFixed(0)} – ${(w * 6).toFixed(0)} mg / gün`,
      sub: 'Antrenman 30-60 dk öncesi. Öğleden sonra kaçının.',
      dose: Math.round(w * 4),
    }),
    info: 'Performans, odaklanma ve yağ yakımını artırır.',
  },
  {
    key: 'water',
    name: 'Günlük Su',
    icon: '💧',
    color: 'text-sky-400',
    bg: 'bg-sky-500/10',
    calc: (w) => ({
      main: `${(w * 0.04).toFixed(1)} L / minimum`,
      sub: 'Fiziksel aktivitede +0.5–1L ekleyin.',
      dose: parseFloat((w * 0.04).toFixed(1)),
    }),
    info: 'Tüm metabolik süreçler için temel. Dehidrasyon performansı %10+ düşürür.',
  },
];

const TODAY = new Date().toISOString().split('T')[0];

export default function SupplementTracker() {
  const [weight, setWeight] = useState('');
  const [results, setResults] = useState(null);
  const [log, setLog] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`multitool_suplog_${TODAY}`) || '{}'); } catch { return {}; }
  });
  const [activeInfo, setActiveInfo] = useState(null);

  const calculateDose = (e) => {
    e.preventDefault();
    const w = parseFloat(weight);
    if (!w || w <= 0 || w > 300) return;
    const r = {};
    SUPPLEMENT_DEFS.forEach(s => { r[s.key] = s.calc(w); });
    setResults(r);
  };

  const toggleLog = (key) => {
    const updated = { ...log, [key]: !log[key] };
    setLog(updated);
    localStorage.setItem(`multitool_suplog_${TODAY}`, JSON.stringify(updated));
  };

  const resetLog = () => {
    setLog({});
    localStorage.removeItem(`multitool_suplog_${TODAY}`);
  };

  const exportData = () => {
    const exportObj = {
      date: TODAY,
      weight: weight ? `${weight} kg` : 'Belirtilmedi',
      supplements: results
        ? SUPPLEMENT_DEFS.map(s => ({
            name: s.name,
            dose: results[s.key]?.main || '',
            taken: log[s.key] || false,
          }))
        : [],
      takenCount,
      totalCount,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `supplement-takip-${TODAY}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const takenCount = Object.values(log).filter(Boolean).length;
  const totalCount = results ? SUPPLEMENT_DEFS.length : 0;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="max-w-5xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 mb-8 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-orange-500/20 rounded-2xl">
              <Activity size={40} className="text-orange-500" />
            </div>
            <div>
              <h2 className="text-3xl font-bold neon-text text-orange-100">Supplement & Dozaj Takibi</h2>
              <p className="opacity-70 mt-1">Vücut ağırlığına göre bilimsel dozaj hesaplayın ve günlük takip edin.</p>
            </div>
          </div>
          {results && (
            <button
              onClick={exportData}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 transition-colors text-sm font-bold"
              aria-label="Verileri JSON olarak dışa aktar"
            >
              <Download size={16} /> Dışa Aktar
            </button>
          )}
        </div>

        {/* Weight input */}
        <form onSubmit={calculateDose} className="flex gap-4 items-end mb-8 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium mb-2 opacity-80">Vücut Ağırlığınız (kg)</label>
            <input
              type="number"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="Örn: 80"
              min="30"
              max="300"
              className="w-full p-4 rounded-xl text-lg bg-transparent border-2 border-slate-300 dark:border-slate-700 outline-none focus:border-orange-500 transition-colors"
              required
            />
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="submit"
            className="px-8 py-4 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-xl font-bold text-lg shadow-lg hover:shadow-orange-500/50 transition-shadow"
          >
            Hesapla
          </motion.button>
        </form>

        {results && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            {/* Daily log progress */}
            <div className="mb-6 p-4 rounded-2xl bg-black/10 dark:bg-white/5 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="font-bold">Bugünkü Takip — {new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                  <p className="text-sm opacity-60">{takenCount} / {totalCount} supplement alındı</p>
                </div>
                <button onClick={resetLog} className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors">
                  <RotateCcw size={12} /> Sıfırla
                </button>
              </div>
              <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${totalCount ? (takenCount / totalCount) * 100 : 0}%` }}
                  className="h-full bg-gradient-to-r from-orange-500 to-green-500 rounded-full"
                />
              </div>
            </div>

            {/* Supplement cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {SUPPLEMENT_DEFS.map((supp) => {
                const result = results[supp.key];
                const taken = !!log[supp.key];
                return (
                  <motion.div
                    key={supp.key}
                    layout
                    className={`p-5 rounded-2xl border transition-all ${taken ? 'border-green-500/40 bg-green-500/5' : 'border-white/10 bg-black/5 dark:bg-white/5'}`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{supp.icon}</span>
                        <h3 className={`font-bold text-sm ${supp.color}`}>{supp.name}</h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setActiveInfo(activeInfo === supp.key ? null : supp.key)}
                          className="p-1 text-slate-400 hover:text-slate-200 transition-colors"
                          title="Bilgi"
                        >
                          <Info size={14} />
                        </button>
                        <button
                          onClick={() => toggleLog(supp.key)}
                          className={`transition-colors ${taken ? 'text-green-500' : 'text-slate-500 hover:text-slate-300'}`}
                          title={taken ? 'Alındı olarak işaretlendi' : 'Alındı olarak işaretle'}
                        >
                          {taken ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                        </button>
                      </div>
                    </div>

                    <AnimatePresence>
                      {activeInfo === supp.key && (
                        <motion.p
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="text-xs opacity-60 mb-3 overflow-hidden leading-relaxed"
                        >
                          {supp.info}
                        </motion.p>
                      )}
                    </AnimatePresence>

                    <p className={`text-xl font-black mb-1 ${taken ? 'line-through opacity-50' : ''}`}>
                      {result.main}
                    </p>
                    <p className="text-xs opacity-60">{result.sub}</p>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}