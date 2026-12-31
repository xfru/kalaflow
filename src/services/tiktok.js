import crypto from 'node:crypto';
import fs from 'node:fs';
import { getAllSettings, setSetting } from '../db.js';
import { buildCaptionText, resolveLocalMediaPath } from './media.js';

const TIKTOK_AUTH_URL = 'https://www.tiktok.com/v2/auth/authorize/';
const TIKTOK_API_BASE = 'https://open.tiktokapis.com/v2';

function parseStoredTokens(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function getEffectiveRedirectUri(settings = getAllSettings()) {
  const configured = String(settings.tt_redirect_uri || '').trim();
  if (configured) return configured;
  const pub = String(settings.public_base_url || '').trim().replace(/\/+$/, '');
  if (pub) return `${pub}/api/auth/tiktok/callback`;
  return `http://localhost:${settings.port || 3000}/api/auth/tiktok/callback`;
}

export function getTikTokAuthUrl() {
  const settings = getAllSettings();
  const clientKey = String(settings.tt_client_key || '').trim();
  if (!clientKey) {
    throw new Error('TikTok Client Key belum diisi di Pengaturan.');
  }

  const redirectUri = getEffectiveRedirectUri(settings);
  const state = crypto.randomBytes(16).toString('hex');
  const postMode = String(settings.tt_post_mode || 'inbox').trim();
  const scope =
    postMode === 'direct'
      ? 'user.info.basic,video.upload,video.publish'
      : 'user.info.basic,video.upload';
  const params = new URLSearchParams({
    client_key: clientKey,
    scope,
    response_type: 'code',
    redirect_uri: redirectUri,
    state,
  });

  return `${TIKTOK_AUTH_URL}?${params.toString()}`;
}

export async function handleTikTokOAuthCallback(code) {
  const settings = getAllSettings();
  const clientKey = String(settings.tt_client_key || '').trim();
  const clientSecret = String(settings.tt_client_secret || '').trim();
  if (!clientKey || !clientSecret) {
    throw new Error('TikTok Client Key & Client Secret belum diisi di Pengaturan.');
  }

  const redirectUri = getEffectiveRedirectUri(settings);
  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  });

  const res = await fetch(`${TIKTOK_API_BASE}/oauth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    throw new Error(data.error_description || data.error || `TikTok OAuth HTTP ${res.status}`);
  }

  const tokenPayload = {
    ...data,
    expires_at: Date.now() + Number(data.expires_in || 86400) * 1000,
  };
  setSetting('tt_tokens', JSON.stringify(tokenPayload));

  return testTikTokConnection();
}

async function getValidAccessToken() {
  const settings = getAllSettings();
  const tokens = parseStoredTokens(settings.tt_tokens);
  if (!tokens || !tokens.access_token) {
    throw new Error('Akun TikTok belum terhubung. Klik "Connect TikTok" di Pengaturan.');
  }

  // Refresh if within 5 minutes of expiry
  if (tokens.refresh_token && tokens.expires_at && Date.now() >= tokens.expires_at - 5 * 60 * 1000) {
    const clientKey = String(settings.tt_client_key || '').trim();
    const clientSecret = String(settings.tt_client_secret || '').trim();
    if (clientKey && clientSecret) {
      const body = new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh_token,
      });
      const res = await fetch(`${TIKTOK_API_BASE}/oauth/token/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      const refreshed = await res.json().catch(() => ({}));
      if (res.ok && refreshed.access_token) {
        const merged = {
          ...tokens,
          ...refreshed,
          expires_at: Date.now() + Number(refreshed.expires_in || 86400) * 1000,
        };
        setSetting('tt_tokens', JSON.stringify(merged));
        return merged.access_token;
      }
    }
  }

  return tokens.access_token;
}

export async function testTikTokConnection() {
  const accessToken = await getValidAccessToken();
  const res = await fetch(
    `${TIKTOK_API_BASE}/user/info/?fields=open_id,display_name`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data.error && data.error.code && data.error.code !== 'ok')) {
    throw new Error(data.error?.message || `TikTok API HTTP ${res.status}`);
  }

  const user = data.data?.user || {};
  const label = user.display_name || user.open_id || 'TikTok Account';
  setSetting('tt_username', label);
  return {
    openId: user.open_id || '',
    username: label,
    displayName: label,
  };
}

