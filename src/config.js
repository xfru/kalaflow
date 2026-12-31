import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');

export const PATHS = {
  root: ROOT_DIR,
  data: path.join(ROOT_DIR, 'data'),
  db: path.join(ROOT_DIR, 'data', 'scheduler.sqlite'),
  media: path.join(ROOT_DIR, 'media'),
  covers: path.join(ROOT_DIR, 'media', 'covers'),
  uploads: path.join(ROOT_DIR, 'uploads'),
  public: path.join(ROOT_DIR, 'public'),
};

for (const dir of [PATHS.data, PATHS.media, PATHS.covers, PATHS.uploads, PATHS.public]) {
  fs.mkdirSync(dir, { recursive: true });
}

export const ENV_DEFAULTS = {
  port: Number(process.env.PORT || 3000),
  tz: process.env.TZ || 'Asia/Jakarta',
  dry_run: String(process.env.DRY_RUN ?? 'true').toLowerCase() === 'true',
  scheduler_enabled: true,
  poll_interval_sec: 30,
  ig_auth_mode: process.env.IG_AUTH_MODE || 'instagram_login',
  ig_user_id: process.env.IG_USER_ID || '',
  ig_access_token: process.env.IG_ACCESS_TOKEN || '',
  ig_app_id: process.env.IG_APP_ID || '',
  ig_app_secret: process.env.IG_APP_SECRET || '',
  ig_graph_version: process.env.IG_GRAPH_VERSION || 'v21.0',
  public_base_url: (process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, ''),
  yt_client_id: process.env.YT_CLIENT_ID || '',
  yt_client_secret: process.env.YT_CLIENT_SECRET || '',
  yt_redirect_uri:
    process.env.YT_REDIRECT_URI ||
    `http://localhost:${process.env.PORT || 3000}/api/auth/youtube/callback`,
  yt_tokens: '',
  yt_channel_title: '',
  ig_username: '',
  tt_client_key: process.env.TT_CLIENT_KEY || '',
  tt_client_secret: process.env.TT_CLIENT_SECRET || '',
  tt_redirect_uri:
    process.env.TT_REDIRECT_URI ||
    `http://localhost:${process.env.PORT || 3000}/api/auth/tiktok/callback`,
  tt_tokens: '',
  tt_username: '',
  tt_post_mode: process.env.TT_POST_MODE || 'inbox',
  tt_privacy: process.env.TT_PRIVACY || 'SELF_ONLY',
  caption_presets: [
    {
      id: 'preset_tkj',
      name: 'TKJ Jaringan',
      caption: 'Save dulu biar nggak lupa pas praktik!',
      hashtags: '#TKJ #Jaringan #BelajarIT #Shorts',
    },
    {
      id: 'preset_adu',
      name: 'Adu Perangkat CTA',
      caption: 'Lo tim mana? Tulis alasan lo di kolom komentar!',
      hashtags: '#TKJ #Komputer #TechID #Shorts',
    },
  ],
};
