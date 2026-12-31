import fs from 'node:fs';
import { google } from 'googleapis';
import { getAllSettings, setSetting } from '../db.js';
import { buildCaptionText, resolveLocalCoverPath, resolveLocalMediaPath } from './media.js';

const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
];

function getOAuthClient() {
  const settings = getAllSettings();
  const clientId = String(settings.yt_client_id || '').trim();
  const clientSecret = String(settings.yt_client_secret || '').trim();
  const redirectUri = String(settings.yt_redirect_uri || '').trim();

  if (!clientId || !clientSecret) {
    throw new Error('YouTube Client ID & Client Secret belum diisi di Settings.');
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);

  if (settings.yt_tokens) {
    try {
      const tokens =
        typeof settings.yt_tokens === 'string'
          ? JSON.parse(settings.yt_tokens)
          : settings.yt_tokens;
      oauth2Client.setCredentials(tokens);
    } catch {
      // Ignore malformed stored tokens
    }
  }

  oauth2Client.on('tokens', (newTokens) => {
    const currentRaw = getAllSettings().yt_tokens;
    let current = {};
    try {
      current = typeof currentRaw === 'string' ? JSON.parse(currentRaw || '{}') : currentRaw || {};
    } catch {
      current = {};
    }
    const merged = { ...current, ...newTokens };
    setSetting('yt_tokens', JSON.stringify(merged));
  });

  return oauth2Client;
}

export function getYouTubeAuthUrl() {
  const client = getOAuthClient();
  return client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES,
  });
}

export async function handleYouTubeOAuthCallback(code) {
  const client = getOAuthClient();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);
  setSetting('yt_tokens', JSON.stringify(tokens));

  const channel = await testYouTubeConnection();
  return channel;
}

export async function testYouTubeConnection() {
  const settings = getAllSettings();
  if (!settings.yt_tokens) {
    throw new Error('Akun YouTube belum terhubung. Klik "Connect YouTube" di Settings.');
  }
  const auth = getOAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });
  const res = await youtube.channels.list({
    part: ['snippet', 'statistics'],
    mine: true,
  });

  const channel = res.data.items?.[0];
  if (!channel) {
    throw new Error('Tidak ditemukan channel YouTube pada akun Google ini.');
  }

  const title = channel.snippet?.title || 'YouTube Channel';
  setSetting('yt_channel_title', title);
  return {
    id: channel.id,
    title,
    subscribers: channel.statistics?.subscriberCount || '0',
    videos: channel.statistics?.videoCount || '0',
  };
}

export function disconnectYouTube() {
  setSetting('yt_tokens', '');
  setSetting('yt_channel_title', '');
}

function extractTags(hashtagsText) {
  if (!hashtagsText) return ['Shorts'];
  const matches = String(hashtagsText).match(/#?([a-zA-Z0-9_]+)/g) || [];
  const tags = matches.map((t) => t.replace(/^#/, '')).filter(Boolean);
  if (!tags.some((t) => t.toLowerCase() === 'shorts')) {
    tags.push('Shorts');
  }
  return tags.slice(0, 30);
}

export async function publishToYouTube(post, onLog) {
  const settings = getAllSettings();
  if (!settings.yt_tokens) {
    throw new Error('Akun YouTube belum terhubung. Hubungkan dulu lewat menu Settings.');
  }

  const localPath = resolveLocalMediaPath(post.media_path);
  if (!localPath || !fs.existsSync(localPath)) {
    throw new Error(
      `File video lokal tidak ditemukan untuk YouTube upload: ${post.media_path || '(kosong)'}`
    );
  }

  const auth = getOAuthClient();
  const youtube = google.youtube({ version: 'v3', auth });

  let title = (post.title || 'Untitled Short').trim();
  if (title.length > 100) {
    title = title.slice(0, 97) + '...';
  }

  let description = buildCaptionText(post);
  if (post.yt_auto_shorts_tag && !/#shorts\b/i.test(description)) {
    description = description ? `${description}\n\n#Shorts` : '#Shorts';
  }

  onLog?.(`Uploading video ke YouTube Shorts (${title})...`);

  const res = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title,
        description,
        tags: extractTags(post.hashtags),
        categoryId: '22', // People & Blogs
      },
      status: {
        privacyStatus: post.yt_privacy || 'public',
        selfDeclaredMadeForKids: Boolean(post.yt_made_for_kids),
      },
    },
    media: {
      body: fs.createReadStream(localPath),
    },
  });

  const videoId = res.data?.id;
  if (!videoId) {
    throw new Error('YouTube API tidak mengembalikan video ID.');
  }

  if (post.cover_path) {
    const coverFullPath = resolveLocalCoverPath(post.cover_path);
    if (coverFullPath && fs.existsSync(coverFullPath)) {
      try {
        onLog?.('Mengupload sampul kustom ke YouTube...');
        await youtube.thumbnails.set({
          videoId,
          media: {
            body: fs.createReadStream(coverFullPath),
          },
        });
        onLog?.('Sampul kustom YouTube berhasil dipasang.');
      } catch (thumbErr) {
        onLog?.(`Catatan sampul YouTube: ${thumbErr.message}`);
      }
    }
  }

  return {
    videoId,
    url: `https://youtube.com/shorts/${videoId}`,
  };
}
