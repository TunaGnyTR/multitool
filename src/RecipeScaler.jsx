import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Utensils, Users, Plus, Trash2, Save, FolderOpen, Printer, Download, X } from 'lucide-react';
import { useToast } from './Toast';

const DEFAULT_INGREDIENTS = [
  { id: 1, name: 'Un', amount: 200, unit: 'gram' },
  { id: 2, name: 'Süt', amount: 150, unit: 'ml' },
  { id: 3, name: 'Yumurta', amount: 2, unit: 'adet' },
];

const UNITS = ['gram', 'kg', 'ml', 'litre', 'adet', 'yk', 'tk', 'su bardağı', 'çay bardağı', 'tutam'];

export default function RecipeScaler() {
  const [recipeName, setRecipeName] = useState('Yeni Tarif');
  const [baseServings, setBaseServings] = useState(2);
  const [targetServings, setTargetServings] = useState(5);
  const [ingredients, setIngredients] = useState(DEFAULT_INGREDIENTS);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newUnit, setNewUnit] = useState('gram');
  const [savedRecipes, setSavedRecipes] = useState([]);
  const [showSaved, setShowSaved] = useState(false);
  const { toast } = useToast();

  const ratio = targetServings / baseServings;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('multitool_recipes') || '[]');
      setSavedRecipes(saved);
    } catch {}
  }, []);

  const addIngredient = (e) => {
    e.preventDefault();
    if (!newName || !newAmount) return;
    setIngredients([...ingredients, { id: Date.now(), name: newName, amount: parseFloat(newAmount), unit: newUnit }]);
    setNewName('');
    setNewAmount('');
  };

  const removeIngredient = (id) => setIngredients(ingredients.filter(ing => ing.id !== id));

  const saveRecipe = () => {
    const recipe = {
      id: Date.now(),
      name: recipeName,
      baseServings,
      ingredients,
      savedAt: new Date().toLocaleDateString('tr-TR'),
    };
    const updated = [recipe, ...savedRecipes.filter(r => r.name !== recipeName)].slice(0, 10);
    setSavedRecipes(updated);
    localStorage.setItem('multitool_recipes', JSON.stringify(updated));
    toast(`"${recipeName}" kaydedildi! 💾`, 'success');
  };

  const loadRecipe = (recipe) => {
    setRecipeName(recipe.name);
    setBaseServings(recipe.baseServings);
    setIngredients(recipe.ingredients);
    setShowSaved(false);
  };

  const deleteRecipe = (id) => {
    const updated = savedRecipes.filter(r => r.id !== id);
    setSavedRecipes(updated);
    localStorage.setItem('multitool_recipes', JSON.stringify(updated));
  };

  const exportRecipeJSON = () => {
    const exportObj = {
      name: recipeName,
      baseServings,
      targetServings,
      ratio: ratio.toFixed(3),
      ingredients: ingredients.map(ing => ({
        name: ing.name,
        original: `${ing.amount} ${ing.unit}`,
        scaled: `${(ing.amount * ratio).toFixed(2).replace(/\.00$/, '')} ${ing.unit}`,
      })),
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${recipeName.replace(/\s+/g, '-').toLowerCase()}-tarif.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`"${recipeName}" JSON olarak dışa aktarıldı!`, 'success');
  };

  const printRecipe = () => {
    const content = `
      <html><head><title>${recipeName}</title>
      <style>
        body { font-family: system-ui, sans-serif; max-width: 600px; margin: 40px auto; padding: 0 20px; }
        h1 { color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        th { background: #f8fafc; padding: 10px; text-align: left; border-bottom: 2px solid #e2e8f0; }
        td { padding: 10px; border-bottom: 1px solid #f1f5f9; }
        .ratio { color: #6366f1; font-weight: bold; }
        .meta { color: #64748b; font-size: 14px; margin-bottom: 16px; }
      </style></head>
      <body>
        <h1>${recipeName}</h1>
        <p class="meta">Orijinal: ${baseServings} porsiyon → Hedef: ${targetServings} porsiyon (${ratio.toFixed(2)}x)</p>
        <table>
          <thead><tr><th>Malzeme</th><th>Orijinal</th><th>Yeni Miktar</th></tr></thead>
          <tbody>
            ${ingredients.map(ing => {
              const newAmt = (ing.amount * ratio).toFixed(2).replace(/\.00$/, '');
              return `<tr><td>${ing.name}</td><td>${ing.amount} ${ing.unit}</td><td class="ratio">${newAmt} ${ing.unit}</td></tr>`;
            }).join('')}
          </tbody>
        </table>
        <p style="margin-top:24px;color:#94a3b8;font-size:12px;">MultiTool tarafından oluşturuldu</p>
      </body></html>
    `;
    const win = window.open('', '_blank');
    win.document.write(content);
    win.document.close();
    win.print();
  };

  const exportRecipe = () => {
    const text = [
      `# ${recipeName}`,
      `Orijinal: ${baseServings} porsiyon | Hedef: ${targetServings} porsiyon (${ratio.toFixed(2)}x)`,
      '',
      '## Malzemeler',
      ...ingredients.map(ing => {
        const newAmt = (ing.amount * ratio).toFixed(2).replace(/\.00$/, '');
        return `- ${ing.name}: ${ing.amount} ${ing.unit} → **${newAmt} ${ing.unit}**`;
      }),
    ].join('\n');

    const blob = new Blob([text], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${recipeName.replace(/\s+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-5xl mx-auto p-6 mt-6"
    >
      <div className="grid gap-6 md:grid-cols-12">
        {/* Left panel */}
        <div className="md:col-span-4 space-y-4">
          {/* Recipe name */}
          <div className="glass-panel p-5 rounded-3xl">
            <label className="block text-sm font-bold mb-2 opacity-70">Tarif Adı</label>
            <input
              type="text"
              value={recipeName}
              onChange={(e) => setRecipeName(e.target.value)}
              className="w-full bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-green-500 transition-colors font-bold"
            />
          </div>

          {/* Servings */}
          <div className="glass-panel p-5 rounded-3xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-green-500/20 rounded-xl">
                <Users size={20} className="text-green-500" />
              </div>
              <h2 className="text-lg font-bold">Porsiyon Ayarı</h2>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm mb-1.5 opacity-70">Orijinal Porsiyon:</label>
                <input
                  type="number" min="1"
                  value={baseServings}
                  onChange={(e) => setBaseServings(parseFloat(e.target.value) || 1)}
                  className="w-full bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-green-500 transition-colors"
                />
              </div>
              <div>
                <label className="block text-sm mb-1.5 opacity-70">Hedef Porsiyon:</label>
                <input
                  type="number" min="1"
                  value={targetServings}
                  onChange={(e) => setTargetServings(parseFloat(e.target.value) || 1)}
                  className="w-full bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-green-500 transition-colors"
                />
              </div>
              <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-center">
                <span className="block text-sm opacity-70 mb-1">Çarpan</span>
                <span className="text-3xl font-black text-green-500">{ratio.toFixed(2)}x</span>
              </div>
            </div>
          </div>

          {/* Add ingredient */}
          <form onSubmit={addIngredient} className="glass-panel p-5 rounded-3xl">
            <h3 className="text-base font-bold mb-3 flex items-center gap-2">
              <Utensils size={18} /> Malzeme Ekle
            </h3>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Malzeme Adı"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-green-500 transition-colors text-sm"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Miktar"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  className="w-1/2 bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-green-500 transition-colors text-sm"
                />
                <select
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="w-1/2 bg-transparent border-2 border-slate-300 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-green-500 transition-colors text-sm dark:text-gray-300"
                >
                  {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 p-3 bg-slate-800 dark:bg-white text-white dark:text-black rounded-xl font-bold hover:opacity-90 transition-opacity text-sm"
              >
                <Plus size={18} /> Ekle
              </button>
            </div>
          </form>

          {/* Action buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={saveRecipe}
              className="flex items-center justify-center gap-1.5 py-3 bg-green-500/20 text-green-400 rounded-xl font-bold text-sm hover:bg-green-500/30 transition-colors"
            >
              <Save size={16} /> Kaydet
            </button>
            <button
              onClick={() => setShowSaved(!showSaved)}
              className="flex items-center justify-center gap-1.5 py-3 bg-slate-200 dark:bg-slate-700 rounded-xl font-bold text-sm hover:opacity-80 transition-opacity"
            >
              <FolderOpen size={16} /> Yükle ({savedRecipes.length})
            </button>
            <button
              onClick={printRecipe}
              className="flex items-center justify-center gap-1.5 py-3 bg-slate-200 dark:bg-slate-700 rounded-xl font-bold text-sm hover:opacity-80 transition-opacity"
            >
              <Printer size={16} /> Yazdır
            </button>
            <button
              onClick={exportRecipe}
              className="flex items-center justify-center gap-1.5 py-3 bg-indigo-500/20 text-indigo-400 rounded-xl font-bold text-sm hover:bg-indigo-500/30 transition-colors"
              aria-label="Markdown olarak dışa aktar"
            >
              <Download size={16} /> .md
            </button>
            <button
              onClick={exportRecipeJSON}
              className="flex items-center justify-center gap-1.5 py-3 bg-green-500/20 text-green-400 rounded-xl font-bold text-sm hover:bg-green-500/30 transition-colors"
              aria-label="JSON olarak dışa aktar"
            >
              <Download size={16} /> .json
            </button>
          </div>
        </div>

        {/* Right panel */}
        <div className="md:col-span-8 space-y-4">
          {/* Saved recipes panel */}
          <AnimatePresence>
            {showSaved && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="glass-panel p-5 rounded-3xl border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold">Kayıtlı Tarifler</h3>
                    <button onClick={() => setShowSaved(false)} className="text-slate-400 hover:text-slate-200">
                      <X size={18} />
                    </button>
                  </div>
                  {savedRecipes.length === 0 ? (
                    <p className="text-sm opacity-40 text-center py-4">Henüz kayıtlı tarif yok.</p>
                  ) : (
                    <div className="space-y-2">
                      {savedRecipes.map(r => (
                        <div key={r.id} className="flex items-center justify-between bg-black/5 dark:bg-white/5 rounded-xl px-4 py-3">
                          <div>
                            <p className="font-bold text-sm">{r.name}</p>
                            <p className="text-xs opacity-50">{r.ingredients.length} malzeme • {r.savedAt}</p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => loadRecipe(r)}
                              className="px-3 py-1.5 bg-green-500/20 text-green-400 rounded-lg text-xs font-bold hover:bg-green-500/30 transition-colors"
                            >
                              Yükle
                            </button>
                            <button
                              onClick={() => deleteRecipe(r.id)}
                              className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Ingredients table */}
          <div className="glass-panel p-6 rounded-3xl">
            <h2 className="text-xl font-bold mb-5 flex items-center gap-3">
              <Utensils className="text-green-500" />
              {recipeName} — Güncellenmiş Liste
            </h2>

            <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left">
                <thead className="bg-slate-100 dark:bg-slate-800/50">
                  <tr>
                    <th className="p-4 font-semibold">Malzeme</th>
                    <th className="p-4 font-semibold opacity-70">{baseServings} Porsiyon</th>
                    <th className="p-4 font-semibold text-green-600 dark:text-green-400">{targetServings} Porsiyon</th>
                    <th className="p-4 w-14 text-center">Sil</th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence>
                    {ingredients.map((ing) => {
                      const newAmt = (ing.amount * ratio).toFixed(2).replace(/\.00$/, '');
                      return (
                        <motion.tr
                          key={ing.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          className="border-t border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="p-4 font-medium">{ing.name}</td>
                          <td className="p-4 opacity-60">{ing.amount} {ing.unit}</td>
                          <td className="p-4 font-bold text-green-600 dark:text-green-400 bg-green-500/5">
                            {newAmt} {ing.unit}
                          </td>
                          <td className="p-4 text-center">
                            <button
                              onClick={() => removeIngredient(ing.id)}
                              className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                  {ingredients.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-8 text-center opacity-40">
                        Henüz malzeme eklenmemiş.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}