import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Ruler, ArrowRightLeft } from 'lucide-react';

const CATEGORIES = {
  length: {
    label: 'Uzunluk',
    icon: '📏',
    units: {
      mm: { label: 'Milimetre (mm)', factor: 0.001 },
      cm: { label: 'Santimetre (cm)', factor: 0.01 },
      m: { label: 'Metre (m)', factor: 1 },
      km: { label: 'Kilometre (km)', factor: 1000 },
      inch: { label: 'İnç (in)', factor: 0.0254 },
      ft: { label: 'Fit (ft)', factor: 0.3048 },
      yard: { label: 'Yarda (yd)', factor: 0.9144 },
      mile: { label: 'Mil (mi)', factor: 1609.344 },
    },
  },
  weight: {
    label: 'Ağırlık',
    icon: '⚖️',
    units: {
      mg: { label: 'Miligram (mg)', factor: 0.000001 },
      g: { label: 'Gram (g)', factor: 0.001 },
      kg: { label: 'Kilogram (kg)', factor: 1 },
      ton: { label: 'Ton (t)', factor: 1000 },
      oz: { label: 'Ons (oz)', factor: 0.0283495 },
      lb: { label: 'Pound (lb)', factor: 0.453592 },
    },
  },
  temperature: {
    label: 'Sıcaklık',
    icon: '🌡️',
    units: {
      c: { label: 'Celsius (°C)' },
      f: { label: 'Fahrenheit (°F)' },
      k: { label: 'Kelvin (K)' },
    },
  },
  area: {
    label: 'Alan',
    icon: '⬛',
    units: {
      mm2: { label: 'mm²', factor: 0.000001 },
      cm2: { label: 'cm²', factor: 0.0001 },
      m2: { label: 'm²', factor: 1 },
      km2: { label: 'km²', factor: 1000000 },
      ha: { label: 'Hektar (ha)', factor: 10000 },
      acre: { label: 'Dönüm (acre)', factor: 4046.86 },
      ft2: { label: 'ft²', factor: 0.092903 },
    },
  },
  volume: {
    label: 'Hacim',
    icon: '🧊',
    units: {
      ml: { label: 'Mililitre (ml)', factor: 0.001 },
      l: { label: 'Litre (L)', factor: 1 },
      m3: { label: 'm³', factor: 1000 },
      cup: { label: 'Bardak (cup)', factor: 0.236588 },
      pint: { label: 'Pint (pt)', factor: 0.473176 },
      gallon: { label: 'Galon (gal)', factor: 3.78541 },
      floz: { label: 'fl oz', factor: 0.0295735 },
    },
  },
  speed: {
    label: 'Hız',
    icon: '💨',
    units: {
      ms: { label: 'm/s', factor: 1 },
      kmh: { label: 'km/sa (km/h)', factor: 0.277778 },
      mph: { label: 'mil/sa (mph)', factor: 0.44704 },
      knot: { label: 'Deniz mili/sa (knot)', factor: 0.514444 },
    },
  },
  data: {
    label: 'Veri',
    icon: '💾',
    units: {
      bit: { label: 'Bit', factor: 1 },
      byte: { label: 'Byte (B)', factor: 8 },
      kb: { label: 'Kilobayt (KB)', factor: 8192 },
      mb: { label: 'Megabayt (MB)', factor: 8388608 },
      gb: { label: 'Gigabayt (GB)', factor: 8589934592 },
      tb: { label: 'Terabayt (TB)', factor: 8796093022208 },
    },
  },
};

function convertTemp(value, from, to) {
  let celsius;
  if (from === 'c') celsius = value;
  else if (from === 'f') celsius = (value - 32) * 5 / 9;
  else celsius = value - 273.15;

  if (to === 'c') return celsius;
  if (to === 'f') return celsius * 9 / 5 + 32;
  return celsius + 273.15;
}

function convert(value, from, to, category) {
  if (isNaN(value)) return '';
  if (from === to) return value;

  if (category === 'temperature') {
    return convertTemp(value, from, to);
  }

  const units = CATEGORIES[category].units;
  const inBase = value * units[from].factor;
  return inBase / units[to].factor;
}

function formatResult(num) {
  if (num === '' || num === null || num === undefined) return '';
  const n = Number(num);
  if (isNaN(n)) return '';
  if (Math.abs(n) >= 1e9 || (Math.abs(n) < 0.0001 && n !== 0)) {
    return n.toExponential(6);
  }
  return parseFloat(n.toPrecision(10)).toString();
}

