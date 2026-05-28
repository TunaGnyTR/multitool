import express from 'express';
import cors from 'cors';
import { spawn } from 'child_process';
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import os from 'os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

// ─── FFmpeg yolu: ortam değişkeninden al, yoksa PATH'ten bul ─────────────────
const FFMPEG_DIR = process.env.FFMPEG_DIR || '';

// ─── Downloads klasörü: ortam değişkeninden al, yoksa sistem temp klasörü ────
const DOWNLOADS_DIR = process.env.DOWNLOADS_DIR || join(os.tmpdir(), 'multitool-ytdl');
if (!existsSync(DOWNLOADS_DIR)) mkdirSync(DOWNLOADS_DIR, { recursive: true });

// ─── CORS: ortam değişkeninden al, yoksa localhost:5173 ──────────────────────
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : ['http://localhost:5173', 'http://localhost:4173'];

app.use(cors({
  origin: (origin, callback) => {
    // origin yoksa (curl, Postman, same-origin) izin ver
    if (!origin) return callback(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    callback(new Error(`CORS: ${origin} izin verilmedi`));
  }
}));
app.use(express.json());

// Statik dosya sunumu (indirilen dosyalar)
app.use('/downloads', express.static(DOWNLOADS_DIR));

// ─── Otomatik temizleme: 1 saatten eski dosyaları sil ────────────────────────
const MAX_AGE_MS = 60 * 60 * 1000; // 1 saat

function cleanOldFiles() {
  try {
    const now = Date.now();
    const files = readdirSync(DOWNLOADS_DIR);
    let deleted = 0;
    for (const file of files) {
      if (file.endsWith('.part')) continue;
      const filePath = join(DOWNLOADS_DIR, file);
      try {
        const stat = statSync(filePath);
        if (now - stat.mtimeMs > MAX_AGE_MS) {
          unlinkSync(filePath);
          deleted++;
        }
      } catch {}
    }
    if (deleted > 0) console.log(`🧹 ${deleted} eski dosya silindi`);
  } catch (err) {
    console.error('Temizleme hatası:', err.message);
  }
}

// Her 30 dakikada bir temizle
setInterval(cleanOldFiles, 30 * 60 * 1000);
// Başlangıçta da temizle
cleanOldFiles();

// ─── Yardımcı: yt-dlp komutunu çalıştır ──────────────────────────────────────
function runYtDlp(args) {
  return new Promise((resolve, reject) => {
    // python -m yt_dlp kullan — Windows'ta PATH sorunu olmaz
    const proc = spawn('python', ['-m', 'yt_dlp', ...args], {
      shell: false,
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (d) => { stdout += d.toString(); });
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr || `yt-dlp exited with code ${code}`));
    });
    proc.on('error', (e) => reject(new Error('Python bulunamadı: ' + e.message)));
  });
}

// ─── GET /api/info — video bilgisi al ────────────────────────────────────────
app.get('/api/info', async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'URL gerekli' });

  try {
    const { stdout } = await runYtDlp([
      '--dump-json',
      '--no-playlist',
      '--no-warnings',
      url,
    ]);
    const info = JSON.parse(stdout.trim().split('\n')[0]);
    const formats = (info.formats || [])
      .filter((f) => f.ext && (f.vcodec !== 'none' || f.acodec !== 'none'))
      .map((f) => ({
        format_id: f.format_id,
        ext: f.ext,
        resolution: f.resolution || (f.height ? `${f.height}p` : 'audio'),
        filesize: f.filesize || f.filesize_approx || null,
        vcodec: f.vcodec,
        acodec: f.acodec,
        tbr: f.tbr,
        note: f.format_note || '',
      }))
      .sort((a, b) => (b.tbr || 0) - (a.tbr || 0));

    res.json({
      title: info.title,
      thumbnail: info.thumbnail,
      duration: info.duration,
      uploader: info.uploader,
      platform: info.extractor_key,
      formats,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/download — dosyayı indir ve sun ─────────────────────────────────
app.get('/api/download', async (req, res) => {
  const { url, format_id, audio_only } = req.query;
  if (!url) return res.status(400).json({ error: 'URL gerekli' });

  const timestamp = Date.now();
  const baseName = String(timestamp);

  const outTemplate = join(DOWNLOADS_DIR, `${baseName}.%(ext)s`);

  // FFmpeg location argümanı — sadece FFMPEG_DIR tanımlıysa ekle
  const ffmpegArgs = FFMPEG_DIR ? ['--ffmpeg-location', FFMPEG_DIR] : [];

  let args;

  if (audio_only === 'true') {
    args = [
      '--no-playlist',
      '--no-warnings',
      '--no-part',
      '--no-continue',
      ...ffmpegArgs,
      '-f', 'bestaudio/best',
      '-x',
      '--audio-format', 'mp3',
      '--audio-quality', '0',
      '-o', outTemplate,
      url,
    ];
  } else {
    const fmtSelector = format_id
      ? `${format_id}+bestaudio[ext=m4a]/${format_id}+bestaudio/best`
      : 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best';

    args = [
      '--no-playlist',
      '--no-warnings',
      '--no-part',
      '--no-continue',
      ...ffmpegArgs,
      '-f', fmtSelector,
      '--merge-output-format', 'mp4',
      '-o', outTemplate,
      url,
    ];
  }

  try {
    await runYtDlp(args);

    const files = readdirSync(DOWNLOADS_DIR)
      .filter(f => f.startsWith(baseName) && !f.endsWith('.part'));

    if (files.length === 0) {
      return res.status(500).json({ error: 'Dosya oluşturulamadı' });
    }

    const fileName = files.sort((a, b) => {
      const sa = statSync(join(DOWNLOADS_DIR, a)).size;
      const sb = statSync(join(DOWNLOADS_DIR, b)).size;
      return sb - sa;
    })[0];

    res.json({ file: `/downloads/${encodeURIComponent(fileName)}`, name: fileName });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/formats — hızlı format listesi ─────────────────────────────────
app.get('/api/formats', async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'URL gerekli' });

  try {
    const { stdout } = await runYtDlp([
      '--list-formats',
      '--no-playlist',
      '--no-warnings',
      url,
    ]);
    res.json({ raw: stdout });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/health — sunucu durumu ─────────────────────────────────────────
app.get('/api/health', (req, res) => {
  const files = readdirSync(DOWNLOADS_DIR).filter(f => !f.endsWith('.part'));
  res.json({
    status: 'ok',
    downloadsDir: DOWNLOADS_DIR,
    cachedFiles: files.length,
    ffmpegDir: FFMPEG_DIR || '(PATH\'ten)',
  });
});

app.listen(PORT, () => {
  console.log(`✅ MultiTool backend çalışıyor: http://localhost:${PORT}`);
  console.log(`📁 Downloads: ${DOWNLOADS_DIR}`);
  console.log(`🎬 FFmpeg: ${FFMPEG_DIR || 'PATH\'ten otomatik'}`);
  console.log(`🌐 İzin verilen originler: ${ALLOWED_ORIGINS.join(', ')}`);
});