import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Code, ArrowRight, Copy, Check, WrapText, Info } from 'lucide-react';
import { useToast } from './Toast';

// ─── Syntax highlighter (no external deps) ───────────────────────────────────

const TOKEN_RULES = {
  comment:   { pattern: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g,          cls: 'text-slate-400 italic' },
  string:    { pattern: /(["'`](?:\\.|(?!\1)[^\\])*\1)/g,           cls: 'text-green-400' },
  keyword:   { pattern: /\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|delete|typeof|instanceof|in|of|import|export|default|from|class|extends|super|this|async|await|try|catch|finally|throw|void|null|undefined|true|false|type|interface|enum|implements|declare|namespace|module|abstract|readonly|private|public|protected|static|override)\b/g, cls: 'text-purple-400 font-semibold' },
  number:    { pattern: /\b(\d+\.?\d*)\b/g,                         cls: 'text-amber-400' },
  type:      { pattern: /\b(string|number|boolean|any|void|never|unknown|object|Array|Promise|Record|Partial|Required|Readonly|Pick|Omit|Map|Set)\b/g, cls: 'text-cyan-400' },
  decorator: { pattern: /(@\w+)/g,                                   cls: 'text-pink-400' },
  tag:       { pattern: /(<\/?[\w.]+(?:\s[^>]*)?\/?>)/g,            cls: 'text-blue-400' },
  attr:      { pattern: /\b(className|htmlFor|onClick|onChange|onSubmit|style|key|ref|id|src|href|alt|type|value|placeholder|disabled|checked)\b/g, cls: 'text-sky-300' },
  fn:        { pattern: /\b([a-zA-Z_$][\w$]*)\s*(?=\()/g,          cls: 'text-yellow-300' },
  punct:     { pattern: /([{}[\]();,.])/g,                           cls: 'text-slate-300' },
};

function tokenize(code, lang) {
  if (!code) return [];
  return code.split('\n').map((line, lineIdx) => {
    const segments = [{ text: line, cls: '' }];

    const applyRule = (ruleName, pattern, cls) => {
      const result = [];
      for (const seg of segments) {
        if (seg.cls) { result.push(seg); continue; }
        const text = seg.text;
        let lastIndex = 0;
        const re = new RegExp(pattern.source, pattern.flags.replace('g', '') + 'g');
        let match;
        while ((match = re.exec(text)) !== null) {
          if (match.index > lastIndex) result.push({ text: text.slice(lastIndex, match.index), cls: '' });
          result.push({ text: match[0], cls });
          lastIndex = match.index + match[0].length;
        }
        if (lastIndex < text.length) result.push({ text: text.slice(lastIndex), cls: '' });
        if (result.length === 0) result.push(seg);
      }
      segments.length = 0;
      segments.push(...result);
    };

    applyRule('comment', TOKEN_RULES.comment.pattern, TOKEN_RULES.comment.cls);
    applyRule('string', TOKEN_RULES.string.pattern, TOKEN_RULES.string.cls);
    if (lang === 'jsx' || lang === 'html') {
      applyRule('tag', TOKEN_RULES.tag.pattern, TOKEN_RULES.tag.cls);
      applyRule('attr', TOKEN_RULES.attr.pattern, TOKEN_RULES.attr.cls);
    }
    applyRule('keyword', TOKEN_RULES.keyword.pattern, TOKEN_RULES.keyword.cls);
    applyRule('type', TOKEN_RULES.type.pattern, TOKEN_RULES.type.cls);
    applyRule('decorator', TOKEN_RULES.decorator.pattern, TOKEN_RULES.decorator.cls);
    applyRule('number', TOKEN_RULES.number.pattern, TOKEN_RULES.number.cls);
    applyRule('fn', TOKEN_RULES.fn.pattern, TOKEN_RULES.fn.cls);
    applyRule('punct', TOKEN_RULES.punct.pattern, TOKEN_RULES.punct.cls);

    return { lineIdx, segments };
  });
}

function CodeBlock({ code, lang, lineNumbers = true }) {
  const lines = useMemo(() => tokenize(code, lang), [code, lang]);
  if (!code) return null;
  return (
    <div className="flex h-full overflow-auto font-mono text-sm leading-6">
      {lineNumbers && (
        <div className="select-none text-right pr-4 text-slate-500 dark:text-slate-600 border-r border-slate-200 dark:border-slate-700 min-w-[3rem] pt-4 pb-4">
          {lines.map((_, i) => (
            <div key={i} className="px-2">{i + 1}</div>
          ))}
        </div>
      )}
      <pre className="flex-1 p-4 overflow-x-auto whitespace-pre">
        {lines.map(({ lineIdx, segments }) => (
          <div key={lineIdx}>
            {segments.map((seg, si) =>
              seg.cls
                ? <span key={si} className={seg.cls}>{seg.text}</span>
                : <span key={si}>{seg.text}</span>
            )}
            {'\n'}
          </div>
        ))}
      </pre>
    </div>
  );
}

// ─── Conversion functions ────────────────────────────────────────────────────

function htmlToJsx(html) {
  return html
    .replace(/class=/g, 'className=')
    .replace(/for=/g, 'htmlFor=')
    .replace(/tabindex=/g, 'tabIndex=')
    .replace(/onclick=/gi, 'onClick=')
    .replace(/onchange=/gi, 'onChange=')
    .replace(/onsubmit=/gi, 'onSubmit=')
    .replace(/oninput=/gi, 'onInput=')
    .replace(/onfocus=/gi, 'onFocus=')
    .replace(/onblur=/gi, 'onBlur=')
    .replace(/onkeydown=/gi, 'onKeyDown=')
    .replace(/onkeyup=/gi, 'onKeyUp=')
    .replace(/style="([^"]*)"/g, (_, s) => {
      const obj = s.split(';').filter(Boolean).map(rule => {
        const [prop, val] = rule.split(':').map(x => x.trim());
        const camel = prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        return `${camel}: '${val}'`;
      }).join(', ');
      return `style={{ ${obj} }}`;
    })
    .replace(/<img((?:[^>](?!\/>))*)>/g, (_, p1) => `<img${p1} />`)
    .replace(/<input((?:[^>](?!\/>))*)>/g, (_, p1) => `<input${p1} />`)
    .replace(/<br\s*>/g, '<br />')
    .replace(/<hr\s*>/g, '<hr />')
    .replace(/<!--([\s\S]*?)-->/g, '{/* $1 */}');
}

