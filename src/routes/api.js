import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { PATHS } from '../config.js';
import {
  createPost,
  createPostsBulk,
  deletePost,
  getAllSettings,
  getLogs,
  getPost,
  getRecentLogs,
  getStats,
  listPosts,
  saveSettingsPatch,
  setSetting,
  updatePost,
} from '../db.js';
import {
  generateTemplateCsv,
  generateTemplateXlsxBuffer,
  parseSpreadsheetBuffer,
} from '../services/importer.js';
import {
  exchangeInstagramLongLivedToken,
  testInstagramConnection,
} from '../services/instagram.js';
import { listLocalMediaFiles } from '../services/media.js';
import {
  getSchedulerStatus,
  processPost,
  runSchedulerTick,
  startScheduler,
} from '../services/scheduler.js';
import {
  disconnectTikTok,
  getTikTokAuthUrl,
  handleTikTokOAuthCallback,
  testTikTokConnection,
} from '../services/tiktok.js';
import {
  disconnectYouTube,
  getYouTubeAuthUrl,
  handleYouTubeOAuthCallback,
  testYouTubeConnection,
} from '../services/youtube.js';

const router = express.Router();

const videoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, PATHS.media),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.mp4';
    const base = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 80);
    let candidate = `${base}${ext}`;
    if (fs.existsSync(path.join(PATHS.media, candidate))) {
      candidate = `${base}_${Date.now()}${ext}`;
    }
    cb(null, candidate);
  },
});

const uploadMedia = multer({
  storage: videoStorage,
  limits: { fileSize: 512 * 1024 * 1024 }, // 512MB per video
});

const coverStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, PATHS.covers),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    cb(null, `cover_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${safeExt}`);
  },
});

const uploadCover = multer({
  storage: coverStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per cover image
});

const uploadSheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

// --- Status & Overview ---
router.get('/status', (_req, res) => {
  const settings = getAllSettings();
  res.json({
    stats: getStats(),
    scheduler: getSchedulerStatus(),
    connections: {
      instagram: {
        configured: Boolean(settings.ig_access_token),
        username: settings.ig_username || '',
        hasPublicUrl: Boolean(settings.public_base_url),
      },
      youtube: {
        configured: Boolean(settings.yt_client_id && settings.yt_client_secret),
        connected: Boolean(settings.yt_tokens),
        channelTitle: settings.yt_channel_title || '',
      },
      tiktok: {
        configured: Boolean(settings.tt_client_key && settings.tt_client_secret),
        connected: Boolean(settings.tt_tokens),
        username: settings.tt_username || '',
      },
    },
  });
});

// --- Posts CRUD ---
router.get('/posts', (req, res) => {
  const { status, platform, search } = req.query;
  res.json({ posts: listPosts({ status, platform, search }) });
});

