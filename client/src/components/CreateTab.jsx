import React, { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, Sparkles, Upload } from 'lucide-react';
import { api, formatLocalDateTime, toDatetimeLocalValue } from '../lib/api.js';

export default function CreateTab({ presets, onCreated, onNotify, initialSub, prefillMedia, prefillTime }) {
  const [sub, setSub] = useState(
    initialSub || localStorage.getItem('kalaflow_create_sub') || 'single'
  );
  const [mediaFiles, setMediaFiles] = useState([]);

  // Single post state
  const [spTitle, setSpTitle] = useState('');
  const [spCaption, setSpCaption] = useState('');
  const [spHashtags, setSpHashtags] = useState('');
  const [spMediaSelect, setSpMediaSelect] = useState(prefillMedia || '');
  const [spMediaUrl, setSpMediaUrl] = useState('');
  const [spScheduledAt, setSpScheduledAt] = useState(toDatetimeLocalValue());
  const [spPlat, setSpPlat] = useState({ instagram: true, youtube: true, tiktok: true });
  const [spYtPrivacy, setSpYtPrivacy] = useState('public');
  const [spIgFeed, setSpIgFeed] = useState(true);
  const [spYtShortsTag, setSpYtShortsTag] = useState(true);
  const spVideoRef = useRef(null);
  const spCoverRef = useRef(null);

  // Bulk video state
  const [bulkDrafts, setBulkDrafts] = useState([]);
  const [bulkProgress, setBulkProgress] = useState('');
  const [bulkStartDate, setBulkStartDate] = useState(
    new Date(Date.now() + 86400 * 1000).toISOString().slice(0, 10)
  );
  const [bulkMode, setBulkMode] = useState('slots');
  const [bulkSlots, setBulkSlots] = useState('12:00, 19:00');
  const [bulkIntervalH, setBulkIntervalH] = useState(24);
  const [bulkStartTime, setBulkStartTime] = useState('18:00');
  const [bulkPlat, setBulkPlat] = useState({ instagram: true, youtube: true, tiktok: true });
  const [bulkYtPrivacy, setBulkYtPrivacy] = useState('public');
  const [bulkDefCaption, setBulkDefCaption] = useState('');
  const [bulkDefHashtags, setBulkDefHashtags] = useState('#reels #shorts #fyp');
  const bulkInputRef = useRef(null);

  // Import sheet state
  const [sheetResult, setSheetResult] = useState(null);
  const sheetInputRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('kalaflow_create_sub', sub);
  }, [sub]);

  useEffect(() => {
    if (prefillMedia) {
      setSub('single');
      setSpMediaSelect(prefillMedia);
      setSpTitle(prefillMedia.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
  }, [prefillMedia]);

  useEffect(() => {
    if (prefillTime) {
      setSub('single');
      setSpScheduledAt(toDatetimeLocalValue(prefillTime));
    }
  }, [prefillTime]);

  const pickQuickTime = (hour, minute) => {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);
    if (target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    setSpScheduledAt(toDatetimeLocalValue(target.toISOString()));
    onNotify(`Jadwal diatur ke ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} WIB.`);
  };

  useEffect(() => {
    api('/api/media')
      .then((res) => setMediaFiles(res.files || []))
      .catch(() => {});
  }, [sub]);

  const applyPreset = (preset) => {
    setSpCaption((prev) => (prev ? `${prev}\n${preset.caption}` : preset.caption));
    setSpHashtags(preset.hashtags || '');
    onNotify(`Template "${preset.name}" diterapkan.`);
  };

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    try {
      let mediaPath = spMediaSelect;
      const vidFile = spVideoRef.current?.files?.[0];
      if (vidFile) {
        const fd = new FormData();
        fd.append('files', vidFile);
        const up = await api('/api/media/upload', { method: 'POST', body: fd });
        mediaPath = up.files[0].filename;
      }

      let coverPath = '';
      const covFile = spCoverRef.current?.files?.[0];
      if (covFile) {
        const cfd = new FormData();
        cfd.append('cover', covFile);
        const cup = await api('/api/covers/upload', { method: 'POST', body: cfd });
        coverPath = cup.cover_path;
      }

      const platforms = Object.entries(spPlat)
        .filter(([, v]) => v)
        .map(([k]) => k);
      if (!platforms.length) return onNotify('Pilih minimal 1 platform.', true);

      await api('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: spTitle,
          caption: spCaption,
          hashtags: spHashtags,
          media_path: mediaPath,
          media_url: spMediaUrl,
          cover_path: coverPath,
          scheduled_at: new Date(spScheduledAt).toISOString(),
          platforms,
          yt_privacy: spYtPrivacy,
          ig_share_to_feed: spIgFeed,
          yt_auto_shorts_tag: spYtShortsTag,
        }),
      });

      setSpTitle('');
      setSpCaption('');
      setSpHashtags('');
      setSpMediaUrl('');
      if (spVideoRef.current) spVideoRef.current.value = '';
      if (spCoverRef.current) spCoverRef.current.value = '';
      onNotify('Konten berhasil dijadwalkan.');
      onCreated();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const applySpacing = (drafts) => {
    if (!bulkStartDate || !drafts.length) return drafts;
    const [y, m, d] = bulkStartDate.split('-').map(Number);
    if (bulkMode === 'slots') {
      const raw = bulkSlots
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^\d{1,2}:\d{2}$/.test(s));
      const slots = raw.length ? raw : ['12:00', '19:00'];
      return drafts.map((item, idx) => {
        const dayOff = Math.floor(idx / slots.length);
        const [hh, mm] = slots[idx % slots.length].split(':').map(Number);
        return {
          ...item,
          scheduled_at: new Date(y, m - 1, d + dayOff, hh, mm, 0).toISOString(),
          caption: item.caption || bulkDefCaption,
          hashtags: item.hashtags || bulkDefHashtags,
        };
      });
    }
    const [hh, mm] = (bulkStartTime || '18:00').split(':').map(Number);
    const baseMs = new Date(y, m - 1, d, hh, mm, 0).getTime();
    const stepMs = Math.max(1, Number(bulkIntervalH || 24)) * 3600 * 1000;
    return drafts.map((item, idx) => ({
      ...item,
      scheduled_at: new Date(baseMs + idx * stepMs).toISOString(),
      caption: item.caption || bulkDefCaption,
      hashtags: item.hashtags || bulkDefHashtags,
    }));
  };

  const handleBulkUpload = async (fileList) => {
    if (!fileList || !fileList.length) return;
    setBulkProgress(`Mengupload ${fileList.length} video...`);
    const fd = new FormData();
    for (const f of fileList) fd.append('files', f);
    try {
      const res = await api('/api/media/upload', { method: 'POST', body: fd });
      setBulkProgress(`${res.count} video masuk ke folder media/.`);
      const next = [
        ...bulkDrafts,
        ...res.files.map((f) => ({
          media_path: f.filename,
          title: f.originalName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
          caption: bulkDefCaption,
          hashtags: bulkDefHashtags,
          scheduled_at: '',
        })),
      ];
      setBulkDrafts(applySpacing(next));
    } catch (err) {
      setBulkProgress('');
      onNotify(err.message, true);
    }
  };

  const handleLoadExisting = async () => {
    try {
      const res = await api('/api/media');
      const existing = new Set(bulkDrafts.map((d) => d.media_path));
      const added = (res.files || [])
        .filter((f) => !existing.has(f.filename))
        .map((f) => ({
          media_path: f.filename,
          title: f.filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
          caption: bulkDefCaption,
          hashtags: bulkDefHashtags,
          scheduled_at: '',
        }));
      if (!added.length) return onNotify('Semua file media/ sudah ada di daftar.');
      setBulkDrafts(applySpacing([...bulkDrafts, ...added]));
      onNotify(`${added.length} video dimuat dari media/.`);
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const commitBulk = async () => {
    const platforms = Object.entries(bulkPlat)
      .filter(([, v]) => v)
      .map(([k]) => k);
    if (!platforms.length) return onNotify('Pilih minimal 1 platform.', true);
    try {
      const res = await api('/api/posts/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: bulkDrafts.map((d) => ({ ...d, platforms, yt_privacy: bulkYtPrivacy })),
        }),
      });
      setBulkDrafts([]);
      onNotify(`${res.count} video berhasil dijadwalkan.`);
      onCreated();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const parseSheet = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api('/api/import/parse', { method: 'POST', body: fd });
      setSheetResult(res);
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const commitSheet = async () => {
    if (!sheetResult?.items?.length) return;
    try {
      const res = await api('/api/posts/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: sheetResult.items }),
      });
      setSheetResult(null);
      onNotify(`${res.count} jadwal berhasil di-import.`);
      onCreated();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between gap-3 mb-5 flex-wrap">
        <h1 className="page-title">Tambah Konten</h1>
        <div className="segmented-inline">
          <button type="button" className={`qpill ${sub === 'single' ? 'active' : ''}`} onClick={() => setSub('single')}>
            1 Post
          </button>
          <button type="button" className={`qpill ${sub === 'bulk-videos' ? 'active' : ''}`} onClick={() => setSub('bulk-videos')}>
            Bulk Video
          </button>
          <button type="button" className={`qpill ${sub === 'import-sheet' ? 'active' : ''}`} onClick={() => setSub('import-sheet')}>
            Import Sheet
          </button>
        </div>
      </header>

      {sub === 'single' && (
        <form onSubmit={handleSingleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 panel-card flex flex-col gap-4">
            <div className="field">
              <label>Judul</label>
              <input type="text" className="input" required value={spTitle} onChange={(e) => setSpTitle(e.target.value)} placeholder="Judul video" />
            </div>

            {presets.length > 0 && (
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate mb-1.5">
                  <Sparkles size={12} className="text-[#FFC125]" />
                  <span>Sisipkan Template Caption &amp; Hashtag:</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {presets.map((pr) => (
                    <button key={pr.id} type="button" onClick={() => applyPreset(pr)} className="btn btn-xs btn-soft-blue">
                      + {pr.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="field">
              <label>Caption</label>
              <textarea className="input" rows={4} value={spCaption} onChange={(e) => setSpCaption(e.target.value)} placeholder="Caption IG, TikTok & deskripsi YouTube" />
            </div>
            <div className="field">
              <label>Hashtags</label>
              <input type="text" className="input" value={spHashtags} onChange={(e) => setSpHashtags(e.target.value)} placeholder="#TKJ #Jaringan #Shorts" />
            </div>
          </div>

          <div className="lg:col-span-5 panel-card flex flex-col gap-3.5">
            <div className="field">
              <label>Jadwal Publish</label>
              <input type="datetime-local" className="input" required value={spScheduledAt} onChange={(e) => setSpScheduledAt(e.target.value)} />
              <div className="flex items-center gap-1.5 flex-wrap mt-1">
                <span className="text-[11px] text-slate font-medium">Jam FYP:</span>
                {[
                  ['07:30', 7, 30],
                  ['12:00', 12, 0],
                  ['18:30', 18, 30],
                  ['20:00', 20, 0],
                ].map(([lbl, h, m]) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => pickQuickTime(h, m)}
                    className="btn btn-xs btn-soft-amber"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="field">
                <label>Upload Video</label>
                <input ref={spVideoRef} type="file" accept="video/*" className="input" />
              </div>
              <div className="field">
                <label>Dari media/</label>
                <select className="input" value={spMediaSelect} onChange={(e) => setSpMediaSelect(e.target.value)}>
                  <option value="">-- Pilih file --</option>
                  {mediaFiles.map((f) => (
                    <option key={f.filename} value={f.filename}>{f.filename}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Sampul (JPG / PNG)</label>
              <input ref={spCoverRef} type="file" accept="image/jpeg,image/png,image/webp" className="input" />
            </div>
            <div className="field">
              <label>Direct URL (opsional)</label>
              <input type="url" className="input" value={spMediaUrl} onChange={(e) => setSpMediaUrl(e.target.value)} placeholder="https://..." />
            </div>
            <div className="field">
              <label>Platform</label>
              <div className="flex items-center gap-2 flex-wrap">
                <label className="plat-check check-ig">
                  <input type="checkbox" checked={spPlat.instagram} onChange={(e) => setSpPlat({ ...spPlat, instagram: e.target.checked })} /> IG
                </label>
                <label className="plat-check check-yt">
                  <input type="checkbox" checked={spPlat.youtube} onChange={(e) => setSpPlat({ ...spPlat, youtube: e.target.checked })} /> YT
                </label>
                <label className="plat-check check-tt">
                  <input type="checkbox" checked={spPlat.tiktok} onChange={(e) => setSpPlat({ ...spPlat, tiktok: e.target.checked })} /> TT
                </label>
              </div>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <select className="input input-sm" value={spYtPrivacy} onChange={(e) => setSpYtPrivacy(e.target.value)}>
                <option value="public">YT: Public</option>
                <option value="unlisted">YT: Unlisted</option>
                <option value="private">YT: Private</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer">
                <input type="checkbox" checked={spIgFeed} onChange={(e) => setSpIgFeed(e.target.checked)} /> Feed
              </label>
              <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer">
                <input type="checkbox" checked={spYtShortsTag} onChange={(e) => setSpYtShortsTag(e.target.checked)} /> #Shorts
              </label>
            </div>
            <button type="submit" className="btn btn-primary w-full py-2.5 mt-1">Simpan Jadwal</button>
          </div>
        </form>
      )}

      {sub === 'bulk-videos' && (
        <div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 panel-card">
              <h3 className="font-semibold text-[14px] mb-3">1. Pilih Video</h3>
              <div
                className="dropzone"
                onClick={() => bulkInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleBulkUpload(e.dataTransfer.files);
                }}
              >
                <input
                  ref={bulkInputRef}
                  type="file"
                  accept="video/*"
                  multiple
                  hidden
                  onChange={(e) => {
                    handleBulkUpload(e.target.files);
                    e.target.value = '';
                  }}
                />
                <Upload size={22} className="mx-auto mb-2 text-[#25B4E8]" />
                <div className="font-semibold text-[13px] text-ink">Drop file MP4 / MOV atau klik</div>
                <div className="text-[12px] text-slate mt-1">Hingga 100 video sekaligus</div>
              </div>
              {bulkProgress && <div className="text-[12px] text-slate mt-2">{bulkProgress}</div>}
              <div className="mt-3">
                <button type="button" onClick={handleLoadExisting} className="btn btn-sm btn-secondary">
                  Muat dari media/
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 panel-card">
              <h3 className="font-semibold text-[14px] mb-3">2. Pola Jadwal</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="field">
                  <label>Mulai Tanggal</label>
                  <input type="date" className="input" value={bulkStartDate} onChange={(e) => setBulkStartDate(e.target.value)} />
                </div>
                <div className="field">
                  <label>Mode Waktu</label>
                  <select className="input" value={bulkMode} onChange={(e) => setBulkMode(e.target.value)}>
                    <option value="slots">Slot Jam Harian</option>
                    <option value="interval">Interval Jam</option>
                  </select>
                </div>
                {bulkMode === 'slots' ? (
                  <div className="field">
                    <label>Slot Jam</label>
                    <input type="text" className="input" value={bulkSlots} onChange={(e) => setBulkSlots(e.target.value)} />
                  </div>
                ) : (
                  <div className="field">
                    <label>Interval (jam) &amp; Mulai</label>
                    <div className="flex gap-2">
                      <input type="number" className="input" min={1} value={bulkIntervalH} onChange={(e) => setBulkIntervalH(e.target.value)} />
                      <input type="time" className="input" value={bulkStartTime} onChange={(e) => setBulkStartTime(e.target.value)} />
                    </div>
                  </div>
                )}
                <div className="field">
                  <label>Platform</label>
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="plat-check check-ig">
                      <input type="checkbox" checked={bulkPlat.instagram} onChange={(e) => setBulkPlat({ ...bulkPlat, instagram: e.target.checked })} /> IG
                    </label>
                    <label className="plat-check check-yt">
                      <input type="checkbox" checked={bulkPlat.youtube} onChange={(e) => setBulkPlat({ ...bulkPlat, youtube: e.target.checked })} /> YT
                    </label>
                    <label className="plat-check check-tt">
                      <input type="checkbox" checked={bulkPlat.tiktok} onChange={(e) => setBulkPlat({ ...bulkPlat, tiktok: e.target.checked })} /> TT
                    </label>
                  </div>
                </div>
                <div className="field">
                  <label>Caption Default</label>
                  <input type="text" className="input" value={bulkDefCaption} onChange={(e) => setBulkDefCaption(e.target.value)} />
                </div>
                <div className="field">
                  <label>Hashtags</label>
                  <input type="text" className="input" value={bulkDefHashtags} onChange={(e) => setBulkDefHashtags(e.target.value)} />
                </div>
              </div>
              <div className="mt-3.5">
                <button type="button" onClick={() => setBulkDrafts((d) => applySpacing(d))} className="btn btn-sm btn-dark">
                  Terapkan Pola
                </button>
              </div>
            </div>
          </div>

          <div className="panel-card p-0 overflow-hidden mt-5">
            <div className="flex items-center justify-between gap-2 p-4 border-b-soft">
              <h3 className="font-semibold text-[14px]">3. Daftar ({bulkDrafts.length})</h3>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setBulkDrafts([])} className="btn btn-sm btn-secondary">Kosongkan</button>
                <button type="button" onClick={commitBulk} disabled={!bulkDrafts.length} className="btn btn-sm btn-primary">
                  Jadwalkan Semua
                </button>
              </div>
            </div>
            <div className="p-3 flex flex-col gap-2">
              {bulkDrafts.length === 0 ? (
                <div className="text-center text-muted py-6">Belum ada video dipilih.</div>
              ) : (
                bulkDrafts.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-canvas rounded-2xl p-2.5">
                    <div className="md:col-span-3 truncate"><code>{item.media_path}</code></div>
                    <input
                      className="input input-sm md:col-span-3"
                      value={item.title}
                      onChange={(e) => setBulkDrafts((arr) => arr.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))}
                    />
                    <input
                      className="input input-sm md:col-span-3"
                      value={item.caption}
                      placeholder="Caption"
                      onChange={(e) => setBulkDrafts((arr) => arr.map((x, i) => (i === idx ? { ...x, caption: e.target.value } : x)))}
                    />
                    <input
                      type="datetime-local"
                      className="input input-sm md:col-span-2"
                      value={toDatetimeLocalValue(item.scheduled_at)}
                      onChange={(e) =>
                        setBulkDrafts((arr) =>
                          arr.map((x, i) => (i === idx ? { ...x, scheduled_at: new Date(e.target.value).toISOString() } : x))
                        )
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-xs btn-danger md:col-span-1"
                      onClick={() => setBulkDrafts((arr) => arr.filter((_, i) => i !== idx))}
                    >
                      Hapus
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {sub === 'import-sheet' && (
        <div>
          <div className="panel-card">
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <h3 className="font-semibold text-[14px]">Upload Spreadsheet</h3>
              <div className="flex items-center gap-2">
                <a href="/api/import/template.xlsx" className="btn btn-xs btn-secondary">Template .XLSX</a>
                <a href="/api/import/template.csv" className="btn btn-xs btn-secondary">Template .CSV</a>
              </div>
            </div>
            <div
              className="dropzone"
              onClick={() => sheetInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                parseSheet(e.dataTransfer.files[0]);
              }}
            >
              <input
                ref={sheetInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                hidden
                onChange={(e) => {
                  parseSheet(e.target.files[0]);
                  e.target.value = '';
                }}
              />
              <FileSpreadsheet size={24} className="mx-auto mb-2 text-[#7ED321]" />
              <div className="font-semibold text-[14px] text-ink">Drop file .xlsx atau .csv di sini</div>
              <div className="text-[12px] text-slate mt-1">Baris Tayang/Dischedule &amp; YouTube panjang otomatis dilewati</div>
            </div>
          </div>

          {sheetResult && (
            <div className="panel-card p-0 overflow-hidden mt-5">
              <div className="flex items-center justify-between gap-2 p-4 border-b-soft">
                <h3 className="font-semibold text-[14px]">
                  Hasil ({sheetResult.items?.length || 0} valid, {sheetResult.errors?.length || 0} error)
                </h3>
                <button type="button" onClick={commitSheet} disabled={!sheetResult.items?.length} className="btn btn-sm btn-primary">
                  Import ke Jadwal
                </button>
              </div>
              <div className="p-3 flex flex-col gap-2">
                {(sheetResult.items || []).map((it) => (
                  <div key={it.row} className="flex items-center justify-between gap-3 bg-canvas rounded-xl px-3.5 py-2 text-[12px] flex-wrap">
                    <span className="font-semibold text-ink">{it.title}</span>
                    <code>{it.media_path || it.media_url}</code>
                    <span className="text-slate">{formatLocalDateTime(it.scheduled_at)}</span>
                    <span className="pill pill-green">{(it.platforms || []).join(', ')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
