import React, { useEffect, useRef, useState } from 'react';
import { api, encodeMediaPath, formatLocalDateTime, toDatetimeLocalValue } from '../lib/api.js';

export function PreviewModal({ post, igUsername, onClose, onUpdated, onOpenEdit, onNotify }) {
  const [mode, setMode] = useState('reels');
  const [timeText, setTimeText] = useState('00:00 / 00:00');
  const videoRef = useRef(null);
  const coverInputRef = useRef(null);

  if (!post) return null;

  const fullCaption = [post.caption, post.hashtags].filter(Boolean).join('\n\n') || post.title;
  const videoSrc = post.media_path ? `/media/${encodeURIComponent(post.media_path)}` : post.media_url || '';

  const fmt = (sec) => {
    if (!Number.isFinite(sec)) return '00:00';
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  };

  const uploadCover = async (blob, name, offsetMs = 0) => {
    try {
      const fd = new FormData();
      fd.append('cover', blob, name);
      const up = await api('/api/covers/upload', { method: 'POST', body: fd });
      const res = await api(`/api/posts/${post.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cover_path: up.cover_path, thumb_offset_ms: offsetMs }),
      });
      onUpdated(res.post);
      setMode('reels');
      onNotify('Sampul berhasil diperbarui.');
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const captureFrame = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return onNotify('Video belum siap.', true);
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
    if (!blob) return onNotify('Gagal mengambil frame.', true);
    const ms = Math.round((v.currentTime || 0) * 1000);
    await uploadCover(blob, `frame_${post.id}_${ms}.jpg`, ms);
  };

  const resetCover = async () => {
    try {
      const res = await api(`/api/posts/${post.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cover_path: '', thumb_offset_ms: 0 }),
      });
      onUpdated(res.post);
      onNotify('Sampul kustom dihapus.');
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content modal-xl">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-semibold text-[16px] text-ink">{post.title}</h3>
            <div className="text-[12px] text-slate">Post #{post.id}</div>
          </div>
          <button className="btn btn-xs btn-secondary" onClick={onClose}>Tutup</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          <div className="md:col-span-5 flex flex-col gap-3">
            <div className="segmented-inline w-full">
              {[['reels', 'Reels 9:16'], ['grid', 'Grid 3:4'], ['video', 'Video']].map(([k, lbl]) => (
                <button key={k} type="button" className={`qpill flex-1 ${mode === k ? 'active' : ''}`} onClick={() => setMode(k)}>
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex justify-center bg-canvas rounded-2xl p-3">
              <div className={`phone-frame ${mode === 'grid' ? 'mode-grid' : ''}`}>
                {mode !== 'video' && post.cover_path ? (
                  <img
                    src={`/media/${encodeMediaPath(post.cover_path)}?v=${encodeURIComponent(post.updated_at || '')}`}
                    alt="Sampul"
                    className="preview-media"
                  />
                ) : (
                  <video
                    ref={videoRef}
                    src={videoSrc}
                    className="preview-media"
                    playsInline
                    controls={mode === 'video'}
                    muted={mode !== 'video'}
                    onTimeUpdate={(e) => setTimeText(`${fmt(e.target.currentTime)} / ${fmt(e.target.duration)}`)}
                    onLoadedMetadata={(e) => setTimeText(`${fmt(e.target.currentTime)} / ${fmt(e.target.duration)}`)}
                  />
                )}
                {mode === 'reels' && (
                  <div className="phone-overlay">
                    <div className="text-[11px] font-bold text-white mb-0.5">{igUsername ? `@${igUsername}` : '@akun'}</div>
                    <div className="text-[11px] text-gray-200 line-clamp-3">{fullCaption}</div>
                  </div>
                )}
              </div>
            </div>

            {mode === 'video' && (
              <div className="bg-canvas rounded-xl p-2.5 flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-slate tabular-nums">{timeText}</span>
                <button type="button" className="btn btn-xs btn-primary" onClick={captureFrame}>Ambil Frame</button>
              </div>
            )}
          </div>

          <div className="md:col-span-7 flex flex-col gap-3">
            <div className="bg-canvas rounded-2xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate">Sampul</div>
              <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) uploadCover(f, f.name, 0);
                  }}
                />
                <button type="button" className="btn btn-sm btn-primary" onClick={() => coverInputRef.current?.click()}>
                  Upload Gambar
                </button>
                <button type="button" className="btn btn-sm btn-dark" onClick={() => setMode('video')}>
                  Dari Video
                </button>
                {post.cover_path && (
                  <button type="button" className="btn btn-sm btn-danger" onClick={resetCover}>
                    Hapus
                  </button>
                )}
              </div>
              <div className="text-[11.5px] text-slate mt-2">
                {post.cover_path ? `Aktif: ${post.cover_path}` : 'Frame awal video (belum ada sampul kustom).'}
              </div>
            </div>

            <div className="bg-canvas rounded-2xl p-4 text-[12px] flex flex-col gap-2">
              <div className="flex justify-between"><span className="text-slate">Jadwal</span><strong>{formatLocalDateTime(post.scheduled_at)}</strong></div>
              <div className="flex justify-between"><span className="text-slate">Platform</span><strong>{(post.platforms || []).join(', ')}</strong></div>
              <div className="flex justify-between gap-2"><span className="text-slate">File</span><code className="truncate">{post.media_path || '-'}</code></div>
              <div className="bg-white rounded-xl p-3 text-slate whitespace-pre-wrap max-h-[130px] overflow-y-auto mt-1">{fullCaption}</div>
            </div>

            <div className="flex justify-between gap-2">
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => { onClose(); onOpenEdit(post); }}>
                Edit Post
              </button>
              <button type="button" className="btn btn-sm btn-dark" onClick={onClose}>Selesai</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function EditPostModal({ post, presets, onClose, onSaved, onNotify }) {
  const [title, setTitle] = useState(post?.title || '');
  const [caption, setCaption] = useState(post?.caption || '');
  const [hashtags, setHashtags] = useState(post?.hashtags || '');
  const [mediaPath, setMediaPath] = useState(post?.media_path || '');
  const [scheduledAt, setScheduledAt] = useState(toDatetimeLocalValue(post?.scheduled_at));
  const [plat, setPlat] = useState({
    instagram: (post?.platforms || []).includes('instagram'),
    youtube: (post?.platforms || []).includes('youtube'),
    tiktok: (post?.platforms || []).includes('tiktok'),
  });

  if (!post) return null;

  const submit = async (e) => {
    e.preventDefault();
    const platforms = Object.entries(plat).filter(([, v]) => v).map(([k]) => k);
    if (!platforms.length) return onNotify('Pilih minimal 1 platform.', true);
    try {
      await api(`/api/posts/${post.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          caption,
          hashtags,
          media_path: mediaPath,
          scheduled_at: new Date(scheduledAt).toISOString(),
          platforms,
        }),
      });
      onNotify('Jadwal diperbarui.');
      onSaved();
      onClose();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-[15px]">Edit #{post.id}</h3>
          <button className="btn btn-xs btn-secondary" onClick={onClose}>Tutup</button>
        </div>
        <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="field md:col-span-2">
            <label>Judul</label>
            <input className="input" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          {presets.length > 0 && (
            <div className="md:col-span-2 flex items-center gap-1.5 flex-wrap">
              {presets.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  className="btn btn-xs btn-soft-blue"
                  onClick={() => {
                    setCaption((c) => (c ? `${c}\n${pr.caption}` : pr.caption));
                    setHashtags(pr.hashtags || '');
                  }}
                >
                  + {pr.name}
                </button>
              ))}
            </div>
          )}
          <div className="field md:col-span-2">
            <label>Caption</label>
            <textarea className="input" rows={3} value={caption} onChange={(e) => setCaption(e.target.value)} />
          </div>
          <div className="field md:col-span-2">
            <label>Hashtags</label>
            <input className="input" value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
          </div>
          <div className="field">
            <label>File Video</label>
            <input className="input" value={mediaPath} onChange={(e) => setMediaPath(e.target.value)} />
          </div>
          <div className="field">
            <label>Jadwal</label>
            <input type="datetime-local" className="input" required value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </div>
          <div className="field md:col-span-2">
            <label>Platform</label>
            <div className="flex gap-2 flex-wrap">
              <label className="plat-check check-ig"><input type="checkbox" checked={plat.instagram} onChange={(e) => setPlat({ ...plat, instagram: e.target.checked })} /> IG</label>
              <label className="plat-check check-yt"><input type="checkbox" checked={plat.youtube} onChange={(e) => setPlat({ ...plat, youtube: e.target.checked })} /> YT</label>
              <label className="plat-check check-tt"><input type="checkbox" checked={plat.tiktok} onChange={(e) => setPlat({ ...plat, tiktok: e.target.checked })} /> TT</label>
            </div>
          </div>
          <div className="md:col-span-2 flex justify-end gap-2 mt-2">
            <button type="button" className="btn btn-sm btn-secondary" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-sm btn-primary">Simpan</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function PublishPlatformModal({ post, onClose, onStarted, onNotify }) {
  const [plat, setPlat] = useState({
    instagram: post ? post.ig_status !== 'published' && (post.platforms.includes('instagram') || post.status === 'published') : false,
    youtube: post ? post.yt_status !== 'published' && (post.platforms.includes('youtube') || post.status === 'published') : false,
    tiktok: post ? post.tt_status !== 'published' && (post.platforms.includes('tiktok') || post.status === 'published') : false,
  });

  if (!post) return null;

  const submit = async (e) => {
    e.preventDefault();
    const platforms = Object.entries(plat).filter(([, v]) => v).map(([k]) => k);
    if (!platforms.length) return onNotify('Pilih minimal 1 platform.', true);
    try {
      await api(`/api/posts/${post.id}/publish-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platforms }),
      });
      onNotify(`Upload dimulai: ${platforms.join(', ')}`);
      onClose();
      setTimeout(onStarted, 1500);
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const badge = (st) =>
    st === 'published' ? (
      <span className="pill pill-green">Sudah Published</span>
    ) : st === 'failed' ? (
      <span className="pill pill-red">Failed</span>
    ) : (
      <span className="pill pill-gray">{st === 'pending' ? 'Pending' : 'Belum'}</span>
    );

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" style={{ maxWidth: 440 }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="font-semibold text-[15px]">Post ke Platform</h3>
            <div className="text-[12px] text-slate">#{post.id} — {post.title}</div>
          </div>
          <button className="btn btn-xs btn-secondary" onClick={onClose}>Tutup</button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-2.5">
          <label className="flex items-center justify-between bg-canvas rounded-xl px-3.5 py-2.5 cursor-pointer">
            <span className="inline-flex items-center gap-2 font-semibold text-[13px]">
              <input type="checkbox" checked={plat.instagram} onChange={(e) => setPlat({ ...plat, instagram: e.target.checked })} />
              <span className="plat-chip chip-ig">IG</span>
              <span>Instagram Reels</span>
            </span>
            {badge(post.ig_status)}
          </label>
          <label className="flex items-center justify-between bg-canvas rounded-xl px-3.5 py-2.5 cursor-pointer">
            <span className="inline-flex items-center gap-2 font-semibold text-[13px]">
              <input type="checkbox" checked={plat.youtube} onChange={(e) => setPlat({ ...plat, youtube: e.target.checked })} />
              <span className="plat-chip chip-yt">YT</span>
              <span>YouTube Shorts</span>
            </span>
            {badge(post.yt_status)}
          </label>
          <label className="flex items-center justify-between bg-canvas rounded-xl px-3.5 py-2.5 cursor-pointer">
            <span className="inline-flex items-center gap-2 font-semibold text-[13px]">
              <input type="checkbox" checked={plat.tiktok} onChange={(e) => setPlat({ ...plat, tiktok: e.target.checked })} />
              <span className="plat-chip chip-tt">TT</span>
              <span>TikTok</span>
            </span>
            {badge(post.tt_status)}
          </label>
          <div className="flex justify-end gap-2 mt-2">
            <button type="button" className="btn btn-sm btn-secondary" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-sm btn-primary">Mulai Upload</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function LogsModal({ postId, onClose }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!postId) return;
    setLoading(true);
    api(`/api/posts/${postId}`)
      .then((res) => setLogs(res.logs || []))
      .finally(() => setLoading(false));
  }, [postId]);

  if (!postId) return null;

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content modal-lg">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-[15px]">Log #{postId}</h3>
          <button className="btn btn-xs btn-secondary" onClick={onClose}>Tutup</button>
        </div>
        <div className="flex flex-col gap-2">
          {loading ? (
            <div className="text-slate text-[12px]">Memuat...</div>
          ) : logs.length === 0 ? (
            <div className="text-slate text-[12px]">Belum ada log.</div>
          ) : (
            logs.map((l) => (
              <div
                key={l.id}
                className={`log-row ${
                  l.level === 'error'
                    ? 'log-row-error'
                    : l.level === 'success'
                      ? 'log-row-success'
                      : ''
                }`}
              >
                <div className="text-[11px] opacity-80 mb-0.5">
                  <strong>[{String(l.platform).toUpperCase()}]</strong> {formatLocalDateTime(l.created_at)}
                </div>
                <div>{l.message}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
