import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { normalizePlatforms } from '../db.js';
import { resolveLocalMediaPath } from './media.js';

function pickField(row, keys) {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
      return row[key];
    }
  }
  return '';
}

function parseTimeParts(rawTime) {
  if (rawTime === '' || rawTime === undefined || rawTime === null) return null;
  if (rawTime instanceof Date && !Number.isNaN(rawTime.getTime())) {
    return { hours: rawTime.getHours(), minutes: rawTime.getMinutes() };
  }
  if (typeof rawTime === 'number' && Number.isFinite(rawTime)) {
    const totalMinutes = Math.round((rawTime % 1) * 24 * 60);
    return {
      hours: Math.floor(totalMinutes / 60) % 24,
      minutes: totalMinutes % 60,
    };
  }
  const match = String(rawTime)
    .trim()
    .match(/^(\d{1,2})[:.](\d{2})/);
  if (match) {
    return { hours: Number(match[1]), minutes: Number(match[2]) };
  }
  return null;
}

function parseScheduleDate(raw, rawTime = '') {
  const timeParts = parseTimeParts(rawTime);

  const applyTime = (dt) => {
    if (timeParts) {
      dt.setHours(timeParts.hours, timeParts.minutes, 0, 0);
    }
    return dt.toISOString();
  };

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    // xlsx cellDates creates UTC-shifted local dates; normalize year/month/day carefully
    const dt = new Date(raw.getTime());
    return applyTime(dt);
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Convert Excel serial date (days since 1899-12-30) directly without timezone drift
    const wholeDays = Math.floor(raw);
    const fracDay = raw - wholeDays;
    const utcDate = new Date((wholeDays - 25569) * 86400 * 1000);
    const fallbackMinutes = Math.round(fracDay * 24 * 60);
    const hours = timeParts ? timeParts.hours : Math.floor(fallbackMinutes / 60) % 24;
    const minutes = timeParts ? timeParts.minutes : fallbackMinutes % 60;
    const dt = new Date(
      utcDate.getUTCFullYear(),
      utcDate.getUTCMonth(),
      utcDate.getUTCDate(),
      hours,
      minutes,
      0,
      0
    );
    if (!Number.isNaN(dt.getTime())) return dt.toISOString();
  }

  const str = String(raw || '').trim();
  if (!str) return null;

  const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(str)
    ? str.replace(/\s+/, 'T')
    : str;

  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return null;
  return applyTime(dt);
}

function parseBool(val, defaultVal = true) {
  if (val === '' || val === undefined || val === null) return defaultVal;
  const s = String(val).trim().toLowerCase();
  if (['false', '0', 'no', 'tidak', 'off'].includes(s)) return false;
  if (['true', '1', 'yes', 'ya', 'on'].includes(s)) return true;
  return defaultVal;
}

