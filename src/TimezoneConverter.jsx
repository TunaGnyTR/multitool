import React, { useState, useEffect } from 'react';
import { Globe, Plus, Trash2, Clock, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ALL_ZONES = [
  { label: 'İstanbul', tz: 'Europe/Istanbul', icon: '🇹🇷' },
  { label: 'New York', tz: 'America/New_York', icon: '🗽' },
  { label: 'Londra', tz: 'Europe/London', icon: '🇬🇧' },
  { label: 'Paris', tz: 'Europe/Paris', icon: '🇫🇷' },
  { label: 'Berlin', tz: 'Europe/Berlin', icon: '🇩🇪' },
  { label: 'Dubai', tz: 'Asia/Dubai', icon: '🇦🇪' },
  { label: 'Moskova', tz: 'Europe/Moscow', icon: '🇷🇺' },
  { label: 'Tokyo', tz: 'Asia/Tokyo', icon: '🇯🇵' },
  { label: 'Pekin', tz: 'Asia/Shanghai', icon: '🇨🇳' },
  { label: 'Singapur', tz: 'Asia/Singapore', icon: '🇸🇬' },
  { label: 'Sidney', tz: 'Australia/Sydney', icon: '🇦🇺' },
  { label: 'Los Angeles', tz: 'America/Los_Angeles', icon: '🌴' },
  { label: 'Chicago', tz: 'America/Chicago', icon: '🏙️' },
  { label: 'São Paulo', tz: 'America/Sao_Paulo', icon: '🇧🇷' },
  { label: 'Kahire', tz: 'Africa/Cairo', icon: '🇪🇬' },
  { label: 'Mumbai', tz: 'Asia/Kolkata', icon: '🇮🇳' },
  { label: 'Seoul', tz: 'Asia/Seoul', icon: '🇰🇷' },
  { label: 'Toronto', tz: 'America/Toronto', icon: '🇨🇦' },
];

const DEFAULT_ZONES = ['Europe/Istanbul', 'America/New_York', 'Europe/London', 'Asia/Dubai', 'Asia/Tokyo', 'Australia/Sydney'];

export default function TimezoneConverter() {
  const [time, setTime] = useState(new Date());
  const [activeZones, setActiveZones] = useState(DEFAULT_ZONES);
  const [showPicker, setShowPicker] = useState(false);
  const [customTime, setCustomTime] = useState('');
  const [useCustomTime, setUseCustomTime] = useState(false);
  const [zoneSearch, setZoneSearch] = useState('');

  useEffect(() => {
    if (useCustomTime) return;
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, [useCustomTime]);

  const displayTime = useCustomTime && customTime
    ? new Date(`1970-01-01T${customTime}:00`)
    : time;

  const formatTime = (date, tz) => {
    try {
      return date.toLocaleTimeString('tr-TR', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        second: useCustomTime ? undefined : '2-digit',
        hour12: false,
      });
    } catch {
      return '--:--';
    }
  };

  const formatDate = (date, tz) => {
    try {
      return date.toLocaleDateString('tr-TR', {
        timeZone: tz,
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return '';
    }
  };

  const getOffset = (tz) => {
    try {
      const now = new Date();
      const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
      const tzDate = new Date(now.toLocaleString('en-US', { timeZone: tz }));
      const diff = (tzDate - utcDate) / 3600000;
      return `UTC${diff >= 0 ? '+' : ''}${diff}`;
    } catch {
      return '';
    }
  };

  const addZone = (tz) => {
    if (!activeZones.includes(tz)) {
      setActiveZones([...activeZones, tz]);
    }
    setShowPicker(false);
  };

  const removeZone = (tz) => {
    setActiveZones(activeZones.filter(z => z !== tz));
  };

  const availableToAdd = ALL_ZONES.filter(z =>
    !activeZones.includes(z.tz) &&
    (!zoneSearch || z.label.toLowerCase().includes(zoneSearch.toLowerCase()) || z.tz.toLowerCase().includes(zoneSearch.toLowerCase()))
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-5xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-indigo-500/20 rounded-2xl">
              <Globe size={40} className="text-indigo-400" />
            </div>
            <div>
              <h2 className="text-3xl font-bold neon-text text-indigo-100">Dünya Saatleri</h2>
              <p className="opacity-70 mt-1">Farklı zaman dilimlerini canlı takip edin.</p>
            </div>
          </div>

          {/* Custom time input */}
          <div className="flex items-center gap-3 flex-wrap">
            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useCustomTime}
                onChange={(e) => setUseCustomTime(e.target.checked)}
                className="accent-indigo-500 w-4 h-4"
              />
              Özel Saat
            </label>
            {useCustomTime && (
              <input
                type="time"
                value={customTime}
                onChange={(e) => setCustomTime(e.target.value)}
                className="bg-transparent border-2 border-indigo-500/40 rounded-xl px-3 py-2 text-sm outline-none focus:border-indigo-500 transition-colors"
              />
            )}
          </div>
        </div>

        {/* Clock grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          <AnimatePresence>
            {activeZones.map((tz) => {
              const zoneInfo = ALL_ZONES.find(z => z.tz === tz) || { label: tz, icon: '🌐' };
              const timeStr = formatTime(displayTime, tz);
              const dateStr = formatDate(displayTime, tz);
              const offset = getOffset(tz);
              const hour = parseInt(timeStr.split(':')[0]);
              const isNight = hour >= 22 || hour < 6;
              const isEvening = hour >= 18 && hour < 22;

              return (
                <motion.div
                  key={tz}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="relative group bg-black/5 dark:bg-white/5 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 overflow-hidden"
                >
                  {/* Background glow based on time of day */}
                  <div className={`absolute inset-0 opacity-10 rounded-2xl ${
                    isNight ? 'bg-indigo-900' : isEvening ? 'bg-orange-500' : 'bg-sky-400'
                  }`} />

                  <button
                    onClick={() => removeZone(tz)}
                    className="absolute top-3 right-3 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all z-10"
                    title="Kaldır"
                  >
                    <Trash2 size={14} />
                  </button>

                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-2xl">{zoneInfo.icon}</span>
                      <div>
                        <p className="font-bold text-base">{zoneInfo.label}</p>
                        <p className="text-xs opacity-50 font-mono">{offset}</p>
                      </div>
                    </div>

                    <motion.p
                      key={timeStr}
                      initial={{ opacity: 0.6 }}
                      animate={{ opacity: 1 }}
                      className="text-4xl font-black font-mono tracking-tight"
                    >
                      {timeStr}
                    </motion.p>
                    <p className="text-sm opacity-60 mt-1">{dateStr}</p>

                    {/* Day/night indicator */}
                    <div className="mt-3 flex items-center gap-1.5">
                      <span className="text-base">
                        {isNight ? '🌙' : isEvening ? '🌆' : hour < 12 ? '🌅' : '☀️'}
                      </span>
                      <span className="text-xs opacity-50">
                        {isNight ? 'Gece' : isEvening ? 'Akşam' : hour < 12 ? 'Sabah' : 'Öğleden Sonra'}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* Add zone button */}
          <motion.div layout>
            <button
              onClick={() => setShowPicker(!showPicker)}
              className="w-full h-full min-h-[160px] border-2 border-dashed border-slate-400/40 hover:border-indigo-500/60 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-indigo-400 transition-all group"
            >
              <Plus size={28} className="group-hover:scale-110 transition-transform" />
              <span className="text-sm font-medium">Saat Dilimi Ekle</span>
            </button>
          </motion.div>
        </div>

        {/* Zone picker */}
        <AnimatePresence>
          {showPicker && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="border border-slate-200 dark:border-slate-700 rounded-2xl p-4">
                <p className="text-sm font-bold mb-3 opacity-70">Eklenecek Saat Dilimi Seçin:</p>
                {/* Arama kutusu */}
                <div className="relative mb-3">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-40" />
                  <input
                    type="text"
                    value={zoneSearch}
                    onChange={e => setZoneSearch(e.target.value)}
                    placeholder="Şehir veya bölge ara..."
                    className="w-full pl-8 pr-3 py-2 text-sm bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-indigo-500 transition-colors"
                    autoFocus
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {availableToAdd.map((zone) => (
                    <button
                      key={zone.tz}
                      onClick={() => addZone(zone.tz)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500/20 hover:text-indigo-400 transition-colors text-sm font-medium"
                    >
                      <span>{zone.icon}</span>
                      {zone.label}
                    </button>
                  ))}
                  {availableToAdd.length === 0 && (
                    <p className="text-sm opacity-50">Tüm saat dilimleri eklendi.</p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live indicator */}
        {!useCustomTime && (
          <div className="flex items-center justify-center gap-2 mt-4 opacity-50 text-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
            </span>
            Canlı güncelleniyor
          </div>
        )}
      </div>
    </motion.div>
  );
}