export default function UnitConverter() {
  const [category, setCategory] = useState('length');
  const [fromUnit, setFromUnit] = useState('m');
  const [toUnit, setToUnit] = useState('ft');
  const [fromValue, setFromValue] = useState('1');
  const [toValue, setToValue] = useState('');

  const cat = CATEGORIES[category];
  const unitKeys = Object.keys(cat.units);

  const handleCategoryChange = (cat) => {
    setCategory(cat);
    const keys = Object.keys(CATEGORIES[cat].units);
    setFromUnit(keys[0]);
    setToUnit(keys[1] || keys[0]);
    setFromValue('1');
    setToValue('');
  };

  const handleFromChange = (val) => {
    setFromValue(val);
    const result = convert(parseFloat(val), fromUnit, toUnit, category);
    setToValue(result === '' ? '' : formatResult(result));
  };

  const handleToChange = (val) => {
    setToValue(val);
    const result = convert(parseFloat(val), toUnit, fromUnit, category);
    setFromValue(result === '' ? '' : formatResult(result));
  };

  const handleFromUnit = (unit) => {
    setFromUnit(unit);
    const result = convert(parseFloat(fromValue), unit, toUnit, category);
    setToValue(result === '' ? '' : formatResult(result));
  };

  const handleToUnit = (unit) => {
    setToUnit(unit);
    const result = convert(parseFloat(fromValue), fromUnit, unit, category);
    setToValue(result === '' ? '' : formatResult(result));
  };

  const swap = () => {
    setFromUnit(toUnit);
    setToUnit(fromUnit);
    setFromValue(toValue);
    const result = convert(parseFloat(toValue), toUnit, fromUnit, category);
    setToValue(result === '' ? '' : formatResult(result));
  };

  // Recalculate when units change
  React.useEffect(() => {
    if (fromValue !== '') {
      const result = convert(parseFloat(fromValue), fromUnit, toUnit, category);
      setToValue(result === '' ? '' : formatResult(result));
    }
  }, [fromUnit, toUnit, category]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-3xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="p-4 bg-sky-500/20 rounded-2xl">
            <Ruler size={40} className="text-sky-400" />
          </div>
          <div>
            <h2 className="text-3xl font-bold neon-text text-sky-100">Birim Dönüştürücü</h2>
            <p className="opacity-70 mt-1">Uzunluk, ağırlık, sıcaklık ve daha fazlası.</p>
          </div>
        </div>

        {/* Category tabs */}
        <div className="flex flex-wrap gap-2 mb-8">
          {Object.entries(CATEGORIES).map(([key, val]) => (
            <button
              key={key}
              onClick={() => handleCategoryChange(key)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
                category === key
                  ? 'bg-sky-500/20 text-sky-400 border border-sky-500/40'
                  : 'bg-slate-200 dark:bg-slate-800 hover:opacity-80'
              }`}
            >
              <span>{val.icon}</span>
              {val.label}
            </button>
          ))}
        </div>

        {/* Converter */}
        <div className="flex flex-col md:flex-row items-center gap-4">
          {/* From */}
          <div className="flex-1 w-full space-y-2">
            <select
              value={fromUnit}
              onChange={(e) => handleFromUnit(e.target.value)}
              className="w-full bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-sky-500 transition-colors text-sm"
            >
              {unitKeys.map(k => (
                <option key={k} value={k} className="dark:bg-slate-800">
                  {cat.units[k].label}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={fromValue}
              onChange={(e) => handleFromChange(e.target.value)}
              placeholder="0"
              className="w-full bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-4 text-2xl font-bold outline-none focus:border-sky-500 transition-colors font-mono"
            />
          </div>

          {/* Swap button */}
          <button
            onClick={swap}
            className="p-3 rounded-xl bg-sky-500/20 text-sky-400 hover:bg-sky-500/30 transition-colors shrink-0"
            title="Değiştir"
          >
            <ArrowRightLeft size={22} />
          </button>

          {/* To */}
          <div className="flex-1 w-full space-y-2">
            <select
              value={toUnit}
              onChange={(e) => handleToUnit(e.target.value)}
              className="w-full bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-sky-500 transition-colors text-sm"
            >
              {unitKeys.map(k => (
                <option key={k} value={k} className="dark:bg-slate-800">
                  {cat.units[k].label}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={toValue}
              onChange={(e) => handleToChange(e.target.value)}
              placeholder="0"
              className="w-full bg-transparent border-2 border-sky-500/50 rounded-xl p-4 text-2xl font-bold outline-none focus:border-sky-500 transition-colors font-mono text-sky-400"
            />
          </div>
        </div>

        {/* Quick reference table */}
        {fromValue && toValue && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800"
          >
            <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800/50 text-sm font-bold border-b border-slate-200 dark:border-slate-700">
              Hızlı Referans — 1 {cat.units[fromUnit]?.label.split(' ')[0]} =
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {unitKeys.filter(k => k !== fromUnit).map(k => {
                const result = convert(1, fromUnit, k, category);
                return (
                  <div key={k} className="flex justify-between items-center px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                    <span className="text-sm opacity-70">{cat.units[k].label}</span>
                    <span className="font-mono font-bold text-sm">{formatResult(result)}</span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}