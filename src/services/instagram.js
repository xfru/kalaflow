import { getAllSettings, setSetting } from '../db.js';
import { buildCaptionText, resolveInstagramCoverUrl, resolveInstagramVideoUrl } from './media.js';

function isInstagramLoginMode(settings = getAllSettings()) {
  const token = String(settings.ig_access_token || '').trim();
  // Auto-detect by token prefix so Unified Login (EAA...) and Instagram Login (IG...) both work seamlessly
  if (token.startsWith('IG')) return true;
  if (token.startsWith('EAA')) return false;
  const mode = String(settings.ig_auth_mode || 'instagram_login').trim();
  return mode === 'instagram_login';
}

function getGraphBase(settings = getAllSettings()) {
  const version = String(settings.ig_graph_version || 'v21.0').trim();
  const host = isInstagramLoginMode(settings)
    ? 'https://graph.instagram.com'
    : 'https://graph.facebook.com';
  return `${host}/${version}`;
}

async function graphFetch(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const errMsg =
      data.error?.error_user_msg ||
      data.error?.message ||
      `Meta Graph API HTTP ${res.status}`;
    const code = data.error?.code ? ` (code ${data.error.code})` : '';
    throw new Error(`${errMsg}${code}`);
  }
  return data;
}

export async function testInstagramConnection() {
  const settings = getAllSettings();
  const accessToken = String(settings.ig_access_token || '').trim();
  const igLogin = isInstagramLoginMode(settings);
  let igUserId = String(settings.ig_user_id || '').trim();

  if (!accessToken) {
    throw new Error('IG Access Token belum diisi di Settings.');
  }

  if (igLogin) {
    const url = `${getGraphBase(
      settings
    )}/me?fields=user_id,username,name,followers_count,media_count&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const data = await graphFetch(url);
    const resolvedId = String(data.user_id || data.id || '');
    if (resolvedId && !igUserId) {
      setSetting('ig_user_id', resolvedId);
      igUserId = resolvedId;
    }
    if (data.username) {
      setSetting('ig_username', data.username);
    }
    return { ...data, id: resolvedId || data.id };
  }

  if (!igUserId) {
    throw new Error('IG User ID wajib diisi untuk mode Facebook Login.');
  }

  const url = `${getGraphBase(settings)}/${encodeURIComponent(
    igUserId
  )}?fields=id,username,name,followers_count,media_count&access_token=${encodeURIComponent(
    accessToken
  )}`;
  const data = await graphFetch(url);
  if (data.username) {
    setSetting('ig_username', data.username);
  }
  return data;
}

export async function exchangeInstagramLongLivedToken() {
  const settings = getAllSettings();
  const igLogin = isInstagramLoginMode(settings);
  const appId = String(settings.ig_app_id || '').trim();
  const appSecret = String(settings.ig_app_secret || '').trim();
  const token = String(settings.ig_access_token || '').trim();

  if (!token || !appSecret) {
    throw new Error('Isi App Secret dan Access Token terlebih dahulu.');
  }

  let url;
  if (igLogin) {
    const params = new URLSearchParams({
      grant_type: 'ig_exchange_token',
      client_secret: appSecret,
      access_token: token,
    });
    url = `https://graph.instagram.com/access_token?${params.toString()}`;
  } else {
    if (!appId) {
      throw new Error('Isi Meta App ID, App Secret, dan Access Token terlebih dahulu.');
    }
    const params = new URLSearchParams({
      grant_type: 'fb_exchange_token',
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: token,
    });
    url = `${getGraphBase(settings)}/oauth/access_token?${params.toString()}`;
  }

  const data = await graphFetch(url);
  if (!data.access_token) {
    throw new Error('Gagal mendapatkan long-lived access token dari Meta.');
  }

  setSetting('ig_access_token', data.access_token);
  return {
    expiresInDays: data.expires_in ? Math.round(data.expires_in / 86400) : 60,
    tokenPreview: `${data.access_token.slice(0, 12)}...${data.access_token.slice(-6)}`,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function publishToInstagramReels(post, onLog) {
  const settings = getAllSettings();
  const igLogin = isInstagramLoginMode(settings);
  let igUserId = String(settings.ig_user_id || '').trim();
  const accessToken = String(settings.ig_access_token || '').trim();

  if (!accessToken) {
    throw new Error('IG Access Token belum diisi di Settings.');
  }

  const base = getGraphBase(settings);

  // Auto-resolve IG User ID in Instagram Login mode if left blank
  if (!igUserId && igLogin) {
    const me = await graphFetch(
      `${base}/me?fields=user_id,username&access_token=${encodeURIComponent(accessToken)}`
    );
    igUserId = String(me.user_id || me.id || '');
    if (igUserId) setSetting('ig_user_id', igUserId);
  }

  if (!igUserId) {
    throw new Error('IG User ID belum diisi di Settings.');
  }

  const videoUrl = resolveInstagramVideoUrl(post);
  const coverUrl = resolveInstagramCoverUrl(post);
  const caption = buildCaptionText(post);

  onLog?.(`Membuat IG Reels media container dari ${videoUrl}...`);

  const createBody = new URLSearchParams({
    media_type: 'REELS',
    video_url: videoUrl,
    caption,
    share_to_feed: post.ig_share_to_feed ? 'true' : 'false',
    access_token: accessToken,
  });

  if (coverUrl) {
    createBody.set('cover_url', coverUrl);
    onLog?.(`Menggunakan sampul kustom: ${coverUrl}`);
  } else if (Number(post.thumb_offset_ms) > 0) {
    createBody.set('thumb_offset', String(Math.round(Number(post.thumb_offset_ms))));
  }

  const container = await graphFetch(`${base}/${encodeURIComponent(igUserId)}/media`, {
    method: 'POST',
    body: createBody,
  });

  const creationId = container.id;
  if (!creationId) {
    throw new Error('Meta API tidak mengembalikan creation_id.');
  }

  onLog?.(`Container dibuat (${creationId}). Menunggu Meta memproses video...`);

  const maxAttempts = 40; // ~3.3 minutes
  let ready = false;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await sleep(5000);
    const statusData = await graphFetch(
      `${base}/${encodeURIComponent(
        creationId
      )}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
    );
    const code = statusData.status_code;
    if (code === 'FINISHED') {
      ready = true;
      break;
    }
    if (code === 'ERROR' || code === 'EXPIRED') {
      throw new Error(
        `Meta gagal memproses video (${code}): ${statusData.status || 'Periksa format MP4/H.264/AAC & resolusi Reels.'}`
      );
    }
    if (attempt % 4 === 0) {
      onLog?.(`Masih diproses Meta... (status: ${code || 'IN_PROGRESS'}, cek #${attempt})`);
    }
  }

  if (!ready) {
    throw new Error('Timeout menunggu Meta memproses video Reels (>3 menit).');
  }

  onLog?.('Video siap! Mempublikasikan IG Reels...');

  const publishBody = new URLSearchParams({
    creation_id: creationId,
    access_token: accessToken,
  });

  const published = await graphFetch(`${base}/${encodeURIComponent(igUserId)}/media_publish`, {
    method: 'POST',
    body: publishBody,
  });

  const mediaId = published.id;
  let permalink = '';
  try {
    const meta = await graphFetch(
      `${base}/${encodeURIComponent(mediaId)}?fields=permalink&access_token=${encodeURIComponent(
        accessToken
      )}`
    );
    permalink = meta.permalink || '';
  } catch {
    // Non-fatal if permalink lookup fails
  }

  return {
    postId: mediaId,
    permalink,
  };
}
