// Native Mobile & PWA Helper Utilities

export function haptic(pattern = 10) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported devices
  }
}

export async function sharePostNative(post, onNotify) {
  const url = post.yt_url || post.ig_permalink || post.tt_url || window.location.origin;
  const text = [post.title, post.caption, post.hashtags].filter(Boolean).join('\n');

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: post.title || 'KalaFlow Post',
        text,
        url,
      });
      haptic([12, 30, 12]);
      return true;
    } catch (err) {
      if (err?.name === 'AbortError') return false;
    }
  }

  // Fallback to clipboard copy
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`.trim());
    haptic(15);
    onNotify?.('Teks & link post disalin ke clipboard.');
    return true;
  } catch {
    onNotify?.('Gagal menyalin info post.', true);
    return false;
  }
}

export function updateThemeColorMeta(isDark) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isDark ? '#10151C' : '#F4F8FD');
  }
}