function jsToTs(js) {
  let result = js;

  result = result.replace(/\bvar\b/g, 'let');

  result = result.replace(
    /^(export\s+)?(async\s+)?function\s+(\w+)\s*\(([^)]*)\)/gm,
    (match, exp = '', async_ = '', name, params) => {
      const typedParams = typeParams(params);
      const retType = async_ ? 'Promise<void>' : 'void';
      return `${exp}${async_}function ${name}(${typedParams}): ${retType}`;
    }
  );

  result = result.replace(
    /^(export\s+)?const\s+(\w+)\s*=\s*(async\s*)?\(([^)]*)\)\s*=>/gm,
    (match, exp = '', name, async_ = '', params) => {
      const typedParams = typeParams(params);
      const retType = async_ ? 'Promise<void>' : 'void';
      return `${exp}const ${name} = ${async_}(${typedParams}): ${retType} =>`;
    }
  );

  result = result.replace(/^(export\s+)?const\s+(\w+)\s*=\s*\[/gm, (m, exp = '', name) => {
    return `${exp}const ${name}: any[] = [`;
  });

  result = result.replace(/^(export\s+)?const\s+(\w+)\s*=\s*\{/gm, (m, exp = '', name) => {
    return `${exp}const ${name}: Record<string, any> = {`;
  });

  result = result.replace(/^let\s+(\w+)\s*=\s*(['"`])/gm, 'let $1: string = $2');
  result = result.replace(/^let\s+(\w+)\s*=\s*(\d)/gm, 'let $1: number = $2');
  result = result.replace(/^let\s+(\w+)\s*=\s*(true|false)/gm, 'let $1: boolean = $2');
  result = result.replace(/^let\s+(\w+)\s*(?!=)/gm, 'let $1: any');

  if (/<[A-Z]/.test(result) && !result.includes('import React')) {
    result = `import React from 'react';\n` + result;
  }

  return result;
}

function typeParams(params) {
  return params.split(',').map(p => {
    const trimmed = p.trim();
    if (!trimmed) return trimmed;
    if (trimmed.includes(':')) return trimmed;
    if (trimmed.startsWith('...')) return `${trimmed}: any[]`;
    if (/^(is|has|can|should|show|hide|enable|disable)\w*$/i.test(trimmed)) return `${trimmed}: boolean`;
    if (/^(id|count|index|num|size|width|height|age|year|page)$/i.test(trimmed)) return `${trimmed}: number`;
    if (/^(name|title|label|text|str|msg|message|url|path|key|value|type)$/i.test(trimmed)) return `${trimmed}: string`;
    if (/^(cb|callback|fn|handler|on[A-Z])/.test(trimmed)) return `${trimmed}: () => void`;
    if (/^(items|list|arr|array|data)\w*$/i.test(trimmed)) return `${trimmed}: any[]`;
    if (/^(obj|options|config|props|params|args)\w*$/i.test(trimmed)) return `${trimmed}: Record<string, any>`;
    return `${trimmed}: any`;
  }).join(', ');
}

// Düzeltilmiş CSS→Tailwind: yorum yerine temiz className listesi üretir
function cssToTailwind(css) {
  const map = {
    'display: flex': 'flex',
    'display: block': 'block',
    'display: inline': 'inline',
    'display: inline-flex': 'inline-flex',
    'display: grid': 'grid',
    'display: none': 'hidden',
    'flex-direction: column': 'flex-col',
    'flex-direction: row': 'flex-row',
    'align-items: center': 'items-center',
    'align-items: flex-start': 'items-start',
    'align-items: flex-end': 'items-end',
    'justify-content: center': 'justify-center',
    'justify-content: space-between': 'justify-between',
    'justify-content: flex-end': 'justify-end',
    'justify-content: flex-start': 'justify-start',
    'font-weight: bold': 'font-bold',
    'font-weight: 700': 'font-bold',
    'font-weight: 600': 'font-semibold',
    'font-weight: 500': 'font-medium',
    'text-align: center': 'text-center',
    'text-align: left': 'text-left',
    'text-align: right': 'text-right',
    'cursor: pointer': 'cursor-pointer',
    'overflow: hidden': 'overflow-hidden',
    'overflow: auto': 'overflow-auto',
    'position: relative': 'relative',
    'position: absolute': 'absolute',
    'position: fixed': 'fixed',
    'position: sticky': 'sticky',
    'width: 100%': 'w-full',
    'height: 100%': 'h-full',
    'width: 100vw': 'w-screen',
    'height: 100vh': 'h-screen',
    'border-radius: 9999px': 'rounded-full',
    'border-radius: 0.25rem': 'rounded',
    'border-radius: 0.5rem': 'rounded-lg',
    'border-radius: 0.75rem': 'rounded-xl',
    'border-radius: 1rem': 'rounded-2xl',
    'opacity: 0': 'opacity-0',
    'opacity: 0.5': 'opacity-50',
    'opacity: 1': 'opacity-100',
    'pointer-events: none': 'pointer-events-none',
    'user-select: none': 'select-none',
    'white-space: nowrap': 'whitespace-nowrap',
    'text-overflow: ellipsis': 'truncate',
    'box-sizing: border-box': 'box-border',
    'transition: all': 'transition-all',
    'transition: colors': 'transition-colors',
  };

  // Her CSS bloğunu ayrıştır ve Tailwind class listesi üret
  const blocks = css.match(/[^{}]+\{[^}]*\}/g) || [css];
  const results = blocks.map(block => {
    const selectorMatch = block.match(/^([^{]+)\{/);
    const selector = selectorMatch ? selectorMatch[1].trim() : '';
    const bodyMatch = block.match(/\{([^}]*)\}/);
    const body = bodyMatch ? bodyMatch[1] : block;

    const classes = [];

    // Statik eşleşmeler
    Object.entries(map).forEach(([from, to]) => {
      const re = new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      if (re.test(body)) classes.push(to);
    });

    // Dinamik değerler
    const padMatch = body.match(/padding:\s*(\d+)px/i);
    if (padMatch) classes.push(`p-[${padMatch[1]}px]`);
    const marMatch = body.match(/margin:\s*(\d+)px/i);
    if (marMatch) classes.push(`m-[${marMatch[1]}px]`);
    const fsMatch = body.match(/font-size:\s*(\d+)px/i);
    if (fsMatch) classes.push(`text-[${fsMatch[1]}px]`);
    const gapMatch = body.match(/gap:\s*(\d+)px/i);
    if (gapMatch) classes.push(`gap-[${gapMatch[1]}px]`);
    const colorMatch = body.match(/(?:^|;)\s*color:\s*(#[0-9a-fA-F]{3,6})/i);
    if (colorMatch) classes.push(`text-[${colorMatch[1]}]`);
    const bgMatch = body.match(/background-color:\s*(#[0-9a-fA-F]{3,6})/i);
    if (bgMatch) classes.push(`bg-[${bgMatch[1]}]`);

    if (classes.length === 0) return `/* ${selector} — eşleşme bulunamadı */`;
    if (selector) {
      return `/* ${selector} */\nclassName="${classes.join(' ')}"`;
    }
    return `className="${classes.join(' ')}"`;
  });

  return results.join('\n\n');
}

function jsonToTs(json) {
  try {
    const parsed = JSON.parse(json);
    return generateInterface(parsed, 'Root');
  } catch {
    return '// Geçersiz JSON — önce JSON Formatter ile doğrulayın.';
  }
}

function generateInterface(obj, name) {
  if (Array.isArray(obj)) {
    if (obj.length === 0) return `type ${name} = any[];`;
    return generateInterface(obj[0], name) + `\ntype ${name}Array = ${name}[];`;
  }
  if (typeof obj !== 'object' || obj === null) return '';

  const lines = [`interface ${name} {`];
  const nested = [];

  Object.entries(obj).forEach(([key, val]) => {
    const safeName = /^[a-zA-Z_$]/.test(key) ? key : `"${key}"`;
    if (val === null) {
      lines.push(`  ${safeName}: null;`);
    } else if (Array.isArray(val)) {
      const itemType = val.length > 0 ? typeof val[0] : 'any';
      if (itemType === 'object' && val[0]) {
        const childName = key.charAt(0).toUpperCase() + key.slice(1) + 'Item';
        lines.push(`  ${safeName}: ${childName}[];`);
        nested.push(generateInterface(val[0], childName));
      } else {
        lines.push(`  ${safeName}: ${itemType}[];`);
      }
    } else if (typeof val === 'object') {
      const childName = key.charAt(0).toUpperCase() + key.slice(1);
      lines.push(`  ${safeName}: ${childName};`);
      nested.push(generateInterface(val, childName));
    } else {
      lines.push(`  ${safeName}: ${typeof val};`);
    }
  });

  lines.push('}');
  return [...nested, lines.join('\n')].join('\n\n');
}

// ─── Modes config ────────────────────────────────────────────────────────────

const MODES = [
  {
    id: 'html-jsx',
    label: 'HTML → JSX',
    inputLang: 'HTML',
    outputLang: 'JSX',
    inLang: 'html',
    outLang: 'jsx',
    color: 'from-blue-500 to-cyan-500',
    note: null,
    placeholder: '<div class="container">\n  <img src="logo.png">\n  <input type="text">\n  <!-- comment -->\n</div>',
    convert: htmlToJsx,
  },
  {
    id: 'js-ts',
    label: 'JS → TypeScript',
    inputLang: 'JavaScript',
    outputLang: 'TypeScript',
    inLang: 'js',
    outLang: 'ts',
    color: 'from-blue-600 to-indigo-600',
    note: 'Temel dönüşüm: var→let, parametre tipleri ve basit tip çıkarımı. Karmaşık kodlar için manuel düzenleme gerekebilir.',
    placeholder: 'function greet(name) {\n  return `Hello, ${name}`;\n}\n\nconst add = (a, b) => a + b;\n\nconst fetchUser = async (id) => {\n  const res = await fetch(`/api/users/${id}`);\n  return res.json();\n};',
    convert: jsToTs,
  },
  {
    id: 'css-tailwind',
    label: 'CSS → Tailwind',
    inputLang: 'CSS',
    outputLang: 'Tailwind className',
    inLang: 'css',
    outLang: 'jsx',
    color: 'from-teal-500 to-cyan-600',
    note: 'Bilinen CSS özelliklerini Tailwind className değerine dönüştürür. Tüm özellikler desteklenmeyebilir.',
    placeholder: '.card {\n  display: flex;\n  align-items: center;\n  padding: 16px;\n  border-radius: 0.5rem;\n  font-weight: bold;\n  background-color: #1e293b;\n  color: #f8fafc;\n}',
    convert: cssToTailwind,
  },
  {
    id: 'json-ts',
    label: 'JSON → TS Types',
    inputLang: 'JSON',
    outputLang: 'TypeScript Interface',
    inLang: 'json',
    outLang: 'ts',
    color: 'from-amber-500 to-orange-500',
    note: null,
    placeholder: '{\n  "id": 1,\n  "name": "Ali",\n  "email": "ali@example.com",\n  "tags": ["admin", "user"],\n  "address": {\n    "city": "Istanbul",\n    "zip": "34000"\n  }\n}',
    convert: jsonToTs,
  },
];

// ─── Component ───────────────────────────────────────────────────────────────

export default function CodeConverter() {
  const [activeMode, setActiveMode] = useState(MODES[0]);
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [copied, setCopied] = useState(false);
  const [highlight, setHighlight] = useState(true);
  const [wordWrap, setWordWrap] = useState(false);
  const { toast } = useToast();

  const handleConvert = (text = input, mode = activeMode) => {
    if (!text.trim()) { setOutput(''); return; }
    setOutput(mode.convert(text));
  };

  const handleModeChange = (mode) => {
    setActiveMode(mode);
    setInput('');
    setOutput('');
  };

  const handleCopy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast('Kod kopyalandı! 📋', 'success', 2000);
  };

  const lineCount = input.split('\n').length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="max-w-6xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl flex flex-col min-h-[calc(100vh-12rem)]">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-blue-500/20 rounded-2xl">
              <Code size={36} className="text-blue-500" />
            </div>
            <div>
              <h2 className="text-3xl font-bold neon-text text-blue-100">Kod Dönüştürücü</h2>
              <p className="opacity-70 mt-1 text-sm">HTML, JS, CSS ve JSON dönüşümleri</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setWordWrap(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${wordWrap ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-200 dark:bg-slate-700 opacity-60 hover:opacity-100'}`}
              title="Satır Kaydır"
            >
              <WrapText size={16} /> Kaydır
            </button>
            <button
              onClick={() => setHighlight(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${highlight ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-200 dark:bg-slate-700 opacity-60 hover:opacity-100'}`}
              title="Sözdizimi Renklendirme"
            >
              <Code size={16} /> Renk
            </button>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleConvert()}
              disabled={!input.trim()}
              className="hidden md:flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-xl font-bold shadow-lg hover:shadow-blue-500/50 transition-shadow disabled:opacity-50"
            >
              Dönüştür <ArrowRight size={20} />
            </motion.button>
          </div>
        </div>

        {/* Mode tabs */}
        <div className="flex flex-wrap gap-2 mb-4">
          {MODES.map(mode => (
            <button
              key={mode.id}
              onClick={() => handleModeChange(mode)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                activeMode.id === mode.id
                  ? `bg-gradient-to-r ${mode.color} text-white shadow-md`
                  : 'bg-slate-200 dark:bg-slate-700 opacity-70 hover:opacity-100'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {/* Mode note banner */}
        {activeMode.note && (
          <div className="flex items-start gap-2 mb-4 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs">
            <Info size={14} className="shrink-0 mt-0.5" />
            <span>{activeMode.note}</span>
          </div>
        )}

        {/* Editor panels */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 min-h-0">
          {/* Input */}
          <div className="flex flex-col h-full rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950">
            <div className="px-4 py-2.5 bg-slate-900 font-mono text-sm font-bold flex justify-between items-center border-b border-slate-700 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-slate-300">{activeMode.inputLang}</span>
                <span className="text-xs opacity-30 font-normal">Girdi</span>
              </div>
              <span className="text-xs opacity-40 font-normal tabular-nums">{lineCount} satır · {input.length} karakter</span>
            </div>

            <textarea
              className={`flex-1 w-full p-4 bg-transparent outline-none resize-none font-mono text-sm text-slate-200 min-h-[300px] ${wordWrap ? 'whitespace-pre-wrap break-all' : ''}`}
              placeholder={activeMode.placeholder}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                handleConvert(e.target.value, activeMode);
              }}
              spellCheck={false}
            />
          </div>

          {/* Output */}
          <div className="flex flex-col h-full rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950">
            <div className="px-4 py-2.5 bg-slate-900 font-mono text-sm font-bold flex justify-between items-center border-b border-slate-700 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-slate-300">{activeMode.outputLang}</span>
                <span className="text-xs opacity-30 font-normal">Çıktı</span>
              </div>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors disabled:opacity-40 px-2 py-1 rounded-lg hover:bg-blue-500/10"
                disabled={!output}
              >
                {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                {copied ? 'Kopyalandı!' : 'Kopyala'}
              </button>
            </div>

            {highlight && output ? (
              <div className={`flex-1 overflow-auto text-sm leading-6 min-h-[300px] ${wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre'}`}>
                <CodeBlock code={output} lang={activeMode.outLang} lineNumbers={true} />
              </div>
            ) : (
              <textarea
                className={`flex-1 w-full p-4 bg-transparent outline-none resize-none font-mono text-sm text-blue-300 min-h-[300px] ${wordWrap ? 'whitespace-pre-wrap' : ''}`}
                value={output}
                readOnly
                placeholder="Dönüştürülmüş kod burada görünecek..."
                spellCheck={false}
              />
            )}
          </div>
        </div>

        {/* Mobile convert button */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => handleConvert()}
          disabled={!input.trim()}
          className="md:hidden mt-6 flex items-center justify-center gap-2 w-full py-4 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-xl font-bold text-lg shadow-lg disabled:opacity-50"
        >
          Dönüştür <ArrowRight size={20} />
        </motion.button>
      </div>
    </motion.div>
  );
}