export function parseSpreadsheetBuffer(buffer, { skipCompleted = true } = {}) {
  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: false });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase() === 'jadwal') || wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('File tidak memiliki sheet.');
  }
  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  const items = [];
  const errors = [];
  let skippedCount = 0;

  rawRows.forEach((origRow, idx) => {
    const rowNum = idx + 2;
    const row = {};
    for (const [k, v] of Object.entries(origRow)) {
      row[String(k).trim().toLowerCase()] = v;
    }

    const rowStatus = String(pickField(row, ['status']) || '')
      .trim()
      .toLowerCase();
    if (
      skipCompleted &&
      ['tayang', 'dischedule', 'published', 'done', 'selesai'].includes(rowStatus)
    ) {
      skippedCount++;
      return;
    }

    const title = String(
      pickField(row, ['title', 'judul', 'video', 'name', 'nama']) || ''
    ).trim();
    const caption = String(
      pickField(row, ['caption', 'deskripsi', 'description']) || ''
    ).trim();
    const hashtags = String(pickField(row, ['hashtags', 'hashtag', 'tags']) || '').trim();
    let mediaPath = String(
      pickField(row, ['media_path', 'nama file', 'nama_file', 'file', 'filename', 'video_file']) ||
        ''
    ).trim();
    const mediaUrl = String(pickField(row, ['media_url', 'video_url', 'url']) || '').trim();
    const platformRaw =
      pickField(row, ['platforms', 'platform', 'upload di', 'upload_di', 'target']) || 'both';
    const schedRaw = pickField(row, [
      'scheduled_at',
      'schedule',
      'jadwal',
      'tanggal',
      'datetime',
    ]);
    const jamRaw = pickField(row, ['jam', 'time', 'waktu']);
    const ytPrivacy = String(pickField(row, ['yt_privacy', 'privacy']) || 'public')
      .trim()
      .toLowerCase();
    const igShareToFeed = parseBool(pickField(row, ['ig_share_to_feed', 'share_to_feed']), true);
    const ytMadeForKids = parseBool(pickField(row, ['yt_made_for_kids', 'made_for_kids']), false);

    if (!title && !caption && !mediaPath && !mediaUrl && !schedRaw) {
      return;
    }

    // Auto-append .mp4 if filename has no extension
    if (mediaPath && !path.extname(mediaPath)) {
      mediaPath = `${mediaPath}.mp4`;
    }

    const scheduledAt = parseScheduleDate(schedRaw, jamRaw);
    const platforms = normalizePlatforms(platformRaw);
    const platStr = String(platformRaw || '').toLowerCase();
    const isRegularYoutubeOnly =
      platforms.length === 1 &&
      platforms[0] === 'youtube' &&
      !platStr.includes('short');

    // Skip long-form YouTube-only rows (non-Shorts)
    if (isRegularYoutubeOnly) {
      skippedCount++;
      return;
    }

    const rowWarnings = [];
    const rowErrors = [];

    if (!scheduledAt) {
      rowErrors.push(`Format jadwal tidak valid: "${schedRaw}" (gunakan YYYY-MM-DD HH:mm)`);
    }
    if (!mediaPath && !mediaUrl) {
      rowErrors.push('Harus mengisi kolom media_path / Nama file atau media_url');
    } else if (mediaPath) {
      const resolved = resolveLocalMediaPath(mediaPath);
      if (!fs.existsSync(resolved)) {
        rowWarnings.push(
          `File "${mediaPath}" belum ada di folder media/ (taruh file videonya sebelum jam tayang)`
        );
      }
    }

    if (rowErrors.length > 0) {
      errors.push({ row: rowNum, title: title || '(tanpa judul)', errors: rowErrors });
      return;
    }

    items.push({
      row: rowNum,
      title: title || mediaPath.replace(/\.[^.]+$/, '') || `Video #${rowNum}`,
      caption,
      hashtags,
      media_path: mediaPath,
      media_url: mediaUrl,
      platforms,
      scheduled_at: scheduledAt,
      yt_privacy: ['public', 'unlisted', 'private'].includes(ytPrivacy) ? ytPrivacy : 'public',
      ig_share_to_feed: igShareToFeed,
      yt_made_for_kids: ytMadeForKids,
      yt_auto_shorts_tag: !isRegularYoutubeOnly,
      warnings: rowWarnings,
    });
  });

  return { items, errors, skippedCount, totalRows: rawRows.length };
}

export function buildTemplateRows() {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const dayAfter = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const fmt = (d, hh, mm) => {
    const yyyy = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mo}-${dd} ${hh}:${mm}`;
  };

  return [
    {
      title: 'Tips Produktif #1',
      caption: 'Cara cepat atur jadwal konten biar konsisten tiap hari!',
      hashtags: '#reels #shorts #tips #kontenkreator',
      media_path: 'video1.mp4',
      media_url: '',
      platforms: 'instagram,youtube',
      scheduled_at: fmt(tomorrow, '12', '00'),
      yt_privacy: 'public',
      ig_share_to_feed: 'true',
    },
    {
      title: 'Behind The Scene #2',
      caption: 'Intip proses editing video pendek dalam 30 detik.',
      hashtags: '#bts #editing #shorts #reels',
      media_path: 'video2.mp4',
      media_url: '',
      platforms: 'both',
      scheduled_at: fmt(tomorrow, '19', '00'),
      yt_privacy: 'public',
      ig_share_to_feed: 'true',
    },
    {
      title: 'Tutorial Singkat #3',
      caption: 'Khusus YouTube Shorts dulu ya guys!',
      hashtags: '#tutorial #shorts',
      media_path: 'video3.mp4',
      media_url: '',
      platforms: 'youtube',
      scheduled_at: fmt(dayAfter, '18', '00'),
      yt_privacy: 'public',
      ig_share_to_feed: 'true',
    },
  ];
}

export function generateTemplateXlsxBuffer() {
  const rows = buildTemplateRows();
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Schedule');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

export function generateTemplateCsv() {
  const rows = buildTemplateRows();
  const ws = XLSX.utils.json_to_sheet(rows);
  return XLSX.utils.sheet_to_csv(ws);
}
