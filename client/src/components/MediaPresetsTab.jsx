import React, { useEffect, useState } from 'react';
import { Film, Plus, Sparkles, Trash2 } from 'lucide-react';
import { api, formatBytes } from '../lib/api.js';

export default function MediaPresetsTab({ posts, presets, onPresetsChange, onScheduleMedia, onNotify }) {
  const [media, setMedia] = useState([]);
  const [pName, setPName] = useState('');
  const [pCaption, setPCaption] = useState('');
  const [pHashtags, setPHashtags] = useState('');

  const loadMedia = async () => {
    try {
      const res = await api('/api/media');
      setMedia(res.files || []);
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  useEffect(() => {
    loadMedia();
  }, []);

  const usedSet = new Set(posts.map((p) => p.media_path));

  const deleteMedia = async (filename) => {
    if (!confirm(`Hapus file ${filename} dari folder media/?`)) return;
    try {
      await api(`/api/media/${encodeURIComponent(filename)}`, { method: 'DELETE' });
      onNotify('File media dihapus.');
      loadMedia();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const addPreset = async (e) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const next = [
      ...presets,
      { id: `pr_${Date.now()}`, name: pName.trim(), caption: pCaption.trim(), hashtags: pHashtags.trim() },
    ];
    try {
      await api('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presets: next }),
      });
      onPresetsChange(next);
      setPName('');
      setPCaption('');
      setPHashtags('');
      onNotify('Template caption disimpan.');
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const deletePreset = async (id) => {
    const next = presets.filter((p) => p.id !== id);
    try {
      await api('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presets: next }),
      });
      onPresetsChange(next);
      onNotify('Template dihapus.');
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="page-title">Media &amp; Template</h1>
          <div className="text-[12px] text-slate mt-0.5">Kelola file video di folder media/ dan bank template caption</div>
        </div>
        <button onClick={loadMedia} className="btn btn-sm btn-white">Refresh Media</button>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Media Library */}
      <div className="xl:col-span-7 panel-card">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="inline-flex items-center gap-2">
            <Film size={16} className="text-[#25B4E8]" />
            <h2 className="section-title">Galeri Media ({media.length})</h2>
          </div>
        </div>

        <div className="flex flex-col gap-2 max-h-[600px] overflow-y-auto pr-1">
          {media.map((f) => {
            const isUsed = usedSet.has(f.filename);
            return (
              <div key={f.filename} className="flex items-center justify-between gap-3 bg-canvas rounded-2xl px-3.5 py-2.5 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[12.5px] text-ink truncate">{f.filename}</div>
                  <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate">
                    <span>{formatBytes(f.size)}</span>
                    <span className={`pill ${isUsed ? 'pill-green' : 'pill-gray'}`}>
                      {isUsed ? 'Terjadwal' : 'Belum Dipakai'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button className="btn btn-xs btn-soft-blue" onClick={() => onScheduleMedia(f.filename)}>
                    <Plus size={12} />
                    <span>Jadwalkan</span>
                  </button>
                  {!isUsed && (
                    <button className="btn btn-xs btn-danger" onClick={() => deleteMedia(f.filename)}>
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Caption & Hashtag Presets */}
      <div className="xl:col-span-5 panel-card flex flex-col gap-4">
        <div className="inline-flex items-center gap-2">
          <Sparkles size={16} className="text-[#FFC125]" />
          <h2 className="section-title">Bank Template Caption &amp; Hashtag</h2>
        </div>

        <form onSubmit={addPreset} className="flex flex-col gap-2.5 bg-canvas rounded-2xl p-3.5">
          <div className="field">
            <label>Nama Template</label>
            <input className="input bg-white" required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Misal: Edukasi TKJ" />
          </div>
          <div className="field">
            <label>CTA / Caption</label>
            <textarea className="input bg-white" rows={2} value={pCaption} onChange={(e) => setPCaption(e.target.value)} placeholder="Save dulu sebelum praktik!" />
          </div>
          <div className="field">
            <label>Hashtags</label>
            <input className="input bg-white" value={pHashtags} onChange={(e) => setPHashtags(e.target.value)} placeholder="#TKJ #Jaringan #Shorts" />
          </div>
          <button type="submit" className="btn btn-sm btn-primary">Tambah Template</button>
        </form>

        <div className="flex flex-col gap-2">
          {presets.map((pr) => (
            <div key={pr.id} className="bg-canvas rounded-2xl p-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-[13px] text-ink">{pr.name}</div>
                {pr.caption && <div className="text-[12px] text-slate mt-0.5">{pr.caption}</div>}
                {pr.hashtags && <div className="text-[11px] text-link mt-1">{pr.hashtags}</div>}
              </div>
              <button type="button" className="btn btn-xs btn-danger shrink-0" onClick={() => deletePreset(pr.id)}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
}
