import React, { useState, useRef, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileSpreadsheet, Upload, ArrowRight, Download, X,
  AlertCircle, Loader2, Image as ImageIcon, FileText,
  Plus, Trash2, GripVertical, CheckCircle2, Info
} from 'lucide-react';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { useToast } from './Toast';

// ─── Unicode font yükleyici (Noto Sans — Türkçe dahil tüm Latin karakterler) ──
// Font public/ klasöründen yüklenir — CDN bağımlılığı yok, her zaman çalışır
let _fontCache = null;
async function loadUnicodeFont() {
  if (_fontCache) return _fontCache;
  // Önce local public/ klasöründen dene (en hızlı, CORS yok)
  const localUrls = [
    '/NotoSans-Regular.woff',
    '/NotoSans-Regular.woff2',
  ];
  for (const url of localUrls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (!res.ok) continue;
      _fontCache = await res.arrayBuffer();
      return _fontCache;
    } catch {}
  }
  // Fallback: null → Helvetica kullanılır (Türkçe karakterler ? olabilir)
  return null;
}

// PDF dokümanı oluştur + Unicode font embed et
async function createPdfWithFont() {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const fontBytes = await loadUnicodeFont();
  if (fontBytes) {
    const font = await pdfDoc.embedFont(fontBytes, { subset: true });
    return { pdfDoc, font, isFallback: false };
  }
  // Fallback: Helvetica (WinAnsi — Türkçe karakterler ? olarak görünür)
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  return { pdfDoc, font, isFallback: true };
}

// ─── Yardımcılar ──────────────────────────────────────────────────────────────

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsText(file, 'UTF-8');
  });
}

function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Resmi canvas üzerinden ölçekle ve ArrayBuffer döndür
function imageFileToScaledArrayBuffer(file, maxW = 1240, maxH = 1754) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { naturalWidth: w, naturalHeight: h } = img;
      const ratio = Math.min(maxW / w, maxH / h, 1);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => {
        if (!blob) return reject(new Error('Canvas blob oluşturulamadı'));
        blob.arrayBuffer().then(resolve).catch(reject);
      }, 'image/jpeg', 0.92);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Resim yüklenemedi')); };
    img.src = url;
  });
}

// ─── Dönüştürücüler ───────────────────────────────────────────────────────────

// TXT / MD → PDF (Unicode font — Türkçe karakter desteği)
async function txtToPdf(text) {
  const { pdfDoc, font, isFallback } = await createPdfWithFont();
  const fontSize = 11;
  const margin = 50;
  const lineHeight = fontSize * 1.5;
  const pageW = 595; // A4
  const pageH = 842;
  const maxLineWidth = pageW - margin * 2;
  const linesPerPage = Math.floor((pageH - margin * 2) / lineHeight);

  // Kelime sarma — font.widthOfTextAtSize ile piksel hassasiyetinde
  const wrappedLines = [];
  for (const rawLine of text.split('\n')) {
    if (!rawLine.trim()) { wrappedLines.push(''); continue; }
    const words = rawLine.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? current + ' ' + word : word;
      let testWidth;
      try { testWidth = font.widthOfTextAtSize(test, fontSize); }
      catch { testWidth = test.length * fontSize * 0.55; } // fallback
      if (testWidth > maxLineWidth && current) {
        wrappedLines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) wrappedLines.push(current);
  }

  for (let i = 0; i < Math.max(wrappedLines.length, 1); i += linesPerPage) {
    const page = pdfDoc.addPage([pageW, pageH]);
    const chunk = wrappedLines.slice(i, i + linesPerPage);
    chunk.forEach((line, j) => {
      if (!line) return;
      try {
        page.drawText(line, {
          x: margin,
          y: pageH - margin - j * lineHeight,
          size: fontSize,
          font,
          color: rgb(0, 0, 0),
        });
      } catch {
        // Encode edilemeyen karakter varsa satırı atla
      }
    });
  }

  const bytes = await pdfDoc.save();
  return { blob: new Blob([bytes], { type: 'application/pdf' }), isFallback };
}

