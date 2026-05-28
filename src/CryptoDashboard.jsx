import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, TrendingUp, TrendingDown, RefreshCcw, Wallet, Plus, Trash2, X, Bell, BellOff, BellRing } from 'lucide-react';
import { useToast } from './Toast';

const SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "AVAXUSDT", "DOGEUSDT", "ADAUSDT", "USDTTRY", "EURUSDT", "PAXGUSDT"];

const ASSET_META = {
  BTCUSDT:  { name: 'Bitcoin',   symbol: 'BTC',     isTry: false, color: '#f59e0b' },
  ETHUSDT:  { name: 'Ethereum',  symbol: 'ETH',     isTry: false, color: '#6366f1' },
  SOLUSDT:  { name: 'Solana',    symbol: 'SOL',     isTry: false, color: '#8b5cf6' },
  BNBUSDT:  { name: 'BNB',       symbol: 'BNB',     isTry: false, color: '#eab308' },
  XRPUSDT:  { name: 'XRP',       symbol: 'XRP',     isTry: false, color: '#06b6d4' },
  AVAXUSDT: { name: 'Avalanche', symbol: 'AVAX',    isTry: false, color: '#ef4444' },
  DOGEUSDT: { name: 'Dogecoin',  symbol: 'DOGE',    isTry: false, color: '#ca8a04' },
  ADAUSDT:  { name: 'Cardano',   symbol: 'ADA',     isTry: false, color: '#3b82f6' },
  'USD/TRY':{ name: 'Dolar',     symbol: 'USD/TRY', isTry: true,  color: '#10b981' },
  'EUR/TRY':{ name: 'Euro',      symbol: 'EUR/TRY', isTry: true,  color: '#0ea5e9' },
  'GLD/TRY':{ name: 'Gram Altın',symbol: 'GLD/TRY', isTry: true,  color: '#f59e0b' },
};

// Tiny sparkline SVG component
function Sparkline({ data, color, positive }) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 80, h = 32;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={w} height={h} className="opacity-70">
      <polyline
        points={points}
        fill="none"
        stroke={positive ? '#22c55e' : '#ef4444'}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ALERTS_KEY = 'multitool_price_alerts';