export function disconnectTikTok() {
  setSetting('tt_tokens', '');
  setSetting('tt_username', '');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function publishToTikTok(post, onLog) {
  const settings = getAllSettings();
  const accessToken = await getValidAccessToken();

  const localPath = resolveLocalMediaPath(post.media_path);
  if (!localPath || !fs.existsSync(localPath)) {
    throw new Error(`File video lokal tidak ditemukan untuk TikTok: ${post.media_path || '(kosong)'}`);
  }

  const stat = fs.statSync(localPath);
  const videoSize = stat.size;
  if (!videoSize) {
    throw new Error('File video kosong (0 bytes).');
  }

  // TikTok chunking rules: <= 64MB single chunk, otherwise 10MB chunks (last chunk absorbs remainder)
  const MAX_SINGLE = 64 * 1024 * 1024;
  const CHUNK_TARGET = 10 * 1024 * 1024;
  const totalChunks = videoSize <= MAX_SINGLE ? 1 : Math.floor(videoSize / CHUNK_TARGET);
  const chunkSize = videoSize <= MAX_SINGLE ? videoSize : CHUNK_TARGET;

  const postMode = String(settings.tt_post_mode || 'inbox').trim();
  const isDirect = postMode === 'direct';
  const endpoint = isDirect
    ? `${TIKTOK_API_BASE}/post/publish/video/init/`
    : `${TIKTOK_API_BASE}/post/publish/inbox/video/init/`;

  const caption = buildCaptionText(post).slice(0, 2200);
  const privacy = String(settings.tt_privacy || 'SELF_ONLY').trim();

  const initPayload = isDirect
    ? {
        post_info: {
          title: caption,
          privacy_level: privacy,
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
          video_cover_timestamp_ms: Math.max(0, Number(post.thumb_offset_ms || 0)),
        },
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: videoSize,
          chunk_size: chunkSize,
          total_chunk_count: totalChunks,
        },
      }
    : {
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: videoSize,
          chunk_size: chunkSize,
          total_chunk_count: totalChunks,
        },
      };

  onLog?.(
    `Menginisiasi upload TikTok (${isDirect ? `Direct Post - ${privacy}` : 'Inbox Draft'})...`
  );

  const initRes = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(initPayload),
  });
  const initData = await initRes.json().catch(() => ({}));
  if (!initRes.ok || (initData.error && initData.error.code && initData.error.code !== 'ok')) {
    throw new Error(
      initData.error?.message || `TikTok init upload gagal (HTTP ${initRes.status})`
    );
  }

  const publishId = initData.data?.publish_id;
  const uploadUrl = initData.data?.upload_url;
  if (!publishId || !uploadUrl) {
    throw new Error('TikTok API tidak mengembalikan publish_id / upload_url.');
  }

  onLog?.(`Mengupload video ke server TikTok (${totalChunks} chunk)...`);

  const fileBuf = fs.readFileSync(localPath);
  for (let i = 0; i < totalChunks; i++) {
    const start = i * chunkSize;
    const endExclusive = i === totalChunks - 1 ? videoSize : start + chunkSize;
    const slice = fileBuf.subarray(start, endExclusive);
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': String(slice.length),
        'Content-Range': `bytes ${start}-${endExclusive - 1}/${videoSize}`,
      },
      body: slice,
    });
    if (!putRes.ok) {
      const errText = await putRes.text().catch(() => '');
      throw new Error(`Upload chunk TikTok #${i + 1} gagal (HTTP ${putRes.status}): ${errText}`);
    }
  }

  onLog?.(`Upload selesai. Menunggu TikTok memproses (${publishId})...`);

  for (let attempt = 1; attempt <= 30; attempt++) {
    await sleep(4000);
    const stRes = await fetch(`${TIKTOK_API_BASE}/post/publish/status/fetch/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({ publish_id: publishId }),
    });
    const stData = await stRes.json().catch(() => ({}));
    const status = stData.data?.status;
    if (status === 'PUBLISH_COMPLETE' || status === 'SEND_TO_USER_INBOX') {
      const publicId = stData.data?.publicaly_available_post_id?.[0] || '';
      const username = String(settings.tt_username || '').replace(/^@/, '');
      const url =
        publicId && username ? `https://www.tiktok.com/@${username}/video/${publicId}` : '';
      return {
        publishId,
        status,
        url,
      };
    }
    if (status === 'FAILED') {
      throw new Error(
        `TikTok gagal memproses video: ${stData.data?.fail_reason || 'Unknown reason'}`
      );
    }
  }

  return {
    publishId,
    status: 'PROCESSING',
    url: '',
  };
}