router.get('/posts/:id', (req, res) => {
  const post = getPost(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post tidak ditemukan.' });
  res.json({ post, logs: getLogs(post.id) });
});

router.post('/posts', (req, res) => {
  try {
    const body = req.body || {};
    if (!body.scheduled_at) {
      return res.status(400).json({ error: 'scheduled_at wajib diisi.' });
    }
    if (!body.media_path && !body.media_url) {
      return res.status(400).json({ error: 'Pilih file video lokal atau masukkan Media URL.' });
    }
    const post = createPost(body);
    res.status(201).json({ post });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/posts/bulk', (req, res) => {
  try {
    const items = req.body?.items;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Daftar items tidak boleh kosong.' });
    }
    const created = createPostsBulk(items);
    res.status(201).json({ count: created.length, posts: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch('/posts/:id', (req, res) => {
  try {
    const updated = updatePost(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Post tidak ditemukan.' });
    res.json({ post: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/posts/:id', (req, res) => {
  const ok = deletePost(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Post tidak ditemukan.' });
  res.json({ ok: true });
});

router.post('/posts/bulk-delete', (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  let deleted = 0;
  for (const id of ids) {
    if (deletePost(id)) deleted++;
  }
  res.json({ deleted });
});

router.post('/posts/bulk-reschedule', (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const shiftHours = Number(req.body?.shiftHours || 0);
  if (!ids.length || !shiftHours) {
    return res.status(400).json({ error: 'Pilih post dan jumlah jam geser.' });
  }
  let updated = 0;
  for (const id of ids) {
    const p = getPost(id);
    if (!p) continue;
    const nextIso = new Date(new Date(p.scheduled_at).getTime() + shiftHours * 3600 * 1000).toISOString();
    updatePost(id, { scheduled_at: nextIso });
    updated++;
  }
  res.json({ updated });
});

router.post('/posts/bulk-platforms', (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const platforms = Array.isArray(req.body?.platforms) ? req.body.platforms : [];
  if (!ids.length || !platforms.length) {
    return res.status(400).json({ error: 'Pilih post dan minimal 1 platform.' });
  }
  let updated = 0;
  for (const id of ids) {
    if (updatePost(id, { platforms })) updated++;
  }
  res.json({ updated });
});

router.post('/posts/:id/duplicate', (req, res) => {
  const orig = getPost(req.params.id);
  if (!orig) return res.status(404).json({ error: 'Post tidak ditemukan.' });
  const nextAt = new Date(new Date(orig.scheduled_at).getTime() + 24 * 3600 * 1000).toISOString();
  const copy = createPost({
    title: `${orig.title} (Copy)`,
    caption: orig.caption,
    hashtags: orig.hashtags,
    media_path: orig.media_path,
    media_url: orig.media_url,
    cover_path: orig.cover_path,
    thumb_offset_ms: orig.thumb_offset_ms,
    platforms: orig.platforms,
    scheduled_at: nextAt,
    yt_privacy: orig.yt_privacy,
    ig_share_to_feed: orig.ig_share_to_feed,
    yt_made_for_kids: orig.yt_made_for_kids,
    yt_auto_shorts_tag: orig.yt_auto_shorts_tag,
  });
  res.status(201).json({ post: copy });
});

router.get('/posts/export/xlsx', (_req, res) => {
  const rows = listPosts().map((p) => ({
    ID: p.id,
    Status: p.status,
    Jadwal: p.scheduled_at,
    Judul: p.title,
    Caption: p.caption,
    Hashtags: p.hashtags,
    Platform: (p.platforms || []).join(', '),
    File: p.media_path,
    Sampul: p.cover_path,
    IG_Status: p.ig_status,
    IG_Link: p.ig_permalink,
    YT_Status: p.yt_status,
    YT_Link: p.yt_url,
    TT_Status: p.tt_status,
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Jadwal');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="kalaflow_jadwal_export.xlsx"');
  res.send(buf);
});

router.get('/logs/recent', (req, res) => {
  res.json({ logs: getRecentLogs(Number(req.query.limit || 60)) });
});

router.get('/presets', (_req, res) => {
  const all = getAllSettings();
  res.json({ presets: Array.isArray(all.caption_presets) ? all.caption_presets : [] });
});

router.post('/presets', (req, res) => {
  const presets = Array.isArray(req.body?.presets) ? req.body.presets : [];
  setSetting('caption_presets', presets);
  res.json({ presets });
});

router.post('/posts/:id/publish-now', async (req, res) => {
  try {
    const post = getPost(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post tidak ditemukan.' });

    const requested = Array.isArray(req.body?.platforms)
      ? req.body.platforms.filter((p) => ['instagram', 'youtube', 'tiktok'].includes(p))
      : null;

    if (requested && requested.length > 0) {
      const mergedPlatforms = Array.from(new Set([...(post.platforms || []), ...requested]));
      const patch = { platforms: mergedPlatforms, status: 'scheduled' };
      if (requested.includes('instagram')) {
        patch.ig_status = 'pending';
        patch.ig_error = '';
      }
      if (requested.includes('youtube')) {
        patch.yt_status = 'pending';
        patch.yt_error = '';
      }
      if (requested.includes('tiktok')) {
        patch.tt_status = 'pending';
        patch.tt_error = '';
      }
      updatePost(post.id, patch);
    }

    // Trigger asynchronously so UI stays snappy
    processPost(post.id, { manual: true }).catch((err) => {
      console.error(`[Manual Publish #${post.id}]`, err.message);
    });
    res.json({ ok: true, message: 'Proses upload dimulai di background.' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// --- Media Management ---
router.get('/media', (_req, res) => {
  res.json({ files: listLocalMediaFiles() });
});

router.post('/media/upload', uploadMedia.array('files', 100), (req, res) => {
  const files = (req.files || []).map((f) => ({
    filename: f.filename,
    originalName: f.originalname,
    size: f.size,
  }));
  res.status(201).json({ count: files.length, files });
});

router.post('/covers/upload', uploadCover.single('cover'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'File gambar sampul wajib dipilih.' });
  }
  const coverPath = `covers/${req.file.filename}`;
  res.status(201).json({
    cover_path: coverPath,
    url: `/media/${coverPath}`,
  });
});

router.delete('/media/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename);
  const fullPath = path.join(PATHS.media, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'File tidak ditemukan.' });
  }
  fs.unlinkSync(fullPath);
  res.json({ ok: true });
});

// --- Bulk CSV / Excel Import ---
router.post('/import/parse', uploadSheet.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Upload file .csv atau .xlsx terlebih dahulu.' });
    }
    const result = parseSpreadsheetBuffer(req.file.buffer);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/import/template.csv', (_req, res) => {
  const csv = generateTemplateCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="template_jadwal_konten.csv"');
  res.send(csv);
});

router.get('/import/template.xlsx', (_req, res) => {
  const buf = generateTemplateXlsxBuffer();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="template_jadwal_konten.xlsx"');
  res.send(buf);
});

// --- Scheduler Controls ---
router.post('/scheduler/toggle', (req, res) => {
  const current = Boolean(getAllSettings().scheduler_enabled);
  const next = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : !current;
  setSetting('scheduler_enabled', next);
  res.json({ scheduler: getSchedulerStatus() });
});

router.post('/scheduler/tick', async (_req, res) => {
  runSchedulerTick().catch((err) => console.error('[Manual Tick]', err));
  res.json({ ok: true, scheduler: getSchedulerStatus() });
});

// --- Settings ---
router.get('/settings', (_req, res) => {
  const all = getAllSettings();
  const { yt_tokens, tt_tokens, ...safe } = all;
  res.json({
    settings: {
      ...safe,
      yt_connected: Boolean(yt_tokens),
      tt_connected: Boolean(tt_tokens),
    },
  });
});

router.post('/settings', (req, res) => {
  try {
    const patch = req.body || {};
    delete patch.yt_tokens; // managed via OAuth
    delete patch.tt_tokens; // managed via OAuth
    const updated = saveSettingsPatch(patch);
    startScheduler();
    const { yt_tokens, tt_tokens, ...safe } = updated;
    res.json({
      settings: {
        ...safe,
        yt_connected: Boolean(yt_tokens),
        tt_connected: Boolean(tt_tokens),
      },
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// --- YouTube OAuth & Test ---
router.get('/auth/youtube/url', (_req, res) => {
  try {
    const url = getYouTubeAuthUrl();
    res.json({ url });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/auth/youtube/callback', async (req, res) => {
  const code = req.query.code;
  const error = req.query.error;
  if (error) {
    return res.redirect(`/?tab=settings&yt_error=${encodeURIComponent(String(error))}`);
  }
  if (!code) {
    return res.redirect('/?tab=settings&yt_error=missing_code');
  }
  try {
    await handleYouTubeOAuthCallback(String(code));
    res.redirect('/?tab=settings&yt_connected=1');
  } catch (err) {
    res.redirect(`/?tab=settings&yt_error=${encodeURIComponent(err.message)}`);
  }
});

router.post('/auth/youtube/test', async (_req, res) => {
  try {
    const channel = await testYouTubeConnection();
    res.json({ ok: true, channel });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/auth/youtube/disconnect', (_req, res) => {
  disconnectYouTube();
  res.json({ ok: true });
});

// --- Instagram Test & Long-Lived Token ---
router.post('/auth/instagram/test', async (_req, res) => {
  try {
    const account = await testInstagramConnection();
    res.json({ ok: true, account });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/auth/instagram/exchange-token', async (_req, res) => {
  try {
    const result = await exchangeInstagramLongLivedToken();
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// --- TikTok OAuth & Test ---
router.get('/auth/tiktok/url', (_req, res) => {
  try {
    const url = getTikTokAuthUrl();
    res.json({ url });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/auth/tiktok/callback', async (req, res) => {
  const code = req.query.code;
  const error = req.query.error || req.query.error_description;
  if (error) {
    return res.redirect(`/?tab=settings&tt_error=${encodeURIComponent(String(error))}`);
  }
  if (!code) {
    return res.redirect('/?tab=settings&tt_error=missing_code');
  }
  try {
    await handleTikTokOAuthCallback(String(code));
    res.redirect('/?tab=settings&tt_connected=1');
  } catch (err) {
    res.redirect(`/?tab=settings&tt_error=${encodeURIComponent(err.message)}`);
  }
});

router.post('/auth/tiktok/test', async (_req, res) => {
  try {
    const account = await testTikTokConnection();
    res.json({ ok: true, account });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/auth/tiktok/disconnect', (_req, res) => {
  disconnectTikTok();
  res.json({ ok: true });
});

export default router;
