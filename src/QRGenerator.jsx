import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { QrCode, Download, Copy, Check, Wifi, User, Link, FileText, Eye, EyeOff } from 'lucide-react';
import QRCode from 'qrcode';

// ─── Templates ───────────────────────────────────────────────────────────────

const TEMPLATES = [
  { id: 'url',   icon: Link,     label: 'URL',    placeholder: 'https://example.com' },
  { id: 'wifi',  icon: Wifi,     label: 'WiFi',   placeholder: '' },
  { id: 'vcard', icon: User,     label: 'vCard',  placeholder: '' },
  { id: 'text',  icon: FileText, label: 'Metin',  placeholder: 'Herhangi bir metin...' },
];

function buildWifiString({ ssid, password, security, hidden }) {
  return `WIFI:T:${security};S:${ssid};P:${password};H:${hidden ? 'true' : 'false'};;`;
}

function buildVCardString({ name, phone, email, org, url }) {
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    name  ? `FN:${name}`    : '',
    phone ? `TEL:${phone}`  : '',
    email ? `EMAIL:${email}`: '',
    org   ? `ORG:${org}`    : '',
    url   ? `URL:${url}`    : '',
    'END:VCARD',
  ].filter(Boolean).join('\n');
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function QRGenerator() {
  const [template, setTemplate] = useState('url');
  const [text, setText] = useState('https://multitool.app');
  const [size, setSize] = useState(256);
  const [fgColor, setFgColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [errorLevel, setErrorLevel] = useState('M');
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [qrError, setQrError] = useState('');
  const [showWifiPassword, setShowWifiPassword] = useState(false);

  // WiFi fields
  const [wifi, setWifi] = useState({ ssid: '', password: '', security: 'WPA', hidden: false });
  // vCard fields
  const [vcard, setVcard] = useState({ name: '', phone: '', email: '', org: '', url: '' });

  const canvasRef = useRef(null);

  // Compute the actual QR content
  const qrContent = (() => {
    if (template === 'wifi') return buildWifiString(wifi);
    if (template === 'vcard') return buildVCardString(vcard);
    return text;
  })();

  // Generate QR offline using qrcode package
  useEffect(() => {
    if (!qrContent.trim()) { setQrDataUrl(''); return; }
    setGenerating(true);
    setQrError('');
    QRCode.toDataURL(qrContent, {
      width: size,
      margin: 2,
      color: { dark: fgColor, light: bgColor },
      errorCorrectionLevel: errorLevel,
    })
      .then(url => { setQrDataUrl(url); setGenerating(false); })
      .catch(err => { setQrError(err.message); setGenerating(false); });
  }, [qrContent, size, fgColor, bgColor, errorLevel]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `qr-${template}-${Date.now()}.png`;
    a.click();
  };

  const copyContent = () => {
    navigator.clipboard.writeText(qrContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const inputCls = 'w-full bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-violet-500 transition-colors text-sm';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-4xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        <div className="flex items-center gap-4 mb-8">
          <div className="p-4 bg-violet-500/20 rounded-2xl">
            <QrCode size={40} className="text-violet-400" />
          </div>
          <div>
            <h2 className="text-3xl font-bold neon-text text-violet-100">QR Kod Üretici</h2>
            <p className="opacity-70 mt-1">Çevrimdışı, anında QR kod — URL, WiFi, vCard ve metin.</p>
          </div>
        </div>

        {/* Template tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {TEMPLATES.map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTemplate(t.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  template === t.id
                    ? 'bg-violet-500/20 text-violet-400 border border-violet-500/40'
                    : 'bg-slate-200 dark:bg-slate-700 opacity-70 hover:opacity-100'
                }`}
              >
                <Icon size={15} /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Controls */}
          <div className="space-y-5">
            {/* Content input by template */}
            {template === 'url' && (
              <div>
                <label className="block text-sm font-bold mb-2 opacity-80">URL</label>
                <input
                  type="url"
                  value={text}
                  onChange={e => setText(e.target.value)}
                  placeholder="https://..."
                  className={inputCls}
                />
              </div>
            )}

            {template === 'text' && (
              <div>
                <label className="block text-sm font-bold mb-2 opacity-80">Metin</label>
                <textarea
                  value={text}
                  onChange={e => setText(e.target.value)}
                  rows={4}
                  placeholder="Herhangi bir metin..."
                  className={`${inputCls} resize-none font-mono`}
                />
                <p className="text-xs opacity-40 mt-1">{text.length} karakter</p>
              </div>
            )}

            {template === 'wifi' && (
              <div className="space-y-3">
                <h3 className="font-bold text-sm opacity-80 flex items-center gap-2"><Wifi size={15} /> WiFi Bilgileri</h3>
                <div>
                  <label className="block text-xs opacity-60 mb-1">Ağ Adı (SSID)</label>
                  <input type="text" value={wifi.ssid} onChange={e => setWifi(w => ({ ...w, ssid: e.target.value }))} placeholder="MyNetwork" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs opacity-60 mb-1">Şifre</label>
                  <div className="relative">
                    <input
                      type={showWifiPassword ? 'text' : 'password'}
                      value={wifi.password}
                      onChange={e => setWifi(w => ({ ...w, password: e.target.value }))}
                      placeholder="••••••••"
                      className={`${inputCls} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowWifiPassword(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50 hover:opacity-100 transition-opacity"
                      aria-label={showWifiPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    >
                      {showWifiPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs opacity-60 mb-1">Güvenlik</label>
                    <select value={wifi.security} onChange={e => setWifi(w => ({ ...w, security: e.target.value }))} className={inputCls}>
                      <option value="WPA">WPA/WPA2</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">Şifresiz</option>
                    </select>
                  </div>
                  <div className="flex items-end pb-3">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input type="checkbox" checked={wifi.hidden} onChange={e => setWifi(w => ({ ...w, hidden: e.target.checked }))} className="accent-violet-500 w-4 h-4" />
                      Gizli Ağ
                    </label>
                  </div>
                </div>
              </div>
            )}

            {template === 'vcard' && (
              <div className="space-y-3">
                <h3 className="font-bold text-sm opacity-80 flex items-center gap-2"><User size={15} /> Kişi Bilgileri</h3>
                {[
                  { key: 'name',  label: 'Ad Soyad',    placeholder: 'Ali Veli' },
                  { key: 'phone', label: 'Telefon',      placeholder: '+90 555 000 0000' },
                  { key: 'email', label: 'E-Posta',      placeholder: 'ali@example.com' },
                  { key: 'org',   label: 'Şirket',       placeholder: 'Şirket Adı' },
                  { key: 'url',   label: 'Web Sitesi',   placeholder: 'https://...' },
                ].map(({ key, label, placeholder }) => (
                  <div key={key}>
                    <label className="block text-xs opacity-60 mb-1">{label}</label>
                    <input
                      type="text"
                      value={vcard[key]}
                      onChange={e => setVcard(v => ({ ...v, [key]: e.target.value }))}
                      placeholder={placeholder}
                      className={inputCls}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Size */}
            <div>
              <label className="block text-sm font-bold mb-2 opacity-80">
                Boyut: <span className="text-violet-400">{size}×{size}px</span>
              </label>
              <input
                type="range" min={128} max={512} step={32}
                value={size}
                onChange={e => setSize(Number(e.target.value))}
                className="w-full accent-violet-500"
              />
              <div className="flex justify-between text-xs opacity-40 mt-1">
                <span>128px</span><span>512px</span>
              </div>
            </div>

            {/* Error correction */}
            <div>
              <label className="block text-sm font-bold mb-2 opacity-80">Hata Düzeltme</label>
              <div className="flex gap-2">
                {['L', 'M', 'Q', 'H'].map(lvl => (
                  <button
                    key={lvl}
                    onClick={() => setErrorLevel(lvl)}
                    className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${errorLevel === lvl ? 'bg-violet-500/20 text-violet-400 border border-violet-500/40' : 'bg-slate-200 dark:bg-slate-700 opacity-60 hover:opacity-100'}`}
                    title={{ L: 'Düşük (~7%)', M: 'Orta (~15%)', Q: 'Yüksek (~25%)', H: 'En Yüksek (~30%)' }[lvl]}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <p className="text-xs opacity-40 mt-1">
                {{ L: 'Düşük (~7%)', M: 'Orta (~15%)', Q: 'Yüksek (~25%)', H: 'En Yüksek (~30%)' }[errorLevel]} — Logo ekleyecekseniz H seçin
              </p>
            </div>

            {/* Colors */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold mb-2 opacity-80">QR Rengi</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={fgColor} onChange={e => setFgColor(e.target.value)} className="w-10 h-10 rounded-lg cursor-pointer border-0 bg-transparent" />
                  <span className="font-mono text-sm opacity-70">{fgColor}</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold mb-2 opacity-80">Arka Plan</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={bgColor} onChange={e => setBgColor(e.target.value)} className="w-10 h-10 rounded-lg cursor-pointer border-0 bg-transparent" />
                  <span className="font-mono text-sm opacity-70">{bgColor}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <button
                onClick={handleDownload}
                disabled={!qrDataUrl || generating}
                className="flex-1 py-3 bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 hover:opacity-90 transition-opacity shadow-lg"
              >
                <Download size={18} /> PNG İndir
              </button>
              <button
                onClick={copyContent}
                disabled={!qrContent.trim()}
                className="px-4 py-3 bg-slate-200 dark:bg-slate-700 rounded-xl font-bold flex items-center gap-2 hover:opacity-80 transition-opacity disabled:opacity-50"
                title="İçeriği Kopyala"
              >
                {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
              </button>
            </div>
          </div>

          {/* QR Preview */}
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white shadow-xl relative">
              {generating ? (
                <div className="w-64 h-64 flex items-center justify-center">
                  <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : qrError ? (
                <div className="w-64 h-64 flex flex-col items-center justify-center text-red-400 text-sm text-center p-4">
                  <QrCode size={40} className="mb-2 opacity-30" />
                  <p>QR oluşturulamadı</p>
                  <p className="text-xs opacity-60 mt-1">{qrError}</p>
                </div>
              ) : qrDataUrl ? (
                <motion.img
                  key={qrDataUrl}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  src={qrDataUrl}
                  alt="QR Code"
                  width={Math.min(size, 280)}
                  height={Math.min(size, 280)}
                  className="rounded-lg"
                />
              ) : (
                <div className="w-64 h-64 flex items-center justify-center opacity-30">
                  <QrCode size={80} />
                </div>
              )}
            </div>

            {/* Content preview */}
            {qrContent && (
              <div className="w-full max-w-xs bg-slate-100 dark:bg-slate-800 rounded-xl p-3">
                <p className="text-xs opacity-50 mb-1 font-medium uppercase tracking-wide">İçerik Önizleme</p>
                <p className="text-xs font-mono break-all opacity-70 line-clamp-4">{qrContent}</p>
              </div>
            )}

            <p className="text-xs opacity-40 text-center">
              Çevrimdışı üretim • Verileriniz sunucuya gönderilmez
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}