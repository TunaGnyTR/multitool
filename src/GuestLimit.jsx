import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { LogIn, X, Zap, Lock } from 'lucide-react';

// ─── Sabitler ─────────────────────────────────────────────────────────────────
const GUEST_USAGE_KEY = 'multitool_guest_usage';
const MAX_GUEST_USES = 5;

// ─── Context ──────────────────────────────────────────────────────────────────
const GuestLimitContext = createContext(null);

// ─── Helpers ──────────────────────────────────────────────────────────────────
function loadGuestUsage() {
  try { return parseInt(localStorage.getItem(GUEST_USAGE_KEY) || '0', 10); } catch { return 0; }
}

function saveGuestUsage(count) {
  localStorage.setItem(GUEST_USAGE_KEY, String(count));
}

// ─── Modal ────────────────────────────────────────────────────────────────────
function LimitModal({ onClose }) {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className="glass-panel rounded-3xl p-8 max-w-md w-full shadow-2xl border border-indigo-500/30 relative"
        >
          {/* Kapat butonu */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl bg-slate-700/60 hover:bg-slate-600 transition-colors"
            aria-label="Kapat"
          >
            <X size={16} />
          </button>

          {/* İkon */}
          <div className="flex justify-center mb-6">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center">
              <Lock size={36} className="text-indigo-400" />
            </div>
          </div>

          {/* Başlık */}
          <div className="text-center mb-6">
            <h2 className="text-2xl font-black mb-2 bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">
              Ücretsiz Kullanım Hakkın Doldu
            </h2>
            <p className="opacity-70 text-sm leading-relaxed">
              Misafir olarak <span className="font-bold text-indigo-400">{MAX_GUEST_USES} araç kullanım hakkın</span> tükendi.
              Sınırsız kullanım için ücretsiz hesap oluştur veya giriş yap.
            </p>
          </div>

          {/* Özellikler */}
          <div className="mb-6 p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl space-y-2">
            {[
              '✅ Sınırsız araç kullanımı',
              '✅ Kullanım geçmişi ve istatistikler',
              '✅ Tamamen ücretsiz, reklamsız',
              '✅ Kayıt için e-posta yeterli',
            ].map((item, i) => (
              <p key={i} className="text-sm opacity-80">{item}</p>
            ))}
          </div>

          {/* Butonlar */}
          <div className="flex flex-col gap-3">
            <Link
              to="/auth"
              onClick={onClose}
              className="w-full py-3.5 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow-lg"
            >
              <LogIn size={18} /> Giriş Yap / Kayıt Ol
            </Link>
            <button
              onClick={onClose}
              className="w-full py-3 bg-slate-700/60 rounded-xl font-semibold text-sm opacity-70 hover:opacity-100 transition-opacity"
            >
              Şimdi değil
            </button>
          </div>

          {/* Kalan hak göstergesi */}
          <div className="mt-4 flex items-center justify-center gap-1.5 text-xs opacity-40">
            <Zap size={12} />
            <span>Misafir hakkı: {MAX_GUEST_USES}/{MAX_GUEST_USES} kullanıldı</span>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Provider ─────────────────────────────────────────────────────────────────
export function GuestLimitProvider({ children, isLoggedIn }) {
  const [guestUsage, setGuestUsage] = useState(loadGuestUsage);
  const [showModal, setShowModal] = useState(false);

  // Giriş yapınca sayacı sıfırla
  useEffect(() => {
    if (isLoggedIn) {
      setShowModal(false);
    }
  }, [isLoggedIn]);

  /**
   * Bir araç kullanımını kaydet.
   * Giriş yapılmışsa → her zaman true döner (sınırsız).
   * Misafirse → kalan hak varsa sayacı artır ve true döner.
   *             Hak yoksa modal'ı göster ve false döner.
   */
  const recordUsage = useCallback(() => {
    if (isLoggedIn) return true; // Giriş yapılmış → sınırsız

    const current = loadGuestUsage();
    if (current >= MAX_GUEST_USES) {
      setShowModal(true);
      return false; // Kullanıma izin verme
    }

    const next = current + 1;
    saveGuestUsage(next);
    setGuestUsage(next);

    // Son hakkı kullandıysa modal'ı göster (ama bu kullanıma izin ver)
    if (next >= MAX_GUEST_USES) {
      setTimeout(() => setShowModal(true), 800);
    }

    return true; // Kullanıma izin ver
  }, [isLoggedIn]);

  /**
   * Mevcut durumu kontrol et (kullanım kaydetmeden).
   * false → limit dolmuş, modal göster.
   */
  const checkLimit = useCallback(() => {
    if (isLoggedIn) return true;
    const current = loadGuestUsage();
    if (current >= MAX_GUEST_USES) {
      setShowModal(true);
      return false;
    }
    return true;
  }, [isLoggedIn]);

  const remaining = isLoggedIn ? Infinity : Math.max(0, MAX_GUEST_USES - guestUsage);
  const isLimited = !isLoggedIn && guestUsage >= MAX_GUEST_USES;

  return (
    <GuestLimitContext.Provider value={{ recordUsage, checkLimit, remaining, isLimited, guestUsage, maxUses: MAX_GUEST_USES }}>
      {children}
      {showModal && !isLoggedIn && (
        <LimitModal onClose={() => setShowModal(false)} />
      )}
    </GuestLimitContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useGuestLimit() {
  const ctx = useContext(GuestLimitContext);
  if (!ctx) throw new Error('useGuestLimit must be used within GuestLimitProvider');
  return ctx;
}

// ─── Kalan hak göstergesi (nav'da kullanılabilir) ────────────────────────────
export function GuestUsageBadge() {
  const { remaining, isLimited, maxUses, guestUsage } = useGuestLimit();

  if (remaining === Infinity) return null; // Giriş yapılmış

  return (
    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
      isLimited
        ? 'bg-red-500/10 border-red-500/30 text-red-400'
        : remaining <= 2
        ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
        : 'bg-slate-700/60 border-slate-600 opacity-70'
    }`}>
      <Zap size={12} />
      {isLimited ? 'Limit doldu' : `${remaining} hak kaldı`}
    </div>
  );
}