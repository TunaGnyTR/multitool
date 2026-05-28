import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { Settings, LogIn, LogOut, User, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ToastProvider, useToast } from './Toast';
import { validateSession } from './Auth';
import { GuestLimitProvider, GuestUsageBadge } from './GuestLimit';

import Home from './Home';
import CodeConverter from './CodeConverter';
import TranslatorAI from './TranslatorAI';
import BackgroundTools from './ImageConverter';
import DocumentConverter from './DocumentConverter';
import MediaConverter from './MediaConverter';
import VideoQualityEnhancer from './VideoQualityEnhancer';
import DownloaderAI from './DownloaderAI';
import CryptoDashboard from './CryptoDashboard';
import MarkdownEditor from './MarkdownEditor';
import SupplementTracker from './SupplementTracker';
import RecipeScaler from './RecipeScaler';
import Auth from './Auth';
import AdminPanel from './AdminPanel';
import TimezoneConverter from './TimezoneConverter';
import PaletteGenerator from './PaletteGenerator';
import QRGenerator from './QRGenerator';
import PasswordGenerator from './PasswordGenerator';
import JSONFormatter from './JSONFormatter';
import UnitConverter from './UnitConverter';
import TextTools from './TextTools';

// ─── Error Boundary ───────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
          <div className="text-6xl mb-4">⚠️</div>
          <h2 className="text-2xl font-bold mb-2">Bir şeyler ters gitti</h2>
          <p className="opacity-60 mb-6 max-w-md">
            Bu araç beklenmedik bir hatayla karşılaştı. Sayfayı yenileyebilir veya ana sayfaya dönebilirsiniz.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              className="px-5 py-2.5 bg-indigo-500/20 text-indigo-400 rounded-xl font-bold hover:bg-indigo-500/30 transition-colors"
            >
              Tekrar Dene
            </button>
            <Link
              to="/"
              onClick={() => this.setState({ hasError: false, error: null })}
              className="px-5 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-bold hover:opacity-90 transition-opacity"
            >
              Ana Sayfaya Dön
            </Link>
          </div>
          {this.state.error && (
            <details className="mt-6 text-left max-w-lg">
              <summary className="text-xs opacity-40 cursor-pointer">Hata detayı</summary>
              <pre className="text-xs opacity-30 mt-2 overflow-auto">{this.state.error.toString()}</pre>
            </details>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── 404 Not Found ────────────────────────────────────────────────────────────

function NotFound() {
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(4);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { clearInterval(interval); navigate('/'); return 0; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [navigate]);

  const circumference = 2 * Math.PI * 20;
  const progress = ((4 - countdown) / 4) * circumference;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4"
    >
      <div className="text-8xl font-black mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-500">
        404
      </div>
      <h2 className="text-2xl font-bold mb-2">Sayfa Bulunamadı</h2>
      <p className="opacity-60 mb-6">Bu sayfa mevcut değil.</p>

      <div className="relative w-16 h-16 mb-6">
        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(99,102,241,0.2)" strokeWidth="4" />
          <motion.circle
            cx="24" cy="24" r="20" fill="none"
            stroke="url(#countdownGrad)" strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference - progress }}
            transition={{ duration: 0.5 }}
          />
          <defs>
            <linearGradient id="countdownGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xl font-black text-indigo-400">{countdown}</span>
        </div>
      </div>

      <p className="opacity-40 text-sm mb-6">{countdown} saniye içinde ana sayfaya yönlendiriliyorsunuz</p>

      <Link
        to="/"
        className="px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-bold hover:opacity-90 transition-opacity"
      >
        Hemen Dön
      </Link>
    </motion.div>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-800 py-10 px-4">
      <div className="max-w-7xl mx-auto space-y-6 text-sm opacity-60">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div>
            <p className="font-bold mb-2 opacity-80 uppercase tracking-wider text-xs">AI Araçları</p>
            <div className="space-y-1.5">
              <Link to="/translator" className="block hover:opacity-100 transition-opacity">Akıllı Çeviri</Link>
              <Link to="/code-converter" className="block hover:opacity-100 transition-opacity">Kod Dönüştürücü</Link>
              <Link to="/video-enhancer" className="block hover:opacity-100 transition-opacity">Video İyileştirici</Link>
            </div>
          </div>
          <div>
            <p className="font-bold mb-2 opacity-80 uppercase tracking-wider text-xs">Dönüştürücüler</p>
            <div className="space-y-1.5">
              <Link to="/image-tools" className="block hover:opacity-100 transition-opacity">Görsel Araçları</Link>
              <Link to="/document-converter" className="block hover:opacity-100 transition-opacity">Belge Dönüştürücü</Link>
              <Link to="/media-converter" className="block hover:opacity-100 transition-opacity">Medya Dönüştürücü</Link>
              <Link to="/units" className="block hover:opacity-100 transition-opacity">Birim Dönüştürücü</Link>
            </div>
          </div>
          <div>
            <p className="font-bold mb-2 opacity-80 uppercase tracking-wider text-xs">Geliştirici</p>
            <div className="space-y-1.5">
              <Link to="/json" className="block hover:opacity-100 transition-opacity">JSON Formatter</Link>
              <Link to="/markdown" className="block hover:opacity-100 transition-opacity">Markdown Editor</Link>
              <Link to="/text-tools" className="block hover:opacity-100 transition-opacity">Metin Araçları</Link>
              <Link to="/qr" className="block hover:opacity-100 transition-opacity">QR Kod Üretici</Link>
              <Link to="/password" className="block hover:opacity-100 transition-opacity">Şifre Üretici</Link>
            </div>
          </div>
          <div>
            <p className="font-bold mb-2 opacity-80 uppercase tracking-wider text-xs">Diğer</p>
            <div className="space-y-1.5">
              <Link to="/crypto" className="block hover:opacity-100 transition-opacity">Kripto &amp; Altın</Link>
              <Link to="/timezone" className="block hover:opacity-100 transition-opacity">Dünya Saatleri</Link>
              <Link to="/palette" className="block hover:opacity-100 transition-opacity">Renk Paleti</Link>
              <Link to="/health" className="block hover:opacity-100 transition-opacity">Takviye Takibi</Link>
              <Link to="/recipe" className="block hover:opacity-100 transition-opacity">Tarif Ölçekleyici</Link>
              <Link to="/downloader" className="block hover:opacity-100 transition-opacity">Evrensel İndirici</Link>
            </div>
          </div>
        </div>
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-lg flex items-center justify-center">
              <Settings className="text-white w-3.5 h-3.5" />
            </div>
            <span className="font-bold">MultiTool</span>
            <span>© {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:opacity-100 transition-opacity">Gizlilik</Link>
            <Link to="/terms" className="hover:opacity-100 transition-opacity">Kullanım Koşulları</Link>
          </div>
          <p>Tüm araçlar ücretsiz &amp; tarayıcı tabanlı.</p>
        </div>
      </div>
    </footer>
  );
}

