import { DatabaseSync } from 'node:sqlite';
import { ENV_DEFAULTS, PATHS } from './config.js';

const db = new DatabaseSync(PATHS.db);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    hashtags TEXT NOT NULL DEFAULT '',
    media_path TEXT NOT NULL DEFAULT '',
    media_url TEXT NOT NULL DEFAULT '',
    platforms TEXT NOT NULL DEFAULT '["instagram","youtube"]',
    scheduled_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'scheduled',
    ig_status TEXT NOT NULL DEFAULT 'pending',
    ig_post_id TEXT NOT NULL DEFAULT '',
    ig_permalink TEXT NOT NULL DEFAULT '',
    ig_error TEXT NOT NULL DEFAULT '',
    ig_share_to_feed INTEGER NOT NULL DEFAULT 1,
    yt_status TEXT NOT NULL DEFAULT 'pending',
    yt_video_id TEXT NOT NULL DEFAULT '',
    yt_url TEXT NOT NULL DEFAULT '',
    yt_error TEXT NOT NULL DEFAULT '',
    yt_privacy TEXT NOT NULL DEFAULT 'public',
    yt_made_for_kids INTEGER NOT NULL DEFAULT 0,
    yt_auto_shorts_tag INTEGER NOT NULL DEFAULT 1,
    retry_count INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 2,
    published_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS post_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    platform TEXT NOT NULL DEFAULT 'system',
    level TEXT NOT NULL DEFAULT 'info',
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_posts_status_schedule ON posts(status, scheduled_at);
  CREATE INDEX IF NOT EXISTS idx_post_logs_post_id ON post_logs(post_id);
`);

// Safe migrations for existing databases
const postCols = new Set(db.prepare('PRAGMA table_info(posts)').all().map((c) => c.name));
if (!postCols.has('cover_path')) {
  db.exec("ALTER TABLE posts ADD COLUMN cover_path TEXT NOT NULL DEFAULT '';");
}
if (!postCols.has('thumb_offset_ms')) {
  db.exec('ALTER TABLE posts ADD COLUMN thumb_offset_ms INTEGER NOT NULL DEFAULT 0;');
}
if (!postCols.has('tt_status')) {
  db.exec("ALTER TABLE posts ADD COLUMN tt_status TEXT NOT NULL DEFAULT 'skipped';");
}
if (!postCols.has('tt_publish_id')) {
  db.exec("ALTER TABLE posts ADD COLUMN tt_publish_id TEXT NOT NULL DEFAULT '';");
}
if (!postCols.has('tt_url')) {
  db.exec("ALTER TABLE posts ADD COLUMN tt_url TEXT NOT NULL DEFAULT '';");
}
if (!postCols.has('tt_error')) {
  db.exec("ALTER TABLE posts ADD COLUMN tt_error TEXT NOT NULL DEFAULT '';");
}

function nowIso() {
  return new Date().toISOString();
}

function hydratePost(row) {
  if (!row) return null;
  let platforms = [];
  try {
    platforms = JSON.parse(row.platforms || '[]');
  } catch {
    platforms = [];
  }
  return {
    ...row,
    platforms,
    ig_share_to_feed: Boolean(row.ig_share_to_feed),
    yt_made_for_kids: Boolean(row.yt_made_for_kids),
    yt_auto_shorts_tag: Boolean(row.yt_auto_shorts_tag),
  };
}

export function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (row) {
    try {
      return JSON.parse(row.value);
    } catch {
      return row.value;
    }
  }
  return ENV_DEFAULTS[key];
}

export function setSetting(key, value) {
  const serialized = JSON.stringify(value);
  db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(key, serialized, nowIso());
}

export function getAllSettings() {
  const result = { ...ENV_DEFAULTS };
  const rows = db.prepare('SELECT key, value FROM settings').all();
  for (const row of rows) {
    try {
      result[row.key] = JSON.parse(row.value);
    } catch {
      result[row.key] = row.value;
    }
  }
  return result;
}

export function saveSettingsPatch(patch) {
  const allowed = new Set(Object.keys(ENV_DEFAULTS));
  for (const [key, val] of Object.entries(patch)) {
    if (!allowed.has(key)) continue;
    setSetting(key, val);
  }
  return getAllSettings();
}

export function addLog(postId, platform, level, message) {
  db.prepare(`
    INSERT INTO post_logs (post_id, platform, level, message, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(postId, platform || 'system', level || 'info', String(message), nowIso());
}

export function getLogs(postId) {
  return db
    .prepare('SELECT * FROM post_logs WHERE post_id = ? ORDER BY id DESC LIMIT 100')
    .all(postId);
}

export function getRecentLogs(limit = 60) {
  return db
    .prepare(`
      SELECT l.*, p.title AS post_title
      FROM post_logs l
      LEFT JOIN posts p ON p.id = l.post_id
      ORDER BY l.id DESC
      LIMIT ?
    `)
    .all(Number(limit) || 60);
}

