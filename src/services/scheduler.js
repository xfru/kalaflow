import {
  addLog,
  getAllSettings,
  getDuePosts,
  getPost,
  resetStuckProcessing,
  updatePost,
} from '../db.js';
import { publishToInstagramReels } from './instagram.js';
import { publishToTikTok } from './tiktok.js';
import { publishToYouTube } from './youtube.js';

let timer = null;
let isTicking = false;
let lastTickAt = null;
const activePostIds = new Set();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function processPost(postId, { manual = false } = {}) {
  const id = Number(postId);
  if (activePostIds.has(id)) {
    throw new Error('Post ini sedang diproses.');
  }

  const post = getPost(id);
  if (!post) throw new Error('Post tidak ditemukan.');

  activePostIds.add(id);
  try {
    const settings = getAllSettings();
    const dryRun = Boolean(settings.dry_run);

    updatePost(id, { status: 'processing' });
    addLog(
      id,
      'system',
      'info',
      `${manual ? '[Manual] ' : ''}Memulai proses upload${dryRun ? ' (DRY-RUN MODE)' : ''}...`
    );

    const targets = post.platforms || [];
    const needIg = targets.includes('instagram') && post.ig_status !== 'published';
    const needYt = targets.includes('youtube') && post.yt_status !== 'published';
    const needTt = targets.includes('tiktok') && post.tt_status !== 'published';

    let igStatus = post.ig_status;
    let ytStatus = post.yt_status;
    let ttStatus = post.tt_status;

    if (needIg) {
      updatePost(id, { ig_status: 'processing', ig_error: '' });
      try {
        if (dryRun) {
          addLog(id, 'instagram', 'info', '[DRY-RUN] Simulasi upload ke Instagram Reels...');
          await sleep(600);
          const fakeId = `dry_ig_${Date.now()}`;
          igStatus = 'published';
          updatePost(id, {
            ig_status: 'published',
            ig_post_id: fakeId,
            ig_permalink: `https://instagram.com/reel/${fakeId}`,
            ig_error: '',
          });
          addLog(id, 'instagram', 'success', `[DRY-RUN] Berhasil simulasi IG Reels (${fakeId})`);
        } else {
          const res = await publishToInstagramReels(post, (msg) =>
            addLog(id, 'instagram', 'info', msg)
          );
          igStatus = 'published';
          updatePost(id, {
            ig_status: 'published',
            ig_post_id: res.postId,
            ig_permalink: res.permalink || '',
            ig_error: '',
          });
          addLog(
            id,
            'instagram',
            'success',
            `Berhasil publish IG Reels! ID: ${res.postId}${res.permalink ? ` (${res.permalink})` : ''}`
          );
        }
      } catch (err) {
        igStatus = 'failed';
        updatePost(id, { ig_status: 'failed', ig_error: err.message });
        addLog(id, 'instagram', 'error', `Gagal upload IG Reels: ${err.message}`);
      }
    }

    if (needYt) {
      updatePost(id, { yt_status: 'processing', yt_error: '' });
      try {
        if (dryRun) {
          addLog(id, 'youtube', 'info', '[DRY-RUN] Simulasi upload ke YouTube Shorts...');
          await sleep(600);
          const fakeId = `dry_yt_${Date.now()}`;
          ytStatus = 'published';
          updatePost(id, {
            yt_status: 'published',
            yt_video_id: fakeId,
            yt_url: `https://youtube.com/shorts/${fakeId}`,
            yt_error: '',
          });
          addLog(id, 'youtube', 'success', `[DRY-RUN] Berhasil simulasi YT Shorts (${fakeId})`);
        } else {
          const res = await publishToYouTube(post, (msg) => addLog(id, 'youtube', 'info', msg));
          ytStatus = 'published';
          updatePost(id, {
            yt_status: 'published',
            yt_video_id: res.videoId,
            yt_url: res.url,
            yt_error: '',
          });
          addLog(id, 'youtube', 'success', `Berhasil publish YouTube Shorts! ${res.url}`);
        }
      } catch (err) {
        ytStatus = 'failed';
        updatePost(id, { yt_status: 'failed', yt_error: err.message });
        addLog(id, 'youtube', 'error', `Gagal upload YouTube Shorts: ${err.message}`);
      }
    }

    if (needTt) {
      updatePost(id, { tt_status: 'processing', tt_error: '' });
      try {
        if (dryRun) {
          addLog(id, 'tiktok', 'info', '[DRY-RUN] Simulasi upload ke TikTok...');
          await sleep(600);
          const fakeId = `dry_tt_${Date.now()}`;
          ttStatus = 'published';
          updatePost(id, {
            tt_status: 'published',
            tt_publish_id: fakeId,
            tt_url: '',
            tt_error: '',
          });
          addLog(id, 'tiktok', 'success', `[DRY-RUN] Berhasil simulasi TikTok (${fakeId})`);
        } else {
          const res = await publishToTikTok(post, (msg) => addLog(id, 'tiktok', 'info', msg));
          ttStatus = 'published';
          updatePost(id, {
            tt_status: 'published',
            tt_publish_id: res.publishId,
            tt_url: res.url || '',
            tt_error: '',
          });
          addLog(
            id,
            'tiktok',
            'success',
            res.status === 'SEND_TO_USER_INBOX'
              ? `Berhasil kirim ke Inbox Draft TikTok! (${res.publishId})`
              : `Berhasil publish TikTok! ${res.url || res.publishId}`
          );
        }
      } catch (err) {
        ttStatus = 'failed';
        updatePost(id, { tt_status: 'failed', tt_error: err.message });
        addLog(id, 'tiktok', 'error', `Gagal upload TikTok: ${err.message}`);
      }
    }

    const activeResults = [];
    if (targets.includes('instagram')) activeResults.push(igStatus);
    if (targets.includes('youtube')) activeResults.push(ytStatus);
    if (targets.includes('tiktok')) activeResults.push(ttStatus);

    const allPublished = activeResults.every((s) => s === 'published');
    const somePublished = activeResults.some((s) => s === 'published');
    const anyFailed = activeResults.some((s) => s === 'failed');

    if (allPublished) {
      updatePost(id, {
        status: 'published',
        published_at: new Date().toISOString(),
      });
    } else if (anyFailed) {
      const latest = getPost(id);
      const nextRetry = (latest.retry_count || 0) + 1;
      if (!manual && nextRetry <= (latest.max_retries ?? 2)) {
        const delayMin = nextRetry * 5;
        const retryAt = new Date(Date.now() + delayMin * 60 * 1000).toISOString();
        updatePost(id, {
          status: 'scheduled',
          retry_count: nextRetry,
          scheduled_at: retryAt,
        });
        addLog(
          id,
          'system',
          'warn',
          `Auto-retry #${nextRetry} dijadwalkan ulang dalam ${delayMin} menit (${retryAt}).`
        );
      } else {
        updatePost(id, {
          status: somePublished ? 'partial' : 'failed',
          retry_count: nextRetry,
        });
      }
    }

    return getPost(id);
  } finally {
    activePostIds.delete(id);
  }
}

