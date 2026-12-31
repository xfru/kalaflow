import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { getSetting } from '../db.js';

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv']);

export function resolveLocalMediaPath(mediaPath) {
  if (!mediaPath) return '';
  const trimmed = String(mediaPath).trim();
  if (!trimmed) return '';

  if (path.isAbsolute(trimmed)) {
    return trimmed;
  }

  const inMedia = path.join(PATHS.media, trimmed);
  if (fs.existsSync(inMedia)) return inMedia;

  // Try appending common video extensions if missing
  if (!path.extname(trimmed)) {
    for (const ext of VIDEO_EXTS) {
      const withExt = path.join(PATHS.media, `${trimmed}${ext}`);
      if (fs.existsSync(withExt)) return withExt;
    }
  }

  // Case-insensitive + space/underscore/hyphen-insensitive match in media/
  if (fs.existsSync(PATHS.media)) {
    const norm = (s) =>
      s
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '');
    const targetLower = trimmed.toLowerCase();
    const targetNorm = norm(trimmed);
    const entries = fs.readdirSync(PATHS.media);
    const found = entries.find((name) => {
      return name.toLowerCase() === targetLower || norm(name) === targetNorm;
    });
    if (found) return path.join(PATHS.media, found);
  }

  const inRoot = path.join(PATHS.root, trimmed);
  if (fs.existsSync(inRoot)) return inRoot;

  return inMedia;
}

export function listLocalMediaFiles() {
  if (!fs.existsSync(PATHS.media)) return [];
  const entries = fs.readdirSync(PATHS.media, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && VIDEO_EXTS.has(path.extname(e.name).toLowerCase()))
    .map((e) => {
      const fullPath = path.join(PATHS.media, e.name);
      const stat = fs.statSync(fullPath);
      return {
        filename: e.name,
        size: stat.size,
        modifiedAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt));
}

export function resolveInstagramVideoUrl(post) {
  if (post.media_url && /^https?:\/\//i.test(post.media_url.trim())) {
    return post.media_url.trim();
  }

  const publicBase = String(getSetting('public_base_url') || '').replace(/\/+$/, '');
  if (!publicBase) {
    throw new Error(
      'Instagram Graph API membutuhkan URL video publik (HTTPS). Isi "Public Base URL" di Settings (misal pakai Cloudflare Tunnel / ngrok) atau isi kolom Media URL langsung.'
    );
  }

  const localPath = resolveLocalMediaPath(post.media_path);
  if (!localPath || !fs.existsSync(localPath)) {
    throw new Error(`File video lokal tidak ditemukan: ${post.media_path || '(kosong)'}`);
  }

  const relFromMedia = path.relative(PATHS.media, localPath);
  if (relFromMedia.startsWith('..') || path.isAbsolute(relFromMedia)) {
    throw new Error(
      `File video harus berada di dalam folder media/ agar bisa diakses lewat Public Base URL: ${post.media_path}`
    );
  }

  const urlPath = relFromMedia
    .split(path.sep)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `${publicBase}/media/${urlPath}`;
}

export function resolveLocalCoverPath(coverPath) {
  if (!coverPath) return '';
  const trimmed = String(coverPath).trim();
  if (!trimmed) return '';
  if (path.isAbsolute(trimmed)) return trimmed;
  const inMedia = path.join(PATHS.media, trimmed);
  if (fs.existsSync(inMedia)) return inMedia;
  const inCovers = path.join(PATHS.covers, path.basename(trimmed));
  if (fs.existsSync(inCovers)) return inCovers;
  return inMedia;
}

export function resolveInstagramCoverUrl(post) {
  if (!post.cover_path) return '';
  const trimmed = String(post.cover_path).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  const publicBase = String(getSetting('public_base_url') || '').replace(/\/+$/, '');
  if (!publicBase) return '';

  const localPath = resolveLocalCoverPath(trimmed);
  if (!localPath || !fs.existsSync(localPath)) return '';

  const relFromMedia = path.relative(PATHS.media, localPath);
  if (relFromMedia.startsWith('..') || path.isAbsolute(relFromMedia)) return '';

  const urlPath = relFromMedia
    .split(path.sep)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `${publicBase}/media/${urlPath}`;
}

export function buildCaptionText(post) {
  const parts = [];
  if (post.caption && post.caption.trim()) {
    parts.push(post.caption.trim());
  } else if (post.title && post.title.trim()) {
    parts.push(post.title.trim());
  }
  if (post.hashtags && post.hashtags.trim()) {
    parts.push(post.hashtags.trim());
  }
  return parts.join('\n\n').trim();
}
