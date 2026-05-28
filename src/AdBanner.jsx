import React, { useEffect, useRef } from 'react';

/**
 * Google AdSense Reklam Bileşeni
 *
 * Kullanım:
 *   <AdBanner slot="1234567890" format="auto" />
 *   <AdBanner slot="9876543210" format="rectangle" style={{ minHeight: 250 }} />
 *
 * Props:
 *   slot      — AdSense reklam birimi ID'si (zorunlu)
 *   format    — 'auto' | 'rectangle' | 'horizontal' | 'vertical' (varsayılan: 'auto')
 *   style     — ek CSS stilleri
 *   className — ek CSS sınıfları
 */

// Publisher ID — AdSense hesabından al ve buraya yaz
const PUBLISHER_ID = 'ca-pub-XXXXXXXXXXXXXXXX'; // ← kendi ID'nle değiştir

export default function AdBanner({
  slot,
  format = 'auto',
  style = {},
  className = '',
  responsive = true,
}) {
  const adRef = useRef(null);
  const initialized = useRef(false);

  useEffect(() => {
    // Aynı slot'u iki kez başlatma
    if (initialized.current) return;
    initialized.current = true;

    try {
      // window.adsbygoogle yoksa (script henüz yüklenmediyse) bekle
      if (typeof window !== 'undefined') {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (e) {
      console.warn('AdSense yüklenemedi:', e);
    }
  }, []);

  // Geliştirme ortamında placeholder göster
  if (import.meta.env.DEV) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-800/40 border border-dashed border-slate-600 rounded-xl text-slate-500 text-xs font-mono ${className}`}
        style={{ minHeight: 90, ...style }}
      >
        📢 Reklam Alanı [{format}] — slot: {slot}
      </div>
    );
  }

  return (
    <div className={className} style={style}>
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: 'block', ...style }}
        data-ad-client={PUBLISHER_ID}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive={responsive ? 'true' : 'false'}
      />
    </div>
  );
}