export function normalizePlatforms(input) {
  const list = Array.isArray(input)
    ? input
    : String(input || '')
        .split(/[,;|+]/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

  const normalized = new Set();
  for (const item of list) {
    if (['ig', 'instagram', 'reels', 'ig_reels'].includes(item)) {
      normalized.add('instagram');
    } else if (['yt', 'youtube', 'shorts', 'yt_shorts'].includes(item)) {
      normalized.add('youtube');
    } else if (['tt', 'tiktok', 'tik_tok'].includes(item)) {
      normalized.add('tiktok');
    } else if (item === 'both') {
      normalized.add('instagram');
      normalized.add('youtube');
    } else if (item === 'all') {
      normalized.add('instagram');
      normalized.add('youtube');
      normalized.add('tiktok');
    }
  }
  if (normalized.size === 0) {
    normalized.add('instagram');
    normalized.add('youtube');
  }
  return Array.from(normalized);
}

export function createPost(data) {
  const now = nowIso();
  const platforms = normalizePlatforms(data.platforms);
  const igStatus = platforms.includes('instagram') ? 'pending' : 'skipped';
  const ytStatus = platforms.includes('youtube') ? 'pending' : 'skipped';
  const ttStatus = platforms.includes('tiktok') ? 'pending' : 'skipped';
  const status = data.status === 'draft' ? 'draft' : 'scheduled';

  const stmt = db.prepare(`
    INSERT INTO posts (
      title, caption, hashtags, media_path, media_url, cover_path, thumb_offset_ms, platforms,
      scheduled_at, status, ig_status, ig_share_to_feed,
      yt_status, yt_privacy, yt_made_for_kids, yt_auto_shorts_tag,
      tt_status, max_retries, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    String(data.title || 'Untitled Video').trim(),
    String(data.caption || ''),
    String(data.hashtags || ''),
    String(data.media_path || ''),
    String(data.media_url || ''),
    String(data.cover_path || ''),
    Number.isFinite(Number(data.thumb_offset_ms)) ? Math.max(0, Math.round(Number(data.thumb_offset_ms))) : 0,
    JSON.stringify(platforms),
    new Date(data.scheduled_at).toISOString(),
    status,
    igStatus,
    data.ig_share_to_feed === false ? 0 : 1,
    ytStatus,
    ['public', 'unlisted', 'private'].includes(data.yt_privacy) ? data.yt_privacy : 'public',
    data.yt_made_for_kids ? 1 : 0,
    data.yt_auto_shorts_tag === false ? 0 : 1,
    ttStatus,
    Number.isFinite(Number(data.max_retries)) ? Number(data.max_retries) : 2,
    now,
    now
  );

  const post = getPost(Number(info.lastInsertRowid));
  addLog(post.id, 'system', 'info', `Post dijadwalkan untuk ${post.scheduled_at} (${platforms.join(', ')})`);
  return post;
}

export function createPostsBulk(items) {
  const created = [];
  db.exec('BEGIN');
  try {
    for (const item of items) {
      created.push(createPost(item));
    }
    db.exec('COMMIT');
    return created;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getPost(id) {
  const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(id));
  return hydratePost(row);
}

export function listPosts({ status, platform, search } = {}) {
  const clauses = [];
  const params = [];

  if (status && status !== 'all') {
    clauses.push('status = ?');
    params.push(status);
  }
  if (platform && platform !== 'all') {
    clauses.push('platforms LIKE ?');
    params.push(`%"${platform}"%`);
  }
  if (search && search.trim()) {
    clauses.push('(title LIKE ? OR caption LIKE ? OR hashtags LIKE ? OR media_path LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM posts ${where} ORDER BY datetime(scheduled_at) ASC, id DESC`)
    .all(...params);
  return rows.map(hydratePost);
}

export function updatePost(id, patch) {
  const existing = getPost(id);
  if (!existing) return null;

  const updates = {};
  if (patch.title !== undefined) updates.title = String(patch.title).trim();
  if (patch.caption !== undefined) updates.caption = String(patch.caption);
  if (patch.hashtags !== undefined) updates.hashtags = String(patch.hashtags);
  if (patch.media_path !== undefined) updates.media_path = String(patch.media_path);
  if (patch.media_url !== undefined) updates.media_url = String(patch.media_url);
  if (patch.cover_path !== undefined) updates.cover_path = String(patch.cover_path);
  if (patch.thumb_offset_ms !== undefined) {
    updates.thumb_offset_ms = Math.max(0, Math.round(Number(patch.thumb_offset_ms) || 0));
  }
  if (patch.scheduled_at !== undefined) {
    updates.scheduled_at = new Date(patch.scheduled_at).toISOString();
  }
  if (patch.platforms !== undefined) {
    const platforms = normalizePlatforms(patch.platforms);
    updates.platforms = JSON.stringify(platforms);
    if (existing.ig_status !== 'published') {
      updates.ig_status = platforms.includes('instagram') ? 'pending' : 'skipped';
    }
    if (existing.yt_status !== 'published') {
      updates.yt_status = platforms.includes('youtube') ? 'pending' : 'skipped';
    }
    if (existing.tt_status !== 'published') {
      updates.tt_status = platforms.includes('tiktok') ? 'pending' : 'skipped';
    }
    const nextIg = updates.ig_status ?? existing.ig_status;
    const nextYt = updates.yt_status ?? existing.yt_status;
    const nextTt = updates.tt_status ?? existing.tt_status;
    const hasPending =
      (platforms.includes('instagram') && nextIg === 'pending') ||
      (platforms.includes('youtube') && nextYt === 'pending') ||
      (platforms.includes('tiktok') && nextTt === 'pending');
    if (hasPending && existing.status === 'published' && patch.status === undefined) {
      updates.status = 'scheduled';
    }
  }
  if (patch.status !== undefined) updates.status = String(patch.status);
  if (patch.ig_status !== undefined) updates.ig_status = String(patch.ig_status);
  if (patch.ig_post_id !== undefined) updates.ig_post_id = String(patch.ig_post_id);
  if (patch.ig_permalink !== undefined) updates.ig_permalink = String(patch.ig_permalink);
  if (patch.ig_error !== undefined) updates.ig_error = String(patch.ig_error);
  if (patch.ig_share_to_feed !== undefined) updates.ig_share_to_feed = patch.ig_share_to_feed ? 1 : 0;
  if (patch.yt_status !== undefined) updates.yt_status = String(patch.yt_status);
  if (patch.yt_video_id !== undefined) updates.yt_video_id = String(patch.yt_video_id);
  if (patch.yt_url !== undefined) updates.yt_url = String(patch.yt_url);
  if (patch.yt_error !== undefined) updates.yt_error = String(patch.yt_error);
  if (patch.yt_privacy !== undefined) updates.yt_privacy = String(patch.yt_privacy);
  if (patch.yt_made_for_kids !== undefined) updates.yt_made_for_kids = patch.yt_made_for_kids ? 1 : 0;
  if (patch.yt_auto_shorts_tag !== undefined) updates.yt_auto_shorts_tag = patch.yt_auto_shorts_tag ? 1 : 0;
  if (patch.tt_status !== undefined) updates.tt_status = String(patch.tt_status);
  if (patch.tt_publish_id !== undefined) updates.tt_publish_id = String(patch.tt_publish_id);
  if (patch.tt_url !== undefined) updates.tt_url = String(patch.tt_url);
  if (patch.tt_error !== undefined) updates.tt_error = String(patch.tt_error);
  if (patch.retry_count !== undefined) updates.retry_count = Number(patch.retry_count);
  if (patch.published_at !== undefined) updates.published_at = String(patch.published_at);

  updates.updated_at = nowIso();

  const keys = Object.keys(updates);
  const setClause = keys.map((k) => `${k} = ?`).join(', ');
  const values = keys.map((k) => updates[k]);
  db.prepare(`UPDATE posts SET ${setClause} WHERE id = ?`).run(...values, Number(id));
  return getPost(id);
}

export function deletePost(id) {
  const res = db.prepare('DELETE FROM posts WHERE id = ?').run(Number(id));
  return res.changes > 0;
}

export function getDuePosts(now = nowIso()) {
  const rows = db
    .prepare(`
      SELECT * FROM posts
      WHERE status = 'scheduled' AND datetime(scheduled_at) <= datetime(?)
      ORDER BY datetime(scheduled_at) ASC, id ASC
    `)
    .all(now);
  return rows.map(hydratePost);
}

export function resetStuckProcessing() {
  const res = db
    .prepare(`
      UPDATE posts
      SET status = 'scheduled', updated_at = ?
      WHERE status = 'processing'
    `)
    .run(nowIso());
  return res.changes;
}

export function getStats() {
  const rows = db
    .prepare('SELECT status, COUNT(*) as count FROM posts GROUP BY status')
    .all();
  const counts = {
    total: 0,
    draft: 0,
    scheduled: 0,
    processing: 0,
    published: 0,
    partial: 0,
    failed: 0,
  };
  for (const r of rows) {
    counts[r.status] = Number(r.count);
    counts.total += Number(r.count);
  }
  const nextRow = db
    .prepare(`
      SELECT id, title, scheduled_at, platforms
      FROM posts
      WHERE status = 'scheduled'
      ORDER BY datetime(scheduled_at) ASC
      LIMIT 1
    `)
    .get();
  return {
    counts,
    nextPost: nextRow ? hydratePost(nextRow) : null,
  };
}
