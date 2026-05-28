import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Lock, Mail, ArrowRight, Eye, EyeOff, Loader2, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const USERS_KEY = 'multitool_users';

// ─── Brute-force koruması ─────────────────────────────────────────────────────
// Bellek içi (sayfa yenilenince sıfırlanır — localStorage'a yazılmaz, manipüle edilemez)
const _loginAttempts = {}; // { email: { count, lockedUntil } }
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000; // 5 dakika

function checkRateLimit(email) {
  const key = email.toLowerCase();
  const now = Date.now();
  const entry = _loginAttempts[key];
  if (!entry) return { allowed: true, remaining: MAX_ATTEMPTS };
  if (entry.lockedUntil && now < entry.lockedUntil) {
    const secs = Math.ceil((entry.lockedUntil - now) / 1000);
    return { allowed: false, remaining: 0, lockSecs: secs };
  }
  if (entry.lockedUntil && now >= entry.lockedUntil) {
    delete _loginAttempts[key];
    return { allowed: true, remaining: MAX_ATTEMPTS };
  }
  return { allowed: true, remaining: MAX_ATTEMPTS - entry.count };
}

function recordFailedAttempt(email) {
  const key = email.toLowerCase();
  const now = Date.now();
  if (!_loginAttempts[key]) _loginAttempts[key] = { count: 0, lockedUntil: null };
  _loginAttempts[key].count++;
  if (_loginAttempts[key].count >= MAX_ATTEMPTS) {
    _loginAttempts[key].lockedUntil = now + LOCKOUT_MS;
  }
}

function clearAttempts(email) {
  delete _loginAttempts[email.toLowerCase()];
}

// ─── Oturum token üretici ─────────────────────────────────────────────────────
// Rastgele 32-byte hex token — sessionStorage'da saklanır (sekme kapanınca silinir)
// localStorage'daki user nesnesi token ile doğrulanır
function generateSessionToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ─── Crypto helpers (Web Crypto API) ─────────────────────────────────────────

function generateSalt() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw', enc.encode(password), { name: 'PBKDF2' }, false, ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100_000, hash: 'SHA-256' },
    keyMaterial, 256
  );
  const hashHex = Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
  return `${salt}:${hashHex}`;
}

async function verifyPassword(password, storedHash) {
  if (!storedHash.includes(':')) {
    // Eski format (simpleHash) — geriye dönük uyumluluk
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36) === storedHash;
  }
  const [salt] = storedHash.split(':');
  const computed = await hashPassword(password, salt);
  return computed === storedHash;
}

// ─── LocalStorage helpers ─────────────────────────────────────────────────────

function getUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); } catch { return []; }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

// ─── Oturum doğrulama (dışarıdan kullanılır) ─────────────────────────────────
// App.jsx'te localStorage'dan okunan user nesnesini token ile doğrular
export function validateSession(user) {
  if (!user || !user.email || !user.sessionToken) return false;
  const stored = sessionStorage.getItem('multitool_session_token');
  return stored === user.sessionToken;
}

// ─── Password strength ────────────────────────────────────────────────────────