// ─── Navigation ───────────────────────────────────────────────────────────────

function Navigation({ isLoggedIn, isAdmin, user, onLogout }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const navLinks = [
    { to: '/translator', label: 'Çeviri' },
    { to: '/image-tools', label: 'Görsel' },
    { to: '/crypto', label: 'Kripto' },
    { to: '/markdown', label: 'Markdown' },
    { to: '/downloader', label: 'İndirici' },
  ];

  return (
    <nav className="sticky top-0 z-50 p-4">
      <div className="max-w-7xl mx-auto glass-panel rounded-2xl flex items-center justify-between p-4 px-6 border border-slate-800 shadow-sm transition-all duration-300">
        <Link to="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity" aria-label="Ana Sayfa">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center">
            <Settings className="text-white w-6 h-6 animate-[spin_4s_linear_infinite]" />
          </div>
          <span className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-500 tracking-tight">
            MultiTool
          </span>
        </Link>

        {/* Desktop nav links */}
        <div className="hidden md:flex items-center gap-1">
          {navLinks.map(link => (
            <Link
              key={link.to}
              to={link.to}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                location.pathname === link.to
                  ? 'bg-indigo-500/20 text-indigo-400'
                  : 'hover:bg-slate-800 opacity-70 hover:opacity-100'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {/* Misafir kullanım hakkı göstergesi */}
          {!isLoggedIn && <GuestUsageBadge />}
          {isLoggedIn ? (
            <div className="flex items-center gap-3">
              {isAdmin && (
                <Link
                  to="/admin"
                  className="flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-xl bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 transition-colors"
                  aria-label="Admin paneli"
                >
                  <Settings className="w-4 h-4" />
                  <span className="hidden sm:inline">Panel</span>
                </Link>
              )}
              <Link
                to="/profile"
                className="flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-xl hover:bg-slate-800 transition-colors"
                aria-label="Profil sayfası"
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {isAdmin ? '🛡️ Admin' : user?.name || '👤 Kullanıcı'}
                </span>
              </Link>
              <button
                onClick={onLogout}
                className="flex items-center gap-2 p-2 px-4 rounded-xl bg-red-900/30 text-red-400 hover:bg-red-900/50 transition-colors"
                aria-label="Çıkış yap"
              >
                <LogOut className="w-5 h-5" />
                <span className="hidden sm:inline">Çıkış</span>
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="flex items-center gap-2 p-2 px-4 rounded-xl bg-indigo-900/40 text-indigo-300 hover:bg-indigo-800/60 transition-colors"
              aria-label="Giriş yap"
            >
              <LogIn className="w-5 h-5" />
              <span className="hidden sm:inline font-semibold">Giriş Yap</span>
            </Link>
          )}

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileOpen(v => !v)}
            className="md:hidden p-2 rounded-xl bg-slate-800 hover:bg-slate-700 transition-colors"
            aria-label={mobileOpen ? 'Menüyü kapat' : 'Menüyü aç'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile dropdown menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scaleY: 0.95 }}
            animate={{ opacity: 1, y: 0, scaleY: 1 }}
            exit={{ opacity: 0, y: -8, scaleY: 0.95 }}
            transition={{ duration: 0.15 }}
            className="md:hidden max-w-7xl mx-auto mt-2 glass-panel rounded-2xl border border-slate-800 shadow-lg overflow-hidden origin-top"
          >
            <div className="p-3 flex flex-col gap-1">
              {navLinks.map(link => (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                    location.pathname === link.to
                      ? 'bg-indigo-500/20 text-indigo-400'
                      : 'hover:bg-slate-800 opacity-80'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

// ─── Page Wrapper ─────────────────────────────────────────────────────────────

function PageWrapper({ children }) {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className="w-full"
      >
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Profile Page ─────────────────────────────────────────────────────────────

function ProfilePage({ user, onLogout }) {
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) navigate('/auth');
  }, [user, navigate]);

  if (!user) return null;

  let usageMap = {};
  try { usageMap = JSON.parse(localStorage.getItem('multitool_usage') || '{}'); } catch {}
  const totalUsage = Object.values(usageMap).reduce((s, v) => s + v, 0);
  const topTools = Object.entries(usageMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-lg mx-auto p-6 mt-10"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        <div className="text-center mb-6">
          <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold mb-1">{user.name}</h2>
          <p className="opacity-60 mb-2">{user.email}</p>
          {user.isAdmin && (
            <span className="inline-block px-3 py-1 bg-indigo-500/20 text-indigo-400 rounded-full text-sm font-bold">
              🛡️ Admin
            </span>
          )}
        </div>

        {totalUsage > 0 && (
          <div className="mb-6 p-4 bg-slate-800/60 rounded-2xl">
            <h3 className="text-sm font-bold opacity-50 uppercase tracking-widest mb-3">Kullanım İstatistikleri</h3>
            <p className="text-sm opacity-70 mb-3">Toplam <span className="font-bold text-indigo-400">{totalUsage}</span> araç kullanımı</p>
            {topTools.length > 0 && (
              <div className="space-y-2">
                {topTools.map(([id, count]) => (
                  <div key={id} className="flex items-center justify-between text-sm">
                    <span className="opacity-70 capitalize">{id.replace(/-/g, ' ')}</span>
                    <span className="font-bold text-indigo-400">{count}×</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="pt-4 border-t border-slate-700">
          <button
            onClick={() => { onLogout(); navigate('/'); }}
            className="w-full py-3 bg-red-500/10 text-red-400 rounded-xl font-bold hover:bg-red-500/20 transition-colors"
          >
            Çıkış Yap
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Static Pages ─────────────────────────────────────────────────────────────

function PrivacyPage() {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl mx-auto p-6 mt-8">
      <div className="glass-panel rounded-3xl p-8 shadow-xl">
        <h1 className="text-3xl font-black mb-6 bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-500">Gizlilik Politikası</h1>
        <div className="space-y-4 opacity-80 leading-relaxed">
          <p><strong>Son güncelleme:</strong> {new Date().getFullYear()}</p>
          <h2 className="text-xl font-bold mt-6">Veri Toplama</h2>
          <p>MultiTool, kullanıcı verilerini üçüncü taraflarla paylaşmaz. Tüm araçlar tarayıcı tabanlı çalışır; yüklediğiniz dosyalar sunucularımıza gönderilmez.</p>
          <h2 className="text-xl font-bold mt-6">Yerel Depolama</h2>
          <p>Hesap bilgileri ve kullanım istatistikleri yalnızca tarayıcınızın localStorage'ında saklanır. Bu verilere yalnızca siz erişebilirsiniz.</p>
          <h2 className="text-xl font-bold mt-6">Çerezler</h2>
          <p>Uygulama, oturum yönetimi için localStorage kullanır. Üçüncü taraf çerez kullanılmaz.</p>
          <h2 className="text-xl font-bold mt-6">İletişim</h2>
          <p>Gizlilik ile ilgili sorularınız için ana sayfamızı ziyaret edebilirsiniz.</p>
        </div>
      </div>
    </motion.div>
  );
}

function TermsPage() {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl mx-auto p-6 mt-8">
      <div className="glass-panel rounded-3xl p-8 shadow-xl">
        <h1 className="text-3xl font-black mb-6 bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-500">Kullanım Koşulları</h1>
        <div className="space-y-4 opacity-80 leading-relaxed">
          <p><strong>Son güncelleme:</strong> {new Date().getFullYear()}</p>
          <h2 className="text-xl font-bold mt-6">Kabul Edilen Kullanım</h2>
          <p>MultiTool araçları yalnızca yasal amaçlar için kullanılabilir. Telif hakkı ihlali, zararlı içerik üretimi veya yasadışı faaliyetler için kullanım yasaktır.</p>
          <h2 className="text-xl font-bold mt-6">Sorumluluk Reddi</h2>
          <p>Araçlar "olduğu gibi" sunulmaktadır. Kullanım sonucunda oluşabilecek veri kayıpları veya zararlar için sorumluluk kabul edilmez.</p>
          <h2 className="text-xl font-bold mt-6">Ücretsiz Kullanım</h2>
          <p>Tüm araçlar ücretsiz ve reklamsız sunulmaktadır. Hizmet önceden bildirim yapılmaksızın değiştirilebilir veya sonlandırılabilir.</p>
          <h2 className="text-xl font-bold mt-6">Fikri Mülkiyet</h2>
          <p>MultiTool arayüzü ve kodu telif hakkı ile korunmaktadır. İzinsiz kopyalama yasaktır.</p>
        </div>
      </div>
    </motion.div>
  );
}

// ─── App Inner ────────────────────────────────────────────────────────────────

function AppInner() {
  const [user, setUser] = useState(null);
  const { toast } = useToast();

  // Tema sabit: space dark modu — toggle yok
  useEffect(() => {
    document.documentElement.className = 'dark space';
  }, []);

  useEffect(() => {
    const savedUser = localStorage.getItem('multitool_user');
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        // Token doğrulaması — localStorage manipülasyonunu önler
        if (validateSession(parsed)) {
          setUser(parsed);
        } else {
          // Token geçersiz → oturumu temizle
          localStorage.removeItem('multitool_user');
        }
      } catch {
        localStorage.removeItem('multitool_user');
      }
    }
  }, []);

  const handleLogin = useCallback((userData) => {
    setUser(userData);
    localStorage.setItem('multitool_user', JSON.stringify(userData));
    toast(`Hoş geldiniz, ${userData.name || userData.email}! 👋`, 'success');
  }, [toast]);

  const handleLogout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('multitool_user');
    sessionStorage.removeItem('multitool_session_token');
    toast('Çıkış yapıldı.', 'info');
  }, [toast]);

  const isAdmin = user?.isAdmin || false;

  return (
    <GuestLimitProvider isLoggedIn={!!user}>
    <div className="min-h-screen text-slate-100 bg-transparent">

      {/* Animated space background */}
      <div className="global-bg-container pointer-events-none fixed inset-0 z-[-1] overflow-hidden bg-[#0a0514]">
        <div className="absolute inset-0 opacity-80" style={{
          backgroundImage: `
            radial-gradient(ellipse at 80% 20%, rgba(139, 92, 246, 0.4) 0%, transparent 40%),
            radial-gradient(ellipse at 20% 80%, rgba(219, 39, 119, 0.4) 0%, transparent 50%),
            radial-gradient(ellipse at 50% 50%, rgba(59, 130, 246, 0.3) 0%, transparent 60%),
            radial-gradient(ellipse at 10% 20%, rgba(6, 182, 212, 0.2) 0%, transparent 40%),
            radial-gradient(ellipse at 90% 80%, rgba(244, 114, 182, 0.2) 0%, transparent 40%)
          `
        }}></div>
        <div className="absolute inset-0 animate-[pulse_8s_ease-in-out_infinite_alternate]" style={{
          backgroundImage: `radial-gradient(circle at 60% 40%, rgba(253, 230, 138, 0.15) 0%, transparent 30%)`
        }}></div>
        <div
          className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] opacity-80 animate-[spin_180s_linear_infinite]"
          style={{
            backgroundImage: `
              radial-gradient(1.5px 1.5px at 20px 30px, #ffffff, rgba(0,0,0,0)),
              radial-gradient(1.5px 1.5px at 60px 80px, #ffffff, rgba(0,0,0,0)),
              radial-gradient(2.5px 2.5px at 120px 40px, rgba(255,255,255,0.8), rgba(0,0,0,0)),
              radial-gradient(1.5px 1.5px at 160px 120px, rgba(236,72,153,0.8), rgba(0,0,0,0))
            `,
            backgroundSize: '200px 200px'
          }}
        ></div>
        <div
          className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] opacity-60 animate-[spin_240s_linear_infinite_reverse]"
          style={{
            backgroundImage: `
              radial-gradient(1px 1px at 40px 70px, #ffffff, rgba(0,0,0,0)),
              radial-gradient(2.5px 2.5px at 90px 160px, rgba(59,130,246,0.9), rgba(0,0,0,0)),
              radial-gradient(2px 2px at 150px 110px, rgba(167,139,250,0.8), rgba(0,0,0,0))
            `,
            backgroundSize: '300px 300px'
          }}
        ></div>
        <div className="wave-container">
          <div className="wave wave-3"></div>
          <div className="wave wave-2"></div>
          <div className="wave wave-1"></div>
        </div>
      </div>

      <div className="relative z-10 w-full min-h-screen flex flex-col">
        <Navigation
          isLoggedIn={!!user}
          isAdmin={isAdmin}
          user={user}
          onLogout={handleLogout}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8">
          <Routes>
            <Route path="/" element={<PageWrapper><Home isAdmin={isAdmin} /></PageWrapper>} />
            <Route path="/auth" element={<PageWrapper><Auth onLogin={handleLogin} /></PageWrapper>} />
            <Route path="/profile" element={<PageWrapper><ProfilePage user={user} onLogout={handleLogout} /></PageWrapper>} />
            <Route path="/admin" element={<PageWrapper><AdminPanel user={user} /></PageWrapper>} />
            <Route path="/code-converter" element={<PageWrapper><CodeConverter /></PageWrapper>} />
            <Route path="/translator" element={<PageWrapper><TranslatorAI /></PageWrapper>} />
            <Route path="/image-tools" element={<PageWrapper><BackgroundTools /></PageWrapper>} />
            <Route path="/document-converter" element={<PageWrapper><DocumentConverter /></PageWrapper>} />
            <Route path="/media-converter" element={<PageWrapper><MediaConverter theme="space" /></PageWrapper>} />
            <Route path="/video-enhancer" element={<PageWrapper><VideoQualityEnhancer theme="space" /></PageWrapper>} />
            <Route path="/downloader" element={<PageWrapper><DownloaderAI theme="space" /></PageWrapper>} />
            <Route path="/crypto" element={<PageWrapper><CryptoDashboard theme="space" /></PageWrapper>} />
            <Route path="/markdown" element={<PageWrapper><MarkdownEditor /></PageWrapper>} />
            <Route path="/health" element={<PageWrapper><SupplementTracker /></PageWrapper>} />
            <Route path="/recipe" element={<PageWrapper><RecipeScaler /></PageWrapper>} />
            <Route path="/timezone" element={<PageWrapper><TimezoneConverter /></PageWrapper>} />
            <Route path="/palette" element={<PageWrapper><PaletteGenerator /></PageWrapper>} />
            <Route path="/qr" element={<PageWrapper><QRGenerator /></PageWrapper>} />
            <Route path="/password" element={<PageWrapper><PasswordGenerator /></PageWrapper>} />
            <Route path="/json" element={<PageWrapper><JSONFormatter /></PageWrapper>} />
            <Route path="/units" element={<PageWrapper><UnitConverter /></PageWrapper>} />
            <Route path="/text-tools" element={<PageWrapper><TextTools /></PageWrapper>} />
            <Route path="/privacy" element={<PageWrapper><PrivacyPage /></PageWrapper>} />
            <Route path="/terms" element={<PageWrapper><TermsPage /></PageWrapper>} />
            <Route path="*" element={<PageWrapper><NotFound /></PageWrapper>} />
          </Routes>
        </main>

        <Footer />
      </div>
    </div>
    </GuestLimitProvider>
  );
}

export default function App() {
  return (
    <Router>
      <ToastProvider>
        <AppInner />
      </ToastProvider>
    </Router>
  );
}