// DOCX → metin (mammoth)
async function docxToText(file) {
  const mammoth = await import('mammoth');
  const arrayBuffer = await readFileAsArrayBuffer(file);
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

// DOCX → HTML (mammoth — biçimlendirme korunur)
async function docxToHtml(file) {
  const mammoth = await import('mammoth');
  const arrayBuffer = await readFileAsArrayBuffer(file);
  const result = await mammoth.convertToHtml({ arrayBuffer });
  // Basit HTML wrapper
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Dönüştürülen Belge</title>
<style>
  body { font-family: Arial, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #333; }
  h1,h2,h3 { color: #1a1a2e; } table { border-collapse: collapse; width: 100%; }
  td,th { border: 1px solid #ddd; padding: 8px; } th { background: #f4f4f4; }
</style>
</head>
<body>${result.value}</body>
</html>`;
}

// ─── Tarayıcı print engine ile PDF ───────────────────────────────────────────
// Yeni pencerede HTML açar, window.print() tetikler → kullanıcı "PDF olarak kaydet" seçer
// Bu yaklaşım biçimlendirmeyi (bold, italic, tablo, başlık) tam korur
function printHtmlAsPdf(html, _suggestedFilename) {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) {
    alert('Popup engellendi! Lütfen tarayıcınızda popup iznine izin verin.');
    return;
  }
  win.document.write(html);
  win.document.close();
  // Sayfa yüklendikten sonra print dialog'u aç
  win.onload = () => {
    setTimeout(() => {
      win.focus();
      win.print();
    }, 300);
  };
  // onload tetiklenmezse fallback
  setTimeout(() => {
    try { win.focus(); win.print(); } catch {}
  }, 1200);
}

// TXT/MD → HTML (print için)
function textToHtml(text, title = 'Belge') {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  // Markdown başlıkları basitçe dönüştür
  const lines = escaped.split('\n').map(line => {
    if (line.startsWith('# '))   return `<h1>${line.slice(2)}</h1>`;
    if (line.startsWith('## '))  return `<h2>${line.slice(3)}</h2>`;
    if (line.startsWith('### ')) return `<h3>${line.slice(4)}</h3>`;
    if (line.startsWith('- ') || line.startsWith('* ')) return `<li>${line.slice(2)}</li>`;
    if (line.trim() === '') return '<br>';
    return `<p>${line}</p>`;
  });
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<title>${title}</title>
<style>
  @page { margin: 2cm; }
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 12pt; line-height: 1.6; color: #111; max-width: 800px; margin: 0 auto; padding: 20px; }
  h1 { font-size: 20pt; border-bottom: 2px solid #333; padding-bottom: 6px; margin-top: 24px; }
  h2 { font-size: 16pt; margin-top: 20px; }
  h3 { font-size: 13pt; margin-top: 16px; }
  p  { margin: 6px 0; }
  li { margin: 3px 0 3px 20px; }
  pre, code { font-family: 'Courier New', monospace; background: #f4f4f4; padding: 2px 4px; border-radius: 3px; }
</style>
</head>
<body>${lines.join('\n')}</body>
</html>`;
}

// ─── SheetJS (xlsx) yardımcıları ─────────────────────────────────────────────

// Excel/CSV → workbook
async function fileToWorkbook(file) {
  const arrayBuffer = await readFileAsArrayBuffer(file);
  return XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
}

// Workbook → CSV metni (tüm sayfalar)
function workbookToCsv(wb) {
  return wb.SheetNames.map(name => {
    const csv = XLSX.utils.sheet_to_csv(wb.Sheets[name]);
    return wb.SheetNames.length > 1 ? `=== ${name} ===\n${csv}` : csv;
  }).join('\n\n');
}

// Workbook → düz metin (tablo formatı)
function workbookToText(wb) {
  return wb.SheetNames.map(name => {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
    if (!rows.length) return `=== ${name} ===\n(boş)`;
    // Sütun genişliklerini hesapla
    const colWidths = rows[0].map((_, ci) =>
      Math.min(30, Math.max(...rows.map(r => String(r[ci] ?? '').length)))
    );
    const lines = rows.map(row =>
      row.map((cell, ci) => String(cell ?? '').padEnd(colWidths[ci])).join(' | ')
    );
    return `=== ${name} ===\n${lines.join('\n')}`;
  }).join('\n\n');
}

// Workbook → HTML tablo
function workbookToHtml(wb) {
  const sheets = wb.SheetNames.map(name => {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
    if (!rows.length) return `<h2>${name}</h2><p>(boş)</p>`;
    const [header, ...body] = rows;
    const thead = `<thead><tr>${header.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;
    const tbody = `<tbody>${body.map(r =>
      `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`
    ).join('')}</tbody>`;
    return `<h2>${name}</h2><table>${thead}${tbody}</table>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<title>Excel Dönüşümü</title>
<style>
  body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
  h2 { color: #1a1a2e; margin-top: 2em; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 2em; font-size: 13px; }
  td,th { border: 1px solid #ccc; padding: 6px 10px; text-align: left; }
  th { background: #e8f0fe; font-weight: bold; }
  tr:nth-child(even) { background: #f9f9f9; }
</style>
</head>
<body>${sheets}</body>
</html>`;
}

// Workbook → PDF (her sayfa tablo olarak — Unicode font)
async function workbookToPdf(wb) {
  const { pdfDoc, font } = await createPdfWithFont();
  // Bold için aynı Unicode fontu kullan (pdf-lib bold embed ayrı font gerektirir)
  const boldFont = font;
  const pageW = 842; // A4 yatay
  const pageH = 595;
  const margin = 30;
  const cellPad = 4;
  const headerFontSize = 9;
  const bodyFontSize = 8;
  const rowHeight = bodyFontSize + cellPad * 2 + 2;

  for (const sheetName of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
    if (!rows.length) continue;

    // Sütun genişliklerini içeriğe göre hesapla
    const maxCols = Math.max(...rows.map(r => r.length));
    const colWidths = Array.from({ length: maxCols }, (_, ci) => {
      const maxLen = Math.max(...rows.map(r => String(r[ci] ?? '').length), 4);
      return Math.min(120, Math.max(40, maxLen * 5.5));
    });
    const totalW = colWidths.reduce((a, b) => a + b, 0) + margin * 2;
    const usedW = Math.min(totalW, pageW);
    const scale = (usedW - margin * 2) / (totalW - margin * 2);
    const scaledWidths = colWidths.map(w => w * scale);

    // Sayfa başlığı
    let page = pdfDoc.addPage([pageW, pageH]);
    let y = pageH - margin;

    // Sayfa adı başlığı
    page.drawText(sheetName, { x: margin, y, size: 12, font: boldFont, color: rgb(0.1, 0.1, 0.4) });
    y -= 20;

    for (let ri = 0; ri < rows.length; ri++) {
      if (y - rowHeight < margin) {
        page = pdfDoc.addPage([pageW, pageH]);
        y = pageH - margin;
      }
      const row = rows[ri];
      const isHeader = ri === 0;
      let x = margin;

      // Satır arka planı
      if (isHeader) {
        page.drawRectangle({
          x: margin, y: y - rowHeight,
          width: scaledWidths.reduce((a, b) => a + b, 0),
          height: rowHeight,
          color: rgb(0.88, 0.92, 0.98),
        });
      } else if (ri % 2 === 0) {
        page.drawRectangle({
          x: margin, y: y - rowHeight,
          width: scaledWidths.reduce((a, b) => a + b, 0),
          height: rowHeight,
          color: rgb(0.97, 0.97, 0.97),
        });
      }

      for (let ci = 0; ci < maxCols; ci++) {
        const cellText = String(row[ci] ?? '').slice(0, 25);
        const cw = scaledWidths[ci] || 40;
        try {
          page.drawText(cellText, {
            x: x + cellPad,
            y: y - rowHeight + cellPad + 1,
            size: isHeader ? headerFontSize : bodyFontSize,
            font: isHeader ? boldFont : font,
            color: rgb(0, 0, 0),
            maxWidth: cw - cellPad * 2,
          });
        } catch { /* encode edilemeyen karakter — atla */ }
        // Sütun çizgisi
        page.drawLine({
          start: { x, y: y },
          end: { x, y: y - rowHeight },
          thickness: 0.3,
          color: rgb(0.7, 0.7, 0.7),
        });
        x += cw;
      }
      // Son sütun çizgisi
      page.drawLine({ start: { x, y }, end: { x, y: y - rowHeight }, thickness: 0.3, color: rgb(0.7, 0.7, 0.7) });
      // Yatay çizgi
      page.drawLine({ start: { x: margin, y: y - rowHeight }, end: { x, y: y - rowHeight }, thickness: 0.3, color: rgb(0.7, 0.7, 0.7) });
      y -= rowHeight;
    }
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

// CSV → XLSX
async function csvToXlsx(file) {
  const text = await readFileAsText(file);
  const wb = XLSX.read(text, { type: 'string' });
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// XLSX/XLS → CSV
async function xlsxToCsv(file) {
  const wb = await fileToWorkbook(file);
  const csv = workbookToCsv(wb);
  return new Blob([csv], { type: 'text/csv;charset=utf-8;' });
}

// XLSX/XLS/CSV → JSON
async function xlsxToJson(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  let wb;
  if (ext === 'csv') {
    const text = await readFileAsText(file);
    wb = XLSX.read(text, { type: 'string' });
  } else {
    wb = await fileToWorkbook(file);
  }
  const result = {};
  for (const name of wb.SheetNames) {
    result[name] = XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: null });
  }
  const json = wb.SheetNames.length === 1
    ? JSON.stringify(result[wb.SheetNames[0]], null, 2)
    : JSON.stringify(result, null, 2);
  return new Blob([json], { type: 'application/json' });
}

// Tek resim → PDF (A4, ortalanmış)
async function imageToPdf(files) {
  const pdfDoc = await PDFDocument.create();
  const pageW = 595;
  const pageH = 842;
  const margin = 30;

  for (const file of files) {
    const imgBytes = await imageFileToScaledArrayBuffer(file, pageW - margin * 2, pageH - margin * 2);
    let pdfImage;
    // jpeg olarak encode ettik, jpeg embed
    pdfImage = await pdfDoc.embedJpg(imgBytes);

    const { width: iw, height: ih } = pdfImage;
    const scale = Math.min((pageW - margin * 2) / iw, (pageH - margin * 2) / ih, 1);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(pdfImage, { x, y, width: drawW, height: drawH });
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

// PDF → PNG (her sayfa canvas ile render)
async function pdfPageToPng(file, pageIndex = 0) {
  // pdf-lib ile sayfa boyutunu al, sonra canvas ile render
  // NOT: pdf-lib metin render edemez — sadece boyut bilgisi alıyoruz
  // Gerçek render için pdf.js kullanıyoruz (CDN'den dinamik import)
  const arrayBuffer = await readFileAsArrayBuffer(file);

  // pdf.js CDN'den yükle
  const pdfjsLib = await loadPdfJs();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;

  const results = [];
  for (let p = 1; p <= totalPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 2.0 }); // 2x = yüksek çözünürlük
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;
    const dataUrl = canvas.toDataURL('image/png');
    // dataUrl → Blob
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    results.push({ blob, page: p, total: totalPages });
  }
  return results;
}

// pdf.js CDN loader (bir kez yükle)
let _pdfjsLib = null;
async function loadPdfJs() {
  if (_pdfjsLib) return _pdfjsLib;
  return new Promise((resolve, reject) => {
    if (window.pdfjsLib) { _pdfjsLib = window.pdfjsLib; return resolve(_pdfjsLib); }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      _pdfjsLib = window.pdfjsLib;
      resolve(_pdfjsLib);
    };
    script.onerror = () => reject(new Error('pdf.js yüklenemedi'));
    document.head.appendChild(script);
  });
}

// PDF → TXT (pdf.js ile gerçek metin çıkarma)
async function pdfToText(file) {
  const arrayBuffer = await readFileAsArrayBuffer(file);
  try {
    const pdfjsLib = await loadPdfJs();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const parts = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const pageText = content.items.map(item => item.str).join(' ');
      parts.push(`--- Sayfa ${p} ---\n${pageText}`);
    }
    return parts.join('\n\n');
  } catch {
    // Fallback: pdf-lib ile sayfa sayısı
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    return `PDF Dosyası\nSayfa Sayısı: ${pdfDoc.getPageCount()}\n\n[Metin çıkarma başarısız — şifreli veya taranmış PDF olabilir.]`;
  }
}

// ─── Desteklenen dönüşümler ───────────────────────────────────────────────────

const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'];
const EXCEL_EXTS = ['xlsx', 'xls', 'csv'];

const SUPPORTED = {
  txt:  ['pdf', 'md'],
  md:   ['pdf', 'txt'],
  docx: ['pdf', 'txt', 'html'],
  pdf:  ['txt', 'png'],
  png:  ['pdf'],
  jpg:  ['pdf'],
  jpeg: ['pdf'],
  webp: ['pdf'],
  gif:  ['pdf'],
  bmp:  ['pdf'],
  xlsx: ['pdf', 'csv', 'txt', 'html', 'json'],
  xls:  ['pdf', 'csv', 'txt', 'html', 'json'],
  csv:  ['xlsx', 'pdf', 'txt', 'json'],
};

const FORMAT_ICONS = {
  pdf:  '📄',
  docx: '📝',
  txt:  '📃',
  md:   '✍️',
  png:  '🖼️',
  jpg:  '🖼️',
  jpeg: '🖼️',
  webp: '🖼️',
  gif:  '🖼️',
  bmp:  '🖼️',
  xlsx: '📊',
  xls:  '📊',
  csv:  '📋',
  html: '🌐',
  json: '{ }',
};

const FORMAT_LABELS = {
  pdf:  'PDF',
  txt:  'TXT',
  md:   'Markdown',
  png:  'PNG',
  jpg:  'JPG',
  jpeg: 'JPEG',
  webp: 'WebP',
  gif:  'GIF',
  bmp:  'BMP',
  docx: 'DOCX',
  xlsx: 'Excel',
  xls:  'Excel',
  csv:  'CSV',
  html: 'HTML',
  json: 'JSON',
};

// ─── Ana Bileşen ──────────────────────────────────────────────────────────────

export default function DocumentConverter() {
  const [files, setFiles] = useState([]); // [{ file, name, size, ext, id }]
  const [targetType, setTargetType] = useState('pdf');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]); // [{ blob, filename, mime }]
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState('');
  const [fontFallback, setFontFallback] = useState(false); // Noto Sans yüklenemezse true
  const fileInputRef = useRef(null);
  const { toast } = useToast();

  const MAX_FILE_SIZE_MB = 50;

  // Tek dosya mı çoklu resim mi?
  const isMultiImageMode = files.length > 1 && files.every(f => IMAGE_EXTS.includes(f.ext));
  const primaryExt = files[0]?.ext || '';
  const availableTargets = isMultiImageMode
    ? ['pdf']
    : (primaryExt ? (SUPPORTED[primaryExt] || []) : []);

  const addFiles = useCallback((newFiles) => {
    const valid = [];
    for (const f of newFiles) {
      const ext = f.name.split('.').pop().toLowerCase();
      const sizeMB = f.size / (1024 * 1024);
      if (sizeMB > MAX_FILE_SIZE_MB) {
        toast(`${f.name} çok büyük (${sizeMB.toFixed(1)} MB, maks. ${MAX_FILE_SIZE_MB} MB)`, 'error');
        continue;
      }
      if (!SUPPORTED[ext]) {
        toast(`${f.name} — desteklenmeyen format (.${ext})`, 'error');
        continue;
      }
      valid.push({ file: f, name: f.name, size: (f.size / 1024).toFixed(1), ext, id: Date.now() + Math.random() });
    }
    if (!valid.length) return;

    // Eğer resim modundaysak birden fazla dosya eklenebilir
    const firstExt = valid[0].ext;
    const allImages = valid.every(f => IMAGE_EXTS.includes(f.ext));

    setFiles(prev => {
      // Eğer mevcut dosyalar varsa ve yeni dosyalar farklı türdeyse — sıfırla
      if (prev.length > 0) {
        const prevExt = prev[0].ext;
        const prevImages = IMAGE_EXTS.includes(prevExt);
        if (prevImages && allImages) {
          // Resimlere resim ekle
          const merged = [...prev, ...valid];
          return merged;
        }
        // Farklı tür — sıfırla
        return valid;
      }
      return valid;
    });

    setResults([]);
    setError('');

    // Hedef formatı otomatik seç
    const targets = SUPPORTED[firstExt] || [];
    if (targets.length > 0) setTargetType(targets[0]);
  }, [toast]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(Array.from(e.dataTransfer.files));
  }, [addFiles]);

  const removeFile = useCallback((id) => {
    setFiles(prev => prev.filter(f => f.id !== id));
    setResults([]);
    setError('');
  }, []);

  const moveFile = useCallback((fromIdx, toIdx) => {
    setFiles(prev => {
      const arr = [...prev];
      const [item] = arr.splice(fromIdx, 1);
      arr.splice(toIdx, 0, item);
      return arr;
    });
  }, []);

  const processFiles = async () => {
    if (!files.length) return;
    setLoading(true);
    setError('');
    setResults([]);
    setProgress('');

    try {
      const ext = files[0].ext;

      // ── Çoklu resim → PDF ──
      if (isMultiImageMode && targetType === 'pdf') {
        setProgress(`${files.length} resim PDF'e dönüştürülüyor...`);
        const blob = await imageToPdf(files.map(f => f.file));
        const filename = files[0].name.replace(/\.[^.]+$/, '') + '_combined.pdf';
        setResults([{ blob, filename, mime: 'application/pdf' }]);
        toast(`${files.length} resim tek PDF'e dönüştürüldü!`, 'success');
        return;
      }

      const f = files[0];

      // ── Resim → PDF ──
      if (IMAGE_EXTS.includes(ext) && targetType === 'pdf') {
        setProgress('Resim PDF\'e dönüştürülüyor...');
        const blob = await imageToPdf([f.file]);
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.pdf'), mime: 'application/pdf' }]);
        toast('Resim PDF\'e dönüştürüldü!', 'success');
        return;
      }

      // ── PDF → PNG ──
      if (ext === 'pdf' && targetType === 'png') {
        setProgress('PDF sayfaları yükleniyor...');
        const pages = await pdfPageToPng(f.file);
        const res = pages.map(({ blob, page, total }) => ({
          blob,
          filename: f.name.replace(/\.[^.]+$/, '') + (total > 1 ? `_sayfa${page}` : '') + '.png',
          mime: 'image/png',
        }));
        setResults(res);
        toast(`PDF → ${res.length} PNG sayfası hazır!`, 'success');
        return;
      }

      // ── TXT / MD → PDF (Unicode font ile doğrudan PDF) ──
      if ((ext === 'txt' || ext === 'md') && targetType === 'pdf') {
        setProgress('PDF hazırlanıyor...');
        const text = await readFileAsText(f.file);
        const { blob, isFallback } = await txtToPdf(text);
        setFontFallback(isFallback);
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.pdf'), mime: 'application/pdf' }]);
        if (isFallback) {
          toast('PDF oluşturuldu (Türkçe karakterler için NotoSans-Regular.woff gerekli)', 'warning', 5000);
        } else {
          toast('PDF başarıyla oluşturuldu!', 'success');
        }
        return;
      }

      // ── DOCX → PDF (mammoth HTML → tarayıcı print) ──
      if (ext === 'docx' && targetType === 'pdf') {
        setProgress('DOCX okunuyor...');
        const html = await docxToHtml(f.file);
        setProgress('Tamamlandı!');
        const baseName = f.name.replace(/\.[^.]+$/, '');
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        setResults([{ blob, filename: baseName + '_print.html', mime: 'text/html', isPrintMode: true, html }]);
        toast('Belge hazır — aşağıdaki talimatları takip edin.', 'success', 4000);
        return;
      }

      // ── DOCX → TXT ──
      if (ext === 'docx' && targetType === 'txt') {
        setProgress('DOCX metni çıkarılıyor...');
        const text = await docxToText(f.file);
        const blob = new Blob([text], { type: 'text/plain' });
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.txt'), mime: 'text/plain' }]);
        toast('DOCX TXT\'e dönüştürüldü!', 'success');
        return;
      }

      // ── PDF → TXT ──
      if (ext === 'pdf' && targetType === 'txt') {
        setProgress('PDF metni çıkarılıyor...');
        const text = await pdfToText(f.file);
        const blob = new Blob([text], { type: 'text/plain' });
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.txt'), mime: 'text/plain' }]);
        toast('PDF TXT\'e dönüştürüldü!', 'success');
        return;
      }

      // ── TXT ↔ MD ──
      if ((ext === 'txt' && targetType === 'md') || (ext === 'md' && targetType === 'txt')) {
        const text = await readFileAsText(f.file);
        const blob = new Blob([text], { type: 'text/plain' });
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, `.${targetType}`), mime: 'text/plain' }]);
        toast(`${ext.toUpperCase()} → ${targetType.toUpperCase()} dönüştürüldü!`, 'success');
        return;
      }

      // ── DOCX → HTML ──
      if (ext === 'docx' && targetType === 'html') {
        setProgress('DOCX HTML\'e dönüştürülüyor...');
        const html = await docxToHtml(f.file);
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.html'), mime: 'text/html' }]);
        toast('DOCX HTML\'e dönüştürüldü!', 'success');
        return;
      }

      // ── Excel/CSV → PDF ──
      if (EXCEL_EXTS.includes(ext) && targetType === 'pdf') {
        setProgress('Tablo PDF\'e dönüştürülüyor...');
        const wb = ext === 'csv'
          ? XLSX.read(await readFileAsText(f.file), { type: 'string' })
          : await fileToWorkbook(f.file);
        const blob = await workbookToPdf(wb);
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.pdf'), mime: 'application/pdf' }]);
        toast('Tablo PDF\'e dönüştürüldü!', 'success');
        return;
      }

      // ── Excel/CSV → CSV ──
      if ((ext === 'xlsx' || ext === 'xls') && targetType === 'csv') {
        setProgress('Excel CSV\'ye dönüştürülüyor...');
        const blob = await xlsxToCsv(f.file);
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.csv'), mime: 'text/csv' }]);
        toast('Excel CSV\'ye dönüştürüldü!', 'success');
        return;
      }

      // ── CSV → XLSX ──
      if (ext === 'csv' && targetType === 'xlsx') {
        setProgress('CSV Excel\'e dönüştürülüyor...');
        const blob = await csvToXlsx(f.file);
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.xlsx'), mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }]);
        toast('CSV Excel\'e dönüştürüldü!', 'success');
        return;
      }

      // ── Excel/CSV → TXT ──
      if (EXCEL_EXTS.includes(ext) && targetType === 'txt') {
        setProgress('Tablo metne dönüştürülüyor...');
        const wb = ext === 'csv'
          ? XLSX.read(await readFileAsText(f.file), { type: 'string' })
          : await fileToWorkbook(f.file);
        const text = workbookToText(wb);
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.txt'), mime: 'text/plain' }]);
        toast('Tablo TXT\'e dönüştürüldü!', 'success');
        return;
      }

      // ── Excel/CSV → HTML ──
      if (EXCEL_EXTS.includes(ext) && targetType === 'html') {
        setProgress('Tablo HTML\'e dönüştürülüyor...');
        const wb = ext === 'csv'
          ? XLSX.read(await readFileAsText(f.file), { type: 'string' })
          : await fileToWorkbook(f.file);
        const html = workbookToHtml(wb);
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.html'), mime: 'text/html' }]);
        toast('Tablo HTML\'e dönüştürüldü!', 'success');
        return;
      }

      // ── Excel/CSV → JSON ──
      if (EXCEL_EXTS.includes(ext) && targetType === 'json') {
        setProgress('Tablo JSON\'a dönüştürülüyor...');
        const blob = await xlsxToJson(f.file);
        setResults([{ blob, filename: f.name.replace(/\.[^.]+$/, '.json'), mime: 'application/json' }]);
        toast('Tablo JSON\'a dönüştürüldü!', 'success');
        return;
      }

      throw new Error(`${ext.toUpperCase()} → ${targetType.toUpperCase()} dönüşümü desteklenmiyor.`);

    } catch (e) {
      setError(e.message || 'Dönüşüm başarısız');
      toast('Hata: ' + e.message, 'error');
    } finally {
      setLoading(false);
      setProgress('');
    }
  };

  const downloadResult = (res) => {
    const url = URL.createObjectURL(res.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.filename;
    a.click();
    URL.revokeObjectURL(url);
    toast(`${res.filename} indirildi!`, 'success');
  };

  const downloadAll = () => results.forEach(downloadResult);

  const clearAll = () => {
    setFiles([]);
    setResults([]);
    setError('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-5xl mx-auto p-6 mt-6"
    >
      <div className="glass-panel rounded-3xl p-8 shadow-2xl">

        {/* Header */}
        <div className="flex items-center gap-4 mb-8 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="p-4 bg-blue-600/20 rounded-2xl">
            <FileSpreadsheet size={40} className="text-blue-500" />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-blue-100">Doküman Dönüştürücü</h2>
            <p className="opacity-70 mt-1 text-sm">
              Resim, PDF, Word ve metin dosyaları arasında gerçek dönüşüm — tarayıcıda, sunucu gerekmez.
            </p>
          </div>
        </div>

        {/* Desteklenen dönüşümler */}
        <div className="mb-6 p-4 rounded-2xl bg-blue-500/5 border border-blue-500/20 text-sm">
          <p className="font-bold text-blue-400 mb-2 flex items-center gap-2">
            <Info size={14} /> Desteklenen Dönüşümler
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              'PNG/JPG/WEBP → PDF',
              'Çoklu Resim → PDF',
              'PDF → PNG',
              'PDF → TXT',
              'TXT/MD → PDF',
              'DOCX → PDF',
              'DOCX → TXT',
              'DOCX → HTML',
              'TXT ↔ MD',
              'XLSX/XLS → PDF',
              'XLSX/XLS → CSV',
              'XLSX/XLS → HTML',
              'XLSX/XLS → JSON',
              'CSV → XLSX',
              'CSV → PDF',
              'CSV → JSON',
            ].map(label => (
              <span key={label} className="px-2 py-1 bg-blue-500/10 rounded-lg text-xs font-mono text-blue-300">
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">

          {/* ── Sol: Dosya yükleme + liste ── */}
          <div className="flex-[2] flex flex-col gap-4">

            {/* Drop zone */}
            <div
              className={`relative border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-slate-400 dark:border-slate-600 hover:bg-blue-500/5 hover:border-blue-400'
              }`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => addFiles(Array.from(e.target.files))}
                className="hidden"
                accept=".txt,.md,.docx,.pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.xlsx,.xls,.csv"
                multiple
              />
              <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-3 transition-colors ${
                isDragging ? 'bg-blue-500/30 text-blue-400' : 'bg-blue-500/10 text-blue-400'
              }`}>
                <Upload size={28} />
              </div>
              <p className="font-bold text-base mb-1">
                {isDragging ? 'Bırakın!' : 'Dosya Yükle veya Sürükle'}
              </p>
              <p className="text-xs opacity-50">
                PDF, DOCX, TXT, MD, PNG, JPG, WEBP, GIF, BMP
              </p>
              <p className="text-xs opacity-40 mt-1">Birden fazla resim seçerek tek PDF oluşturabilirsiniz</p>
            </div>

            {/* Dosya listesi */}
            <AnimatePresence>
              {files.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="space-y-2"
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-bold opacity-70">
                      {files.length} dosya seçildi
                      {isMultiImageMode && (
                        <span className="ml-2 text-xs text-blue-400 font-normal">
                          (Çoklu resim → tek PDF modu)
                        </span>
                      )}
                    </p>
                    <button
                      onClick={clearAll}
                      className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 size={12} /> Tümünü Temizle
                    </button>
                  </div>

                  {files.map((f, idx) => (
                    <motion.div
                      key={f.id}
                      layout
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      className="flex items-center gap-3 p-3 bg-slate-100 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700"
                    >
                      {isMultiImageMode && (
                        <div className="flex flex-col gap-0.5 opacity-40">
                          {idx > 0 && (
                            <button onClick={() => moveFile(idx, idx - 1)} className="hover:opacity-100 transition-opacity text-xs leading-none">▲</button>
                          )}
                          {idx < files.length - 1 && (
                            <button onClick={() => moveFile(idx, idx + 1)} className="hover:opacity-100 transition-opacity text-xs leading-none">▼</button>
                          )}
                        </div>
                      )}
                      <span className="text-xl shrink-0">{FORMAT_ICONS[f.ext] || '📄'}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{f.name}</p>
                        <p className="text-xs opacity-50">{f.size} KB • {f.ext.toUpperCase()}</p>
                      </div>
                      <button
                        onClick={() => removeFile(f.id)}
                        className="text-slate-400 hover:text-red-400 transition-colors shrink-0"
                      >
                        <X size={16} />
                      </button>
                    </motion.div>
                  ))}

                  {/* Resim modunda ek dosya ekle */}
                  {isMultiImageMode && (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-2 border-2 border-dashed border-slate-400 dark:border-slate-600 rounded-xl text-sm opacity-60 hover:opacity-100 hover:border-blue-400 transition-all flex items-center justify-center gap-2"
                    >
                      <Plus size={14} /> Daha Fazla Resim Ekle
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── Sağ: Kontroller ── */}
          <div className="flex-1 flex flex-col gap-4">

            {/* Hedef format seçimi */}
            <div>
              <label className="font-bold opacity-80 block mb-3 text-sm">Şuna Dönüştür:</label>
              {availableTargets.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {availableTargets.map(t => (
                    <button
                      key={t}
                      onClick={() => setTargetType(t)}
                      className={`p-3 rounded-xl border-2 font-bold uppercase transition-all text-sm ${
                        targetType === t
                          ? 'border-blue-500 bg-blue-500/10 text-blue-400'
                          : 'border-slate-300 dark:border-slate-700 hover:border-blue-300 opacity-70 hover:opacity-100'
                      }`}
                    >
                      {FORMAT_ICONS[t]} {FORMAT_LABELS[t] || t.toUpperCase()}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm opacity-50 text-center">
                  Dosya yükleyin
                </div>
              )}
            </div>

            {/* Özel bilgi notları */}
            <AnimatePresence>
              {files.length > 0 && targetType === 'png' && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="flex items-start gap-2 p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400 text-xs"
                >
                  <Info size={14} className="shrink-0 mt-0.5" />
                  PDF'in her sayfası ayrı bir PNG dosyası olarak indirilir.
                </motion.div>
              )}
            </AnimatePresence>

            {/* Hata */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            {/* İlerleme */}
            <AnimatePresence>
              {loading && progress && (
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-2 text-sm text-indigo-400"
                >
                  <Loader2 size={14} className="animate-spin shrink-0" />
                  {progress}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Butonlar */}
            <div className="mt-auto pt-2 space-y-2">
              {/* Dönüştür butonu */}
              {results.length === 0 && (
                <motion.button
                  whileHover={{ scale: files.length && !loading ? 1.02 : 1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={processFiles}
                  disabled={!files.length || loading || availableTargets.length === 0}
                  className="w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-xl font-bold flex justify-center items-center gap-2 shadow-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  {loading
                    ? <><Loader2 size={20} className="animate-spin" /> Dönüştürülüyor...</>
                    : <><ArrowRight size={20} /> Dönüştür</>
                  }
                </motion.button>
              )}

              {/* İndirme butonları */}
              <AnimatePresence>
                {results.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="space-y-2"
                  >
                    {/* Font fallback uyarısı */}
                    {fontFallback && (
                      <div className="flex items-start gap-3 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400 text-sm">
                        <Info size={16} className="shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">Türkçe karakter uyarısı</p>
                          <p className="text-xs opacity-80 mt-0.5">
                            Noto Sans fontu yüklenemedi — Türkçe karakterler (ğ, ş, ı, ö, ü, ç) PDF'de hatalı görünebilir.
                            <code className="ml-1 bg-amber-500/20 px-1 rounded font-mono">public/NotoSans-Regular.woff</code> dosyasının mevcut olduğundan emin olun.
                          </p>
                        </div>
                      </div>
                    )}
                    {results.length === 1 && results[0].isPrintMode ? (
                      <div className="space-y-3">
                        {/* Başarı mesajı */}
                        <div className="flex items-start gap-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm">
                          <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                          <p className="font-semibold">Belge dönüştürüldü!</p>
                        </div>

                        {/* Adım adım talimat */}
                        <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-sm space-y-1.5">
                          <p className="font-bold text-blue-400 mb-2">PDF olarak kaydetmek için:</p>
                          {[
                            '1. Aşağıdaki "Önizle & PDF Kaydet" butonuna tıklayın',
                            '2. Yeni pencerede belge açılır',
                            '3. Ctrl+P (veya Cmd+P) tuşlarına basın',
                            '4. "Hedef" bölümünden "PDF olarak kaydet" seçin',
                            '5. Kaydet butonuna tıklayın',
                          ].map((step, i) => (
                            <p key={i} className="text-xs opacity-80">{step}</p>
                          ))}
                        </div>

                        {/* Ana buton */}
                        <button
                          onClick={() => {
                            const r = results[0];
                            const url = URL.createObjectURL(r.blob);
                            const win = window.open(url, '_blank');
                            if (!win) {
                              alert('Popup engellendi! Tarayıcı ayarlarından popup iznine izin verin.');
                              return;
                            }
                            win.onload = () => setTimeout(() => { win.focus(); win.print(); }, 400);
                            setTimeout(() => { try { win.focus(); win.print(); } catch {} }, 1500);
                          }}
                          className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-bold flex justify-center items-center gap-2 transition-all shadow-lg"
                        >
                          🖨️ Önizle &amp; PDF Kaydet
                        </button>

                        {/* Yedek: HTML indir */}
                        <button
                          onClick={() => downloadResult(results[0])}
                          className="w-full py-2 text-xs text-slate-400 hover:text-slate-200 border border-slate-600 rounded-xl hover:border-slate-400 transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Download size={12} /> HTML olarak indir (alternatif)
                        </button>
                      </div>
                    ) : results.length === 1 ? (
                      <button
                        onClick={() => downloadResult(results[0])}
                        className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex justify-center items-center gap-2 shadow-lg transition-colors"
                      >
                        <Download size={20} /> İndir ({results[0].filename})
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={downloadAll}
                          className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex justify-center items-center gap-2 shadow-lg transition-colors"
                        >
                          <Download size={18} /> Tümünü İndir ({results.length} dosya)
                        </button>
                        <div className="space-y-1 max-h-40 overflow-y-auto">
                          {results.map((r, i) => (
                            <button
                              key={i}
                              onClick={() => downloadResult(r)}
                              className="w-full py-2 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500/10 hover:text-emerald-400 rounded-lg text-sm flex items-center gap-2 transition-colors text-left"
                            >
                              <Download size={14} className="shrink-0" />
                              <span className="truncate">{r.filename}</span>
                            </button>
                          ))}
                        </div>
                      </>
                    )}

                    {/* Yeniden dönüştür */}
                    <button
                      onClick={() => { setResults([]); setError(''); }}
                      className="w-full py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors border border-slate-600 rounded-xl hover:border-slate-400"
                    >
                      Yeniden Dönüştür
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {files.length > 0 && availableTargets.length === 0 && (
                <p className="text-xs text-amber-400 text-center">
                  Bu format için dönüşüm desteklenmiyor.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}