function passwordStrength(pwd) {
  if (!pwd) return null;
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 12) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { label: 'Zayıf',  color: 'bg-red-500',   width: '20%' };
  if (score === 2) return { label: 'Orta',   color: 'bg-amber-500', width: '40%' };
  if (score === 3) return { label: 'İyi',    color: 'bg-blue-500',  width: '70%' };
  if (score === 4) return { label: 'Güçlü',  color: 'bg-green-500', width: '85%' };
  return              { label: 'Çok Güçlü', color: 'bg-emerald-500', width: '100%' };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function Auth({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('E-posta ve şifre zorunludur.');
      return;
    }

    // Rate limit kontrolü
    const rateCheck = checkRateLimit(email);
    if (!rateCheck.allowed) {
      setError(`Çok fazla başarısız deneme. ${rateCheck.lockSecs} saniye bekleyin.`);
      return;
    }

    setLoading(true);
    try {
      const users = getUsers();

      if (isLogin) {
        // ── Giriş ──────────────────────────────────────────────────────────
        const found = users.find(u => u.email.toLowerCase() === email.toLowerCase());

        // Kullanıcı bulunamadı veya şifre yanlış — aynı hata mesajı (enumeration önleme)
        if (!found) {
          recordFailedAttempt(email);
          const remaining = MAX_ATTEMPTS - (_loginAttempts[email.toLowerCase()]?.count || 0);
          setError(`E-posta veya şifre hatalı.${remaining <= 2 ? ` (${remaining} deneme hakkı kaldı)` : ''}`);
          return;
        }

        const valid = await verifyPassword(password, found.passwordHash);
        if (!valid) {
          recordFailedAttempt(email);
          const rl = checkRateLimit(email);
          if (!rl.allowed) {
            setError(`Çok fazla başarısız deneme. ${rl.lockSecs} saniye bekleyin.`);
          } else {
            setError(`E-posta veya şifre hatalı.${rl.remaining <= 2 ? ` (${rl.remaining} deneme hakkı kaldı)` : ''}`);
          }
          return;
        }

        // Başarılı giriş — denemeleri sıfırla
        clearAttempts(email);

        // Eski hash formatını yükselt
        if (!found.passwordHash.includes(':')) {
          const salt = generateSalt();
          found.passwordHash = await hashPassword(password, salt);
          saveUsers(users.map(u => u.email === found.email ? found : u));
        }

        // Oturum token'ı oluştur — sessionStorage'a yaz (sekme kapanınca silinir)
        const sessionToken = generateSessionToken();
        sessionStorage.setItem('multitool_session_token', sessionToken);

        // Kullanıcı nesnesine token ekle — localStorage'a yaz
        const userData = {
          email: found.email,
          name: found.name,
          isAdmin: found.isAdmin || false,
          sessionToken, // token ile doğrulama yapılır
        };
        if (onLogin) onLogin(userData);
        navigate('/');

      } else {
        // ── Kayıt ──────────────────────────────────────────────────────────
        if (password.length < 8) {
          setError('Şifre en az 8 karakter olmalıdır.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Şifreler eşleşmiyor.');
          return;
        }

        // E-posta format kontrolü
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
          setError('Geçerli bir e-posta adresi girin.');
          return;
        }

        const exists = users.find(u => u.email.toLowerCase() === email.toLowerCase());
        if (exists) {
          setError('Bu e-posta adresi zaten kayıtlı.');
          return;
        }

        const salt = generateSalt();
        const passwordHash = await hashPassword(password, salt);

        // İlk kayıt eden veya admin e-postası → admin
        const isAdminEmail = email.toLowerCase() === 'admin@multitool.app' || users.length === 0;

        const newUser = {
          email: email.toLowerCase(),
          name: name.trim() || email.split('@')[0],
          passwordHash,
          isAdmin: isAdminEmail,
          createdAt: Date.now(),
        };
        saveUsers([...users, newUser]);

        // Oturum token'ı oluştur
        const sessionToken = generateSessionToken();
        sessionStorage.setItem('multitool_session_token', sessionToken);

        const userData = {
          email: newUser.email,
          name: newUser.name,
          isAdmin: newUser.isAdmin,
          sessionToken,
        };
        if (onLogin) onLogin(userData);
        navigate('/');
      }
    } catch (err) {
      console.error('Auth error:', err);
      setError('Beklenmedik bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  }, [email, password, confirmPassword, name, isLogin, onLogin, navigate]);

  const switchMode = () => {
    setIsLogin(v => !v);
    setError('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirm(false);
  };

  const strength = !isLogin ? passwordStrength(password) : null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="max-w-md mx-auto p-6 mt-20"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold mb-2 neon-text text-purple-100">
            {isLogin ? 'Hoş Geldiniz' : 'Kayıt Olun'}
          </h2>
          <p className="opacity-70">
            {isLogin ? 'Devam etmek için giriş yapın.' : 'Platforma katılmak için hesap oluşturun.'}
          </p>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-start gap-2"
            >
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Name field (register only) */}
          <AnimatePresence>
            {!isLogin && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <label className="block text-sm font-medium mb-2 opacity-80">Ad Soyad</label>
                <div className="relative">
                  <User size={20} className="absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full bg-black/5 dark:bg-white/5 border border-slate-700 rounded-xl p-3 pl-12 outline-none focus:border-purple-500 transition-colors"
                    placeholder="Ad Soyad"
                    autoComplete="name"
                    maxLength={60}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium mb-2 opacity-80">E-Posta</label>
            <div className="relative">
              <Mail size={20} className="absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full bg-black/5 dark:bg-white/5 border border-slate-700 rounded-xl p-3 pl-12 outline-none focus:border-purple-500 transition-colors"
                placeholder="ornek@mail.com"
                autoComplete="email"
                maxLength={254}
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium mb-2 opacity-80">Şifre</label>
            <div className="relative">
              <Lock size={20} className="absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full bg-black/5 dark:bg-white/5 border border-slate-700 rounded-xl p-3 pl-12 pr-12 outline-none focus:border-purple-500 transition-colors"
                placeholder="••••••••"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                minLength={isLogin ? undefined : 8}
                maxLength={128}
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 opacity-50 hover:opacity-100 transition-opacity"
                tabIndex={-1}
                aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {/* Password strength bar (register only) */}
            {!isLogin && password && strength && (
              <div className="mt-2">
                <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${strength.color}`}
                    initial={{ width: 0 }}
                    animate={{ width: strength.width }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
                <p className={`text-xs mt-1 font-medium ${
                  strength.label === 'Zayıf'     ? 'text-red-400'     :
                  strength.label === 'Orta'      ? 'text-amber-400'   :
                  strength.label === 'İyi'       ? 'text-blue-400'    :
                  strength.label === 'Güçlü'     ? 'text-green-400'   : 'text-emerald-400'
                }`}>
                  Şifre gücü: {strength.label}
                </p>
              </div>
            )}
          </div>

          {/* Confirm password (register only) */}
          <AnimatePresence>
            {!isLogin && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <label className="block text-sm font-medium mb-2 opacity-80">Şifre Tekrar</label>
                <div className="relative">
                  <Lock size={20} className="absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    className={`w-full bg-black/5 dark:bg-white/5 border rounded-xl p-3 pl-12 pr-12 outline-none transition-colors ${
                      confirmPassword && confirmPassword !== password
                        ? 'border-red-400 focus:border-red-500'
                        : confirmPassword && confirmPassword === password
                        ? 'border-green-400 focus:border-green-500'
                        : 'border-slate-700 focus:border-purple-500'
                    }`}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    maxLength={128}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(v => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 opacity-50 hover:opacity-100 transition-opacity"
                    tabIndex={-1}
                    aria-label={showConfirm ? 'Şifreyi gizle' : 'Şifreyi göster'}
                  >
                    {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {confirmPassword && confirmPassword !== password && (
                  <p className="text-xs text-red-400 mt-1">Şifreler eşleşmiyor.</p>
                )}
                {confirmPassword && confirmPassword === password && (
                  <p className="text-xs text-green-400 mt-1">Şifreler eşleşiyor ✓</p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            whileHover={{ scale: loading ? 1 : 1.03 }}
            whileTap={{ scale: loading ? 1 : 0.97 }}
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-xl font-bold flex justify-center items-center gap-2 shadow-lg mt-2 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
          >
            {loading
              ? <><Loader2 size={20} className="animate-spin" /> İşleniyor...</>
              : <>{isLogin ? 'Giriş Yap' : 'Kayıt Ol'} <ArrowRight size={20} /></>
            }
          </motion.button>
        </form>

        <div className="mt-6 text-center space-y-3">
          <button
            onClick={switchMode}
            className="text-sm opacity-70 hover:opacity-100 transition-opacity"
          >
            {isLogin ? 'Hesabınız yok mu? Kayıt Olun' : 'Zaten hesabınız var mı? Giriş Yapın'}
          </button>

        </div>
      </div>
    </motion.div>
  );
}