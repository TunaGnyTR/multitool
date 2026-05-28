import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { FileText, Eye, Edit3, Bold, Italic, Heading1, Heading2, Link as LinkIcon, Code, List, Quote, Download, Trash2, Save, Clock } from 'lucide-react';

const AUTOSAVE_KEY = 'multitool_markdown_draft';
const AUTOSAVE_INTERVAL = 30000; // 30 saniye
const DEBOUNCE_MS = 2000;       // 2 saniye — daha hızlı kayıt

const SAMPLE = `# Merhaba Dünya

Bu bir **Canlı Markdown Editörü**. Solda yazın, sağda anında görün.

## Özellikler

- **Kalın** ve *italik* metin
- Başlıklar (H1, H2, H3)
- [Bağlantılar](https://multitool.app)
- \`satır içi kod\`
- Kod blokları
- Alıntılar

## Kod Örneği

\`\`\`javascript
function merhaba(isim) {
  return \`Merhaba, \${isim}!\`;
}
console.log(merhaba("Dünya"));
\`\`\`

> Bu bir alıntıdır. Önemli notlar için kullanılır.

*İtalik yazı* ve **kalın yazı** bir arada da kullanılabilir.
`;

function parseMarkdown(mdText) {
  let html = mdText
    // Code blocks (must come before inline code)
    .replace(/```(\w*)\n?([\s\S]*?)```/gm, (_, lang, code) => {
      const escaped = code.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `<pre class="bg-slate-800 text-green-300 rounded-xl p-4 my-3 overflow-x-auto text-sm font-mono leading-relaxed"><code>${escaped.trim()}</code></pre>`;
    })
    // Inline code
    .replace(/`([^`]+)`/g, '<code class="bg-slate-700 text-pink-300 px-1.5 py-0.5 rounded text-sm font-mono">$1</code>')
    // Headings
    .replace(/^### (.*$)/gim, '<h3 class="text-xl font-bold mt-5 mb-2 text-slate-100">$1</h3>')
    .replace(/^## (.*$)/gim, '<h2 class="text-2xl font-bold mt-6 mb-3 border-b border-slate-600 pb-1 text-slate-100">$1</h2>')
    .replace(/^# (.*$)/gim, '<h1 class="text-4xl font-black mt-6 mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">$1</h1>')
    // Blockquote
    .replace(/^> (.*$)/gim, '<blockquote class="border-l-4 border-indigo-500 pl-4 py-1 italic bg-indigo-500/10 rounded-r-lg my-3 text-slate-300">$1</blockquote>')
    // Bold + Italic
    .replace(/\*\*\*(.*?)\*\*\*/gim, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.*?)\*\*/gim, '<strong class="font-bold text-white">$1</strong>')
    .replace(/\*(.*?)\*/gim, '<em class="italic text-slate-300">$1</em>')
    // Images
    .replace(/!\[(.*?)\]\((.*?)\)/gim, "<img alt='$1' src='$2' class='max-w-full rounded-lg my-3 shadow-lg' />")
    // Links
    .replace(/\[(.*?)\]\((.*?)\)/gim, "<a href='$2' target='_blank' rel='noopener' class='text-indigo-400 hover:text-indigo-300 underline underline-offset-2'>$1</a>")
    // Unordered list items
    .replace(/^\- (.*$)/gim, '<li class="ml-5 list-disc my-0.5 text-slate-200">$1</li>')
    // Ordered list items
    .replace(/^\d+\. (.*$)/gim, '<li class="ml-5 list-decimal my-0.5 text-slate-200">$1</li>')
    // Horizontal rule
    .replace(/^---$/gim, '<hr class="border-slate-600 my-4" />')
    // Line breaks
    .replace(/\n\n/g, '</p><p class="my-2">')
    .replace(/\n/g, '<br />');

  // Wrap consecutive li items in ul
  html = html.replace(/(<li.*?<\/li>(\s*<br \/>)*)+/gim, (match) => `<ul class="my-2">${match}</ul>`);

  return `<p class="my-2">${html}</p>`;
}

const TOOLBAR_ACTIONS = [
  { icon: Bold, label: 'Kalın', wrap: ['**', '**'], placeholder: 'kalın metin' },
  { icon: Italic, label: 'İtalik', wrap: ['*', '*'], placeholder: 'italik metin' },
  { icon: Heading1, label: 'Başlık 1', prefix: '# ', placeholder: 'Başlık' },
  { icon: Heading2, label: 'Başlık 2', prefix: '## ', placeholder: 'Alt Başlık' },
  { icon: LinkIcon, label: 'Bağlantı', wrap: ['[', '](https://)'], placeholder: 'bağlantı metni' },
  { icon: Code, label: 'Kod', wrap: ['`', '`'], placeholder: 'kod' },
  { icon: List, label: 'Liste', prefix: '- ', placeholder: 'liste öğesi' },
  { icon: Quote, label: 'Alıntı', prefix: '> ', placeholder: 'alıntı' },
];

export default function MarkdownEditor() {
  const [markdown, setMarkdown] = useState(() => {
    try {
      const saved = localStorage.getItem(AUTOSAVE_KEY);
      return saved || SAMPLE;
    } catch { return SAMPLE; }
  });
  const [view, setView] = useState('split'); // 'split' | 'edit' | 'preview'
  const [lastSaved, setLastSaved] = useState(null);
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved'
  const textareaRef = useRef(null);
  const autosaveRef = useRef(null);

  const saveToStorage = useCallback((text) => {
    try {
      localStorage.setItem(AUTOSAVE_KEY, text);
      setLastSaved(new Date());
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch {}
  }, []);

  // Autosave every 30 seconds
  useEffect(() => {
    autosaveRef.current = setInterval(() => {
      setSaveStatus('saving');
      setTimeout(() => saveToStorage(markdown), 300);
    }, AUTOSAVE_INTERVAL);
    return () => clearInterval(autosaveRef.current);
  }, [markdown, saveToStorage]);

  // Also save on change with debounce (5s)
  const debounceRef = useRef(null);
  const handleMarkdownChange = (val) => {
    setMarkdown(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => saveToStorage(val), DEBOUNCE_MS);
  };

  const insertMarkdown = (action) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = markdown.slice(start, end) || action.placeholder || '';

    let newText;
    let newCursorStart;
    let newCursorEnd;

    if (action.wrap) {
      const [before, after] = action.wrap;
      newText = markdown.slice(0, start) + before + selected + after + markdown.slice(end);
      newCursorStart = start + before.length;
      newCursorEnd = newCursorStart + selected.length;
    } else if (action.prefix) {
      // Insert at beginning of line
      const lineStart = markdown.lastIndexOf('\n', start - 1) + 1;
      newText = markdown.slice(0, lineStart) + action.prefix + markdown.slice(lineStart);
      newCursorStart = start + action.prefix.length;
      newCursorEnd = newCursorStart;
    }

    setMarkdown(newText);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(newCursorStart, newCursorEnd);
    }, 0);
  };

  const insertCodeBlock = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const block = '\n```javascript\n// kodunuz buraya\n```\n';
    const newText = markdown.slice(0, start) + block + markdown.slice(start);
    setMarkdown(newText);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + block.length, start + block.length);
    }, 0);
  };

  const exportHTML = () => {
    const html = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Markdown Export</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #1e293b; }
    h1,h2,h3 { margin-top: 1.5em; }
    pre { background: #1e293b; color: #86efac; padding: 1em; border-radius: 8px; overflow-x: auto; }
    code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
    blockquote { border-left: 4px solid #6366f1; padding-left: 1em; color: #64748b; }
    a { color: #6366f1; }
    img { max-width: 100%; border-radius: 8px; }
  </style>
</head>
<body>
${parseMarkdown(markdown)}
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportMD = () => {
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const wordCount = markdown.trim() ? markdown.trim().split(/\s+/).length : 0;
  const charCount = markdown.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-7xl mx-auto p-4 mt-4"
      style={{ height: 'calc(100vh - 8rem)' }}
    >
      <div className="glass-panel rounded-3xl p-4 h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-teal-500/20 rounded-xl">
              <FileText size={24} className="text-teal-500" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Markdown Editörü</h2>
              <p className="text-xs opacity-40">{wordCount} kelime • {charCount} karakter</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Autosave indicator */}
            <div className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg transition-all ${
              saveStatus === 'saving' ? 'text-amber-400 bg-amber-500/10' :
              saveStatus === 'saved'  ? 'text-green-400 bg-green-500/10' :
              'text-slate-400 opacity-50'
            }`}>
              {saveStatus === 'saving' ? (
                <><Clock size={12} className="animate-spin" /> Kaydediliyor...</>
              ) : saveStatus === 'saved' ? (
                <><Save size={12} /> Kaydedildi</>
              ) : lastSaved ? (
                <><Clock size={12} /> {lastSaved.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</>
              ) : null}
            </div>

            {/* Manual save */}
            <button
              onClick={() => saveToStorage(markdown)}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-teal-500/10 text-teal-400 hover:bg-teal-500/20 transition-colors text-xs font-bold"
              title="Şimdi Kaydet (Ctrl+S)"
            >
              <Save size={13} /> Kaydet
            </button>

            {/* View toggle */}
            <div className="flex bg-slate-200 dark:bg-slate-800 rounded-xl p-1 gap-1">
              {[['split', 'İkili'], ['edit', 'Düzenle'], ['preview', 'Önizle']].map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${view === v ? 'bg-white dark:bg-slate-700 shadow-sm' : 'opacity-60 hover:opacity-100'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Export buttons */}
            <button
              onClick={exportMD}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:opacity-80 transition-opacity text-xs font-bold"
            >
              <Download size={14} /> .md
            </button>
            <button
              onClick={exportHTML}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-500/20 text-teal-400 hover:bg-teal-500/30 transition-colors text-xs font-bold"
            >
              <Download size={14} /> HTML
            </button>
            <button
              onClick={() => { setMarkdown(''); localStorage.removeItem(AUTOSAVE_KEY); }}
              className="p-2 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors"
              title="Temizle"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1 mb-3 p-2 bg-slate-100 dark:bg-slate-800/50 rounded-xl">
          {TOOLBAR_ACTIONS.map((action) => (
            <button
              key={action.label}
              onClick={() => insertMarkdown(action)}
              title={action.label}
              className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-slate-600 dark:text-slate-300"
            >
              <action.icon size={16} />
            </button>
          ))}
          <div className="w-px h-5 bg-slate-300 dark:bg-slate-600 mx-1" />
          <button
            onClick={insertCodeBlock}
            title="Kod Bloğu"
            className="px-2 py-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-xs font-mono font-bold text-slate-600 dark:text-slate-300"
          >
            {'</>'}
          </button>
        </div>

        {/* Editor area */}
        <div className={`flex-1 grid gap-4 min-h-0 ${view === 'split' ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {/* Editor */}
          {(view === 'split' || view === 'edit') && (
            <div className="flex flex-col h-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-black/20 overflow-hidden">
              <div className="px-4 py-2 bg-slate-200 dark:bg-slate-800 font-bold flex items-center gap-2 border-b border-slate-300 dark:border-slate-700 text-sm shrink-0">
                <Edit3 size={14} /> Markdown
              </div>
              <textarea
                ref={textareaRef}
                className="flex-1 w-full p-4 bg-transparent outline-none resize-none font-mono text-sm leading-relaxed text-slate-800 dark:text-slate-200"
                value={markdown}
                onChange={(e) => handleMarkdownChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                    e.preventDefault();
                    saveToStorage(markdown);
                  }
                }}
                spellCheck={false}
              />
            </div>
          )}

          {/* Preview */}
          {(view === 'split' || view === 'preview') && (
            <div className="flex flex-col h-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 overflow-hidden">
              <div className="px-4 py-2 bg-slate-200 dark:bg-slate-800 font-bold flex items-center gap-2 border-b border-slate-300 dark:border-slate-700 text-sm shrink-0">
                <Eye size={14} /> Önizleme
              </div>
              <div
                className="flex-1 overflow-auto p-6 text-slate-900 dark:text-slate-100 prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: parseMarkdown(markdown) }}
              />
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}