export default function CryptoDashboard({ theme }) {
  const [data, setData] = useState([]);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [isUpdating, setIsUpdating] = useState(true);
  const [apiError, setApiError] = useState(null);
  const [sparklines, setSparklines] = useState({});
  const [showPortfolio, setShowPortfolio] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const [portfolio, setPortfolio] = useState(() => {
    try { return JSON.parse(localStorage.getItem('multitool_portfolio') || '[]'); } catch { return []; }
  });
  const [alerts, setAlerts] = useState(() => {
    try { return JSON.parse(localStorage.getItem(ALERTS_KEY) || '[]'); } catch { return []; }
  });
  const [newAlertSymbol, setNewAlertSymbol] = useState('BTC');
  const [newAlertPrice, setNewAlertPrice] = useState('');
  const [newAlertDir, setNewAlertDir] = useState('above'); // 'above' | 'below'
  const [newAsset, setNewAsset] = useState('BTC');
  const [newAmount, setNewAmount] = useState('');
  const priceRef = useRef({});
  const triggeredAlerts = useRef(new Set());
  const { toast } = useToast();

  // ── Alert helpers ────────────────────────────────────────────────────────────
  const alertsRef = useRef(alerts);
  useEffect(() => { alertsRef.current = alerts; }, [alerts]);

  const saveAlerts = (a) => {
    setAlerts(a);
    alertsRef.current = a;
    localStorage.setItem(ALERTS_KEY, JSON.stringify(a));
  };

  const addAlert = () => {
    if (!newAlertPrice || isNaN(newAlertPrice)) return;
    const newAlert = {
      id: Date.now(),
      symbol: newAlertSymbol,
      price: parseFloat(newAlertPrice),
      dir: newAlertDir,
      active: true,
    };
    saveAlerts([...alertsRef.current, newAlert]);
    setNewAlertPrice('');
  };

  const removeAlert = (id) => saveAlerts(alertsRef.current.filter(a => a.id !== id));

  // Use ref-based check to avoid stale closure
  const checkAlerts = useCallback((priceMap) => {
    const currentAlerts = alertsRef.current;
    let changed = false;
    const updated = currentAlerts.map(alert => {
      if (!alert.active) return alert;
      const currentPrice = priceMap[alert.symbol];
      if (currentPrice == null) return alert;
      const key = `${alert.id}`;
      if (triggeredAlerts.current.has(key)) return alert;

      const triggered =
        (alert.dir === 'above' && currentPrice >= alert.price) ||
        (alert.dir === 'below' && currentPrice <= alert.price);

      if (triggered) {
        triggeredAlerts.current.add(key);
        const dirLabel = alert.dir === 'above' ? '▲ üstüne çıktı' : '▼ altına düştü';
        toast(
          `🔔 ${alert.symbol}: $${currentPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })} — hedef $${alert.price.toLocaleString()} ${dirLabel}`,
          'success',
          6000
        );
        changed = true;
        return { ...alert, active: false };
      }
      return alert;
    });
    if (changed) saveAlerts(updated);
  }, [toast]);

  // ── Market data fetch ─────────────────────────────────────────────────────────
  const fetchMarketData = async () => {
    setIsUpdating(true);
    try {
      const url = `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(SYMBOLS))}`;
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (response.status === 429) throw new Error('rate_limit');
      if (!response.ok) throw new Error(`API Hatası (${response.status})`);
      const rawData = await response.json();

      const dict = {};
      rawData.forEach(item => {
        dict[item.symbol] = {
          price: parseFloat(item.lastPrice),
          change: parseFloat(item.priceChangePercent),
        };
      });

      const usdtTry = dict["USDTTRY"]?.price || 1;
      const usdtTryChange = dict["USDTTRY"]?.change || 0;

      const formattedData = [
        { id: 'bitcoin',   key: 'BTCUSDT',  price: dict["BTCUSDT"]?.price,  change: dict["BTCUSDT"]?.change,  isTry: false },
        { id: 'ethereum',  key: 'ETHUSDT',  price: dict["ETHUSDT"]?.price,  change: dict["ETHUSDT"]?.change,  isTry: false },
        { id: 'solana',    key: 'SOLUSDT',  price: dict["SOLUSDT"]?.price,  change: dict["SOLUSDT"]?.change,  isTry: false },
        { id: 'bnb',       key: 'BNBUSDT',  price: dict["BNBUSDT"]?.price,  change: dict["BNBUSDT"]?.change,  isTry: false },
        { id: 'xrp',       key: 'XRPUSDT',  price: dict["XRPUSDT"]?.price,  change: dict["XRPUSDT"]?.change,  isTry: false },
        { id: 'avax',      key: 'AVAXUSDT', price: dict["AVAXUSDT"]?.price, change: dict["AVAXUSDT"]?.change, isTry: false },
        { id: 'doge',      key: 'DOGEUSDT', price: dict["DOGEUSDT"]?.price, change: dict["DOGEUSDT"]?.change, isTry: false },
        { id: 'ada',       key: 'ADAUSDT',  price: dict["ADAUSDT"]?.price,  change: dict["ADAUSDT"]?.change,  isTry: false },
        { id: 'usd-try',   key: 'USD/TRY',  price: usdtTry,                 change: usdtTryChange,            isTry: true  },
        { id: 'eur-try',   key: 'EUR/TRY',  price: dict["EURUSDT"]?.price * usdtTry, change: dict["EURUSDT"]?.change || 0, isTry: true },
        // Not: GLD/TRY, PAXG (tokenize altın) üzerinden hesaplanmaktadır. Gerçek gram altın fiyatından farklı olabilir.
        { id: 'gold',      key: 'GLD/TRY',  price: (dict["PAXGUSDT"]?.price * usdtTry) / 31.1034768, change: dict["PAXGUSDT"]?.change || 0, isTry: true },
      ].filter(d => d.price);

      // Update sparklines
      setSparklines(prev => {
        const next = { ...prev };
        formattedData.forEach(d => {
          const prev_arr = next[d.key] || [];
          next[d.key] = [...prev_arr, d.price].slice(-20);
        });
        return next;
      });

      // Store prices for portfolio
      const priceMap = {};
      formattedData.forEach(d => {
        const meta = ASSET_META[d.key];
        if (meta) priceMap[meta.symbol] = d.price;
      });
      priceRef.current = priceMap;

      setData(formattedData);
      setLastUpdate(new Date());
      setApiError(null);

      // Check price alerts
      checkAlerts(priceMap);
    } catch (error) {
      console.error('Market data fetch error:', error);
      if (error.message === 'rate_limit') {
        setApiError('Binance API istek limiti aşıldı. Veriler 1 dakika sonra yenilenecek.');
      } else if (error.name === 'TimeoutError' || error.name === 'AbortError') {
        setApiError('Bağlantı zaman aşımına uğradı. İnternet bağlantınızı kontrol edin.');
      } else {
        setApiError('Piyasa verileri alınamadı. Son bilinen fiyatlar gösteriliyor.');
      }
    } finally {
      setIsUpdating(false);
    }
  };

  useEffect(() => {
    fetchMarketData();
    const interval = setInterval(fetchMarketData, 10000);
    return () => clearInterval(interval);
  }, []);

  const savePortfolio = (p) => {
    setPortfolio(p);
    localStorage.setItem('multitool_portfolio', JSON.stringify(p));
  };

  const addPortfolioItem = () => {
    if (!newAmount || isNaN(newAmount)) return;
    const updated = [...portfolio, { symbol: newAsset, amount: parseFloat(newAmount), id: Date.now() }];
    savePortfolio(updated);
    setNewAmount('');
  };

  const removePortfolioItem = (id) => savePortfolio(portfolio.filter(p => p.id !== id));

  const portfolioTotal = portfolio.reduce((sum, item) => {
    const price = priceRef.current[item.symbol] || 0;
    return sum + item.amount * price;
  }, 0);

  const cryptoSymbols = Object.entries(ASSET_META)
    .filter(([, v]) => !v.isTry)
    .map(([, v]) => v.symbol);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="max-w-6xl mx-auto p-6 mt-6">
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        {/* API Error Banner */}
        {apiError && (
          <div className="flex items-center gap-3 mb-4 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-sm">
            <span className="text-lg">⚠️</span>
            <span className="flex-1">{apiError}</span>
            <button onClick={() => setApiError(null)} className="opacity-60 hover:opacity-100 transition-opacity text-xs">✕</button>
          </div>
        )}

        {/* Altın fiyatı uyarısı */}
        <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-lg bg-yellow-500/5 border border-yellow-500/20 text-yellow-500/70 text-xs">
          <span>ℹ️</span>
          <span>Gram Altın fiyatı PAXG (tokenize altın) üzerinden hesaplanmaktadır. Gerçek gram altın fiyatından farklılık gösterebilir.</span>
        </div>

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-emerald-500/20 rounded-2xl">
              <Globe size={40} className="text-emerald-500" />
            </div>
            <div>
              <h2 className="text-3xl font-bold neon-text text-emerald-100">Canlı Market Paneli</h2>
              <p className="opacity-70 mt-1 flex items-center gap-2">
                Son Güncelleme: {lastUpdate.toLocaleTimeString()}
                <span className="relative flex h-3 w-3 ml-1">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                </span>
              </p>
            </div>
          </div>
          <div className="flex gap-3 flex-wrap">
            <button
              onClick={() => setShowPortfolio(!showPortfolio)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-colors ${showPortfolio ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40' : 'bg-slate-200 dark:bg-slate-700 hover:opacity-80'}`}
            >
              <Wallet size={18} /> Portföy
            </button>
            <button
              onClick={() => setShowAlerts(!showAlerts)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-colors relative ${showAlerts ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' : 'bg-slate-200 dark:bg-slate-700 hover:opacity-80'}`}
            >
              <Bell size={18} /> Alarmlar
              {alerts.filter(a => a.active).length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-amber-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center">
                  {alerts.filter(a => a.active).length}
                </span>
              )}
            </button>
            <button
              onClick={fetchMarketData}
              disabled={isUpdating}
              className="p-3 bg-slate-200 dark:bg-slate-700 rounded-xl hover:bg-slate-300 dark:hover:bg-slate-600 transition-all flex items-center gap-2 font-bold"
            >
              <RefreshCcw size={20} className={isUpdating ? 'animate-spin' : ''} />
              Yenile
            </button>
          </div>
        </div>

        {/* Portfolio panel */}
        <AnimatePresence>
          {showPortfolio && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mb-8"
            >
              <div className="border border-indigo-500/30 rounded-2xl p-6 bg-indigo-500/5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <Wallet size={20} className="text-indigo-400" /> Portföy Takibi
                  </h3>
                  <div className="text-right">
                    <p className="text-xs opacity-50">Toplam Değer (USD)</p>
                    <p className="text-2xl font-black text-indigo-400">
                      ${portfolioTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>

                {/* Add item */}
                <div className="flex gap-2 mb-4 flex-wrap">
                  <select
                    value={newAsset}
                    onChange={(e) => setNewAsset(e.target.value)}
                    className="bg-transparent border border-slate-600 rounded-xl px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  >
                    {cryptoSymbols.map(s => <option key={s} value={s} className="dark:bg-slate-800">{s}</option>)}
                  </select>
                  <input
                    type="number"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder="Miktar (örn: 0.5)"
                    className="flex-1 min-w-[140px] bg-transparent border border-slate-600 rounded-xl px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={addPortfolioItem}
                    disabled={!newAmount}
                    className="flex items-center gap-1.5 px-4 py-2 bg-indigo-500/20 text-indigo-400 rounded-xl font-bold text-sm hover:bg-indigo-500/30 transition-colors disabled:opacity-40"
                  >
                    <Plus size={16} /> Ekle
                  </button>
                </div>

                {/* Portfolio items */}
                {portfolio.length === 0 ? (
                  <p className="text-sm opacity-40 text-center py-4">Henüz varlık eklenmedi.</p>
                ) : (
                  <div className="space-y-2">
                    {portfolio.map(item => {
                      const price = priceRef.current[item.symbol] || 0;
                      const value = item.amount * price;
                      return (
                        <div key={item.id} className="flex items-center justify-between bg-black/10 dark:bg-white/5 rounded-xl px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-sm">{item.symbol}</span>
                            <span className="text-sm opacity-60">{item.amount}</span>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-mono font-bold text-sm">
                              ${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <button onClick={() => removePortfolioItem(item.id)} className="text-red-400 hover:text-red-300 transition-colors">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Alerts panel */}
        <AnimatePresence>
          {showAlerts && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mb-8"
            >
              <div className="border border-amber-500/30 rounded-2xl p-6 bg-amber-500/5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <Bell size={20} className="text-amber-400" /> Fiyat Alarmları
                  </h3>
                  <span className="text-xs opacity-50">{alerts.filter(a => a.active).length} aktif alarm</span>
                </div>

                {/* Add alert */}
                <div className="flex gap-2 mb-4 flex-wrap">
                  <select
                    value={newAlertSymbol}
                    onChange={e => setNewAlertSymbol(e.target.value)}
                    className="bg-transparent border border-slate-600 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-500"
                  >
                    {Object.entries(ASSET_META).filter(([, v]) => !v.isTry).map(([, v]) => (
                      <option key={v.symbol} value={v.symbol} className="dark:bg-slate-800">{v.symbol}</option>
                    ))}
                  </select>
                  <select
                    value={newAlertDir}
                    onChange={e => setNewAlertDir(e.target.value)}
                    className="bg-transparent border border-slate-600 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-500"
                  >
                    <option value="above" className="dark:bg-slate-800">▲ Üstüne çıkınca</option>
                    <option value="below" className="dark:bg-slate-800">▼ Altına düşünce</option>
                  </select>
                  <input
                    type="number"
                    value={newAlertPrice}
                    onChange={e => setNewAlertPrice(e.target.value)}
                    placeholder="Hedef fiyat ($)"
                    className="flex-1 min-w-[140px] bg-transparent border border-slate-600 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                  <button
                    onClick={addAlert}
                    disabled={!newAlertPrice}
                    className="flex items-center gap-1.5 px-4 py-2 bg-amber-500/20 text-amber-400 rounded-xl font-bold text-sm hover:bg-amber-500/30 transition-colors disabled:opacity-40"
                  >
                    <Plus size={16} /> Ekle
                  </button>
                </div>

                {/* Alert list */}
                {alerts.length === 0 ? (
                  <p className="text-sm opacity-40 text-center py-4">Henüz alarm eklenmedi.</p>
                ) : (
                  <div className="space-y-2">
                    {alerts.map(alert => {
                      const currentPrice = priceRef.current[alert.symbol];
                      return (
                        <div key={alert.id} className={`flex items-center justify-between rounded-xl px-4 py-3 ${alert.active ? 'bg-black/10 dark:bg-white/5' : 'bg-black/5 dark:bg-white/2 opacity-50'}`}>
                          <div className="flex items-center gap-3">
                            {alert.active
                              ? <BellRing size={16} className="text-amber-400 shrink-0" />
                              : <BellOff size={16} className="text-slate-500 shrink-0" />
                            }
                            <div>
                              <span className="font-bold text-sm">{alert.symbol}</span>
                              <span className="text-xs opacity-60 ml-2">
                                {alert.dir === 'above' ? '▲' : '▼'} ${alert.price.toLocaleString()}
                              </span>
                              {!alert.active && <span className="text-xs text-green-400 ml-2">✓ Tetiklendi</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            {currentPrice && alert.active && (
                              <span className="text-xs opacity-50 font-mono">
                                Şu an: ${currentPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                              </span>
                            )}
                            <button onClick={() => removeAlert(alert.id)} className="text-red-400 hover:text-red-300 transition-colors">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Market grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <AnimatePresence>
            {data.map((item, index) => {
              const meta = ASSET_META[item.key] || {};
              const isPositive = item.change >= 0;
              const sparkData = sparklines[item.key];

              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.04 }}
                  className="bg-black/5 dark:bg-white/5 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 relative overflow-hidden hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
                >
                  <div className={`absolute -right-8 -bottom-8 w-24 h-24 blur-3xl opacity-15 ${isPositive ? 'bg-green-500' : 'bg-red-500'}`}></div>

                  <div className="flex justify-between items-start mb-3 relative z-10">
                    <div>
                      <h3 className="font-bold text-base opacity-90">{meta.name || item.key}</h3>
                      <span className="text-xs font-mono opacity-40">{meta.symbol || item.key}</span>
                    </div>
                    <div className={`p-1.5 rounded-lg ${isPositive ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                      {isPositive ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                    </div>
                  </div>

                  <div className="flex items-end justify-between relative z-10">
                    <div>
                      <motion.span
                        key={item.price}
                        initial={{ opacity: 0.5, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-2xl font-black font-mono block"
                      >
                        {item.isTry ? '₺' : '$'}
                        {item.price < 1
                          ? item.price.toFixed(4)
                          : item.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </motion.span>
                      <span className={`text-xs font-bold mt-0.5 block ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
                        {isPositive ? '+' : ''}{item.change.toFixed(2)}% (24s)
                      </span>
                    </div>
                    <Sparkline data={sparkData} positive={isPositive} />
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