export async function runSchedulerTick() {
  if (isTicking) return;
  const settings = getAllSettings();
  if (!settings.scheduler_enabled) return;

  isTicking = true;
  lastTickAt = new Date().toISOString();
  try {
    const duePosts = getDuePosts(lastTickAt);
    for (const post of duePosts) {
      try {
        await processPost(post.id, { manual: false });
      } catch (err) {
        console.error(`[Scheduler] Error processing post #${post.id}:`, err.message);
      }
    }
  } finally {
    isTicking = false;
  }
}

export function startScheduler() {
  const recovered = resetStuckProcessing();
  if (recovered > 0) {
    console.log(`[Scheduler] Recovered ${recovered} stuck processing post(s).`);
  }

  stopScheduler();
  const intervalMs = Math.max(10, Number(getAllSettings().poll_interval_sec || 30)) * 1000;
  timer = setInterval(() => {
    runSchedulerTick().catch((err) => console.error('[Scheduler] Tick error:', err));
  }, intervalMs);

  // Run initial check shortly after boot
  setTimeout(() => {
    runSchedulerTick().catch((err) => console.error('[Scheduler] Initial tick error:', err));
  }, 2000);
}

export function stopScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export function getSchedulerStatus() {
  const settings = getAllSettings();
  return {
    enabled: Boolean(settings.scheduler_enabled),
    dryRun: Boolean(settings.dry_run),
    pollIntervalSec: Number(settings.poll_interval_sec || 30),
    isTicking,
    activePostIds: Array.from(activePostIds),
    lastTickAt,
  };
}
