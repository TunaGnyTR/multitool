import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, Eye, EyeOff, Wrench, ToggleLeft, ToggleRight,
  AlertTriangle, CheckCircle2, Settings2, Users, Trash2,
  ShieldCheck, ShieldOff, UserX, RefreshCw, Lock, User
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const ADMIN_SETTINGS_KEY = 'multitool_admin_settings';
const USERS_KEY = 'multitool_users';

// ─── Araç listesi ─────────────────────────────────────────────────────────────
const ALL_TOOLS = [
  { id: 'translator',     label: 'Akıllı Çeviri',         category: 'AI' },
  { id: 'code',           label: 'Kod Dönüştürücü',        category: 'AI' },
  { id: 'video-enhancer', label: 'Video İyileştirici',     category: 'AI' },
  { id: 'image',          label: 'Gelişmiş Görsel Aracı',  category: 'Dönüştürücü' },
  { id: 'document',       label: 'Belge Dönüştürücü',      category: 'Dönüştürücü' },
  { id: 'media',          label: 'Medya Dönüştürücü',      category: 'Dönüştürücü' },
  { id: 'units',          label: 'Birim Dönüştürücü',      category: 'Dönüştürücü' },
  { id: 'json',           label: 'JSON Formatter',          category: 'Geliştirici' },
  { id: 'markdown',       label: 'Markdown Editor',         category: 'Geliştirici' },
  { id: 'text-tools',     label: 'Metin Araçları',          category: 'Geliştirici' },
  { id: 'qr',             label: 'QR Kod Üretici',          category: 'Geliştirici' },
  { id: 'password',       label: 'Şifre Üretici',           category: 'Geliştirici' },
  { id: 'crypto',         label: 'Kripto & Altın Paneli',   category: 'Finans' },
  { id: 'downloader',     label: 'Evrensel İndirici',       category: 'Araçlar' },
  { id: 'health',         label: 'Takviye Takibi',          category: 'Sağlık' },
  { id: 'recipe',         label: 'Tarif Ölçekleyici',       category: 'Sağlık' },
  { id: 'timezone',       label: 'Dünya Saatleri',          category: 'Araçlar' },
  { id: 'palette',        label: 'Renk Paleti',             category: 'Araçlar' },
];

const CATEGORY_ORDER = ['AI', 'Dönüştürücü', 'Geliştirici', 'Finans', 'Araçlar', 'Sağlık'];

// ─── Settings helpers ─────────────────────────────────────────────────────────

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_SETTINGS_KEY) || '{}');
    const defaults = {};
    ALL_TOOLS.forEach(t => {
      defaults[t.id] = { hidden: false, maintenance: false };
    });
    return { ...defaults, ...saved };
  } catch {
    const defaults = {};
    ALL_TOOLS.forEach(t => {
      defaults[t.id] = { hidden: false, maintenance: false };
    });
    return defaults;
  }
}

function saveSettings(settings) {
  localStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify(settings));
  // Storage event'i tetikle — diğer sekmeleri güncelle
  window.dispatchEvent(new Event('storage'));
}

export function getToolSettings() {
  return loadSettings();
}

// ─── Users helpers ────────────────────────────────────────────────────────────

function getUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); } catch { return []; }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function formatDate(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleDateString('tr-TR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AdminPanel({ user }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('tools'); // 'tools' | 'users'
  const [settings, setSettings] = useState(loadSettings);
  const [saved, setSaved] = useState(false);
  const [users, setUsers] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null); // email to delete
  const [userActionMsg, setUserActionMsg] = useState('');

  // Admin kontrolü — sadece gerçek admin erişebilir
  useEffect(() => {
    if (!user?.isAdmin) navigate('/');
  }, [user, navigate]);

  // Kullanıcıları yükle
  useEffect(() => {
    if (user?.isAdmin) {
      setUsers(getUsers());
    }
  }, [user]);

  if (!user?.isAdmin) return null;

  // ── Tool settings ──────────────────────────────────────────────────────────

  const updateTool = (id, field, value) => {
    const next = { ...settings, [id]: { ...settings[id], [field]: value } };
    setSettings(next);
    saveSettings(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const setAllHidden = (hidden) => {
    const next = {};
    ALL_TOOLS.forEach(t => { next[t.id] = { ...settings[t.id], hidden }; });
    setSettings(next);
    saveSettings(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const setAllMaintenance = (maintenance) => {
    const next = {};
    ALL_TOOLS.forEach(t => { next[t.id] = { ...settings[t.id], maintenance }; });
    setSettings(next);
    saveSettings(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const hiddenCount = ALL_TOOLS.filter(t => settings[t.id]?.hidden).length;
  const maintenanceCount = ALL_TOOLS.filter(t => settings[t.id]?.maintenance).length;
  const grouped = CATEGORY_ORDER.map(cat => ({
    cat,
    tools: ALL_TOOLS.filter(t => t.category === cat),
  }));

  // ── User management ────────────────────────────────────────────────────────

  const showUserMsg = (msg) => {
    setUserActionMsg(msg);
    setTimeout(() => setUserActionMsg(''), 3000);
  };

  const toggleAdmin = (email) => {
    // Kendi admin yetkisini kaldıramazsın
    if (email === user.email) {
      showUserMsg('Kendi admin yetkinizi kaldıramazsınız.');
      return;
    }
    const updated = getUsers().map(u =>
      u.email === email ? { ...u, isAdmin: !u.isAdmin } : u
    );
    saveUsers(updated);
    setUsers(updated);
    const target = updated.find(u => u.email === email);
    showUserMsg(`${email} — ${target.isAdmin ? 'Admin yapıldı' : 'Admin yetkisi kaldırıldı'}`);
  };

  const deleteUser = (email) => {
    if (email === user.email) {
      showUserMsg('Kendi hesabınızı silemezsiniz.');
      setConfirmDelete(null);
      return;
    }
    const updated = getUsers().filter(u => u.email !== email);
    saveUsers(updated);
    setUsers(updated);
    setConfirmDelete(null);
    showUserMsg(`${email} silindi.`);
  };

  const refreshUsers = () => {
    setUsers(getUsers());
    showUserMsg('Kullanıcı listesi yenilendi.');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-4xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-indigo-500/20 rounded-2xl">
              <Shield size={40} className="text-indigo-400" />
            </div>
            <div>
              <h2 className="text-3xl font-bold neon-text text-indigo-100">Admin Paneli</h2>
              <p className="opacity-70 mt-1 text-sm">Araç yönetimi ve kullanıcı kontrolü</p>
            </div>
          </div>

          <AnimatePresence>
            {saved && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-sm font-bold"
              >
                <CheckCircle2 size={16} /> Kaydedildi
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 p-1 bg-slate-800/60 rounded-2xl">
          <button
            onClick={() => setActiveTab('tools')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              activeTab === 'tools'
                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                : 'opacity-60 hover:opacity-100'
            }`}
          >
            <Settings2 size={16} /> Araç Yönetimi
          </button>
          <button
            onClick={() => { setActiveTab('users'); setUsers(getUsers()); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              activeTab === 'users'
                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                : 'opacity-60 hover:opacity-100'
            }`}
          >
            <Users size={16} /> Kullanıcılar
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-slate-700 text-xs">{users.length}</span>
          </button>
        </div>

        {/* ── TAB: Araç Yönetimi ── */}
        {activeTab === 'tools' && (
          <div className="space-y-6">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-800/60 rounded-2xl p-4 text-center">
                <p className="text-2xl font-black">{ALL_TOOLS.length}</p>
                <p className="text-xs opacity-50 mt-1">Toplam Araç</p>
              </div>
              <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 text-center">
                <p className="text-2xl font-black text-red-400">{hiddenCount}</p>
                <p className="text-xs opacity-50 mt-1">Gizli Araç</p>
              </div>
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 text-center">
                <p className="text-2xl font-black text-amber-400">{maintenanceCount}</p>
                <p className="text-xs opacity-50 mt-1">Bakımda</p>
              </div>
            </div>

            {/* Global actions */}
            <div className="flex flex-wrap gap-3 p-4 bg-slate-800/30 rounded-2xl border border-slate-700">
              <p className="w-full text-sm font-bold opacity-60 uppercase tracking-widest mb-1">Toplu İşlemler</p>
              <button
                onClick={() => setAllHidden(false)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-500/10 text-green-400 border border-green-500/20 hover:bg-green-500/20 transition-colors text-sm font-semibold"
              >
                <Eye size={16} /> Tümünü Göster
              </button>
              <button
                onClick={() => setAllHidden(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors text-sm font-semibold"
              >
                <EyeOff size={16} /> Tümünü Gizle
              </button>
              <button
                onClick={() => setAllMaintenance(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-colors text-sm font-semibold"
              >
                <Wrench size={16} /> Tümünü Bakıma Al
              </button>
              <button
                onClick={() => setAllMaintenance(false)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-700 hover:opacity-80 transition-opacity text-sm font-semibold"
              >
                <Settings2 size={16} /> Bakımı Kaldır
              </button>
            </div>

            {/* Tool list by category */}
            <div className="space-y-6">
              {grouped.map(({ cat, tools }) => (
                <div key={cat}>
                  <h3 className="text-xs font-bold opacity-40 uppercase tracking-widest mb-3">{cat}</h3>
                  <div className="space-y-2">
                    {tools.map(tool => {
                      const s = settings[tool.id] || { hidden: false, maintenance: false };
                      return (
                        <div
                          key={tool.id}
                          className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                            s.hidden
                              ? 'bg-red-500/5 border-red-500/20 opacity-60'
                              : s.maintenance
                              ? 'bg-amber-500/5 border-amber-500/20'
                              : 'bg-slate-800/30 border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-2 h-2 rounded-full ${
                              s.hidden ? 'bg-red-400' : s.maintenance ? 'bg-amber-400' : 'bg-green-400'
                            }`} />
                            <span className="font-semibold text-sm">{tool.label}</span>
                            {s.hidden && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">Gizli</span>
                            )}
                            {s.maintenance && !s.hidden && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">Bakımda</span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateTool(tool.id, 'hidden', !s.hidden)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                                s.hidden
                                  ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                  : 'bg-slate-700 opacity-60 hover:opacity-100'
                              }`}
                              title={s.hidden ? 'Göster' : 'Gizle'}
                            >
                              {s.hidden ? <Eye size={13} /> : <EyeOff size={13} />}
                              {s.hidden ? 'Göster' : 'Gizle'}
                            </button>

                            <button
                              onClick={() => updateTool(tool.id, 'maintenance', !s.maintenance)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                                s.maintenance
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                  : 'bg-slate-700 opacity-60 hover:opacity-100'
                              }`}
                              title={s.maintenance ? 'Bakımı Kaldır' : 'Bakıma Al'}
                            >
                              {s.maintenance ? <ToggleRight size={13} /> : <ToggleLeft size={13} />}
                              Bakım
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-4 text-xs opacity-50 pt-4 border-t border-slate-700">
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" /> Aktif — kullanıcılar görebilir</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Bakımda — "Yakında" mesajı gösterilir</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> Gizli — listede görünmez</span>
            </div>
          </div>
        )}

        {/* ── TAB: Kullanıcı Yönetimi ── */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            {/* Toolbar */}
            <div className="flex items-center justify-between">
              <p className="text-sm opacity-60">{users.length} kayıtlı kullanıcı</p>
              <button
                onClick={refreshUsers}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 transition-colors text-xs font-semibold"
              >
                <RefreshCw size={13} /> Yenile
              </button>
            </div>

            {/* Action message */}
            <AnimatePresence>
              {userActionMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-sm"
                >
                  <CheckCircle2 size={14} /> {userActionMsg}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Security note */}
            <div className="flex items-start gap-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400 text-xs">
              <Lock size={14} className="shrink-0 mt-0.5" />
              <p>Şifreler PBKDF2-SHA256 ile hash'lenmiş olarak saklanır. Şifreler görüntülenemez.</p>
            </div>

            {/* User list */}
            {users.length === 0 ? (
              <div className="text-center py-12 opacity-40">
                <Users size={40} className="mx-auto mb-3" />
                <p>Henüz kayıtlı kullanıcı yok.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {users.map(u => (
                  <div
                    key={u.email}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border transition-all ${
                      u.email === user.email
                        ? 'bg-indigo-500/5 border-indigo-500/20'
                        : 'bg-slate-800/30 border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        u.isAdmin ? 'bg-indigo-500/20' : 'bg-slate-700'
                      }`}>
                        {u.isAdmin
                          ? <ShieldCheck size={18} className="text-indigo-400" />
                          : <User size={18} className="opacity-50" />
                        }
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm truncate">{u.name || '—'}</span>
                          {u.isAdmin && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 font-bold">Admin</span>
                          )}
                          {u.email === user.email && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 border border-green-500/30 font-bold">Sen</span>
                          )}
                        </div>
                        <p className="text-xs opacity-50 truncate">{u.email}</p>
                        <p className="text-xs opacity-30">Kayıt: {formatDate(u.createdAt)}</p>
                      </div>
                    </div>

                    {/* Actions — kendi hesabına işlem yapılamaz */}
                    {u.email !== user.email && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => toggleAdmin(u.email)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                            u.isAdmin
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20'
                              : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20'
                          }`}
                          title={u.isAdmin ? 'Admin yetkisini kaldır' : 'Admin yap'}
                        >
                          {u.isAdmin ? <ShieldOff size={13} /> : <ShieldCheck size={13} />}
                          {u.isAdmin ? 'Yetkiyi Kaldır' : 'Admin Yap'}
                        </button>

                        {confirmDelete === u.email ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => deleteUser(u.email)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-colors"
                            >
                              Evet, Sil
                            </button>
                            <button
                              onClick={() => setConfirmDelete(null)}
                              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-700 hover:bg-slate-600 transition-colors"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDelete(u.email)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
                            title="Kullanıcıyı sil"
                          >
                            <UserX size={13} /> Sil
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Security info */}
            <div className="pt-4 border-t border-slate-700 space-y-2 text-xs opacity-40">
              <p className="flex items-center gap-1.5"><AlertTriangle size={12} /> Kullanıcı verileri tarayıcının localStorage'ında saklanır.</p>
              <p className="flex items-center gap-1.5"><Lock size={12} /> Şifreler PBKDF2-SHA256 + rastgele salt ile korunur.</p>
              <p className="flex items-center gap-1.5"><Shield size={12} /> Oturumlar sessionStorage token ile doğrulanır — sekme kapanınca sona erer.</p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}