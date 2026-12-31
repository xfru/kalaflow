import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eye,
  FileText,
  Film,
  Flame,
  Globe,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  Trash2,
  Zap,
} from 'lucide-react';
import { api, encodeMediaPath, formatLocalDateTime, statusMeta } from '../lib/api.js';
import { haptic, sharePostNative } from '../lib/mobile.js';
import { IconBubbleRingFlat, IconTrophyFlat } from './KalaIcons.jsx';

function StatusPill({ status }) {
  const [label, cls] = statusMeta(status);
  return <span className={`pill ${cls}`}>{label}</span>;
}

const PRIME_SLOTS = [
  {
    id: 'noon',
    time: '12:00',
    hour: 12,
    minute: 0,
    label: 'Istirahat Siang',
    platforms: ['IG', 'YT', 'TT'],
    badge: 'Ramai',
    badgeCls: 'pill-amber',
  },
  {
    id: 'evening',
    time: '18:30',
    hour: 18,
    minute: 30,
    label: 'Prime Pulang Kerja',
    platforms: ['YT', 'TT', 'IG'],
    badge: 'Terbaik',
    badgeCls: 'pill-green',
  },
  {
    id: 'night',
    time: '20:00',
    hour: 20,
    minute: 0,
    label: 'Peak FYP Malam',
    platforms: ['TT', 'IG'],
    badge: 'FYP Peak',
    badgeCls: 'pill-red',
  },
  {
    id: 'morning',
    time: '07:30',
    hour: 7,
    minute: 30,
    label: 'Pagi Komuter',
    platforms: ['IG', 'YT'],
    badge: 'Stabil',
    badgeCls: 'pill-blue',
  },
];

function nextSlotIso(hour, minute) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  return d.toISOString();
}

export default function DashboardTab({
  posts,
  statusData,
  onReload,
  onNotify,
  onSwitchTab,
  onScheduleAtTime,
  onOpenPreview,
  onOpenPublish,
  onOpenEdit,
  onOpenLogs,
}) {
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPlatform, setFilterPlatform] = useState('all');
  const [filterDate, setFilterDate] = useState('all');
  const [filterCover, setFilterCover] = useState('all');
  const [filterSort, setFilterSort] = useState('asc');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const counts = statusData?.stats?.counts || {
    scheduled: 0,
    processing: 0,
    published: 0,
    failed: 0,
    partial: 0,
  };
  const nextPost = statusData?.stats?.nextPost;
  const conn = statusData?.connections || {};

  // Analytics computed from all posts
  const analytics = useMemo(() => {
    const total = posts.length || 1;
    const igCount = posts.filter((p) => (p.platforms || []).includes('instagram')).length;
    const ytCount = posts.filter((p) => (p.platforms || []).includes('youtube')).length;
    const ttCount = posts.filter((p) => (p.platforms || []).includes('tiktok')).length;
    const coverCount = posts.filter((p) => Boolean(p.cover_path)).length;

    const scheduledTotal = (counts.scheduled || 0) + (counts.processing || 0);
    const publishedTotal = counts.published || 0;
    const issueTotal = (counts.failed || 0) + (counts.partial || 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const buckets = [];
    const byDay = new Map();
    for (let i = 0; i < 14; i++) {
      const d = new Date(today.getTime() + i * 86400 * 1000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const b = { key, label: `${d.getDate()}/${d.getMonth() + 1}`, count: 0 };
      buckets.push(b);
      byDay.set(key, b);
    }

    let in14 = 0;
    for (const p of posts) {
      if (!p.scheduled_at) continue;
      const d = new Date(p.scheduled_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const b = byDay.get(key);
      if (b) {
        b.count++;
        in14++;
      }
    }
    const maxCount = Math.max(1, ...buckets.map((b) => b.count));

    return {
      total: posts.length,
      igCount,
      ytCount,
      ttCount,
      coverCount,
      coverPct: Math.round((coverCount / total) * 100),
      scheduledTotal,
      publishedTotal,
      issueTotal,
      scheduledPct: Math.round((scheduledTotal / total) * 100),
      publishedPct: Math.round((publishedTotal / total) * 100),
      issuePct: Math.round((issueTotal / total) * 100),
      buckets,
      in14,
      maxCount,
    };
  }, [posts, counts]);

  // Filtered & sorted posts
  const visiblePosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 86400 * 1000;
    const end7d = startOfToday + 7 * 86400 * 1000;
    const end30d = startOfToday + 30 * 86400 * 1000;

    let list = posts.filter((p) => {
      if (filterStatus !== 'all' && p.status !== filterStatus) return false;
      if (filterPlatform !== 'all' && !(p.platforms || []).includes(filterPlatform)) return false;
      if (filterCover === 'with' && !p.cover_path) return false;
      if (filterCover === 'without' && p.cover_path) return false;
      if (q) {
        const hay = `${p.title} ${p.caption} ${p.hashtags} ${p.media_path}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterDate !== 'all') {
        const t = new Date(p.scheduled_at).getTime();
        if (Number.isNaN(t)) return false;
        if (filterDate === 'today' && !(t >= startOfToday && t < endOfToday)) return false;
        if (filterDate === '7d' && !(t >= startOfToday && t < end7d)) return false;
        if (filterDate === '30d' && !(t >= startOfToday && t < end30d)) return false;
        if (filterDate === 'past' && !(t < now.getTime())) return false;
      }
      return true;
    });

    if (filterSort === 'desc') {
      list = [...list].sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at));
    } else if (filterSort === 'title') {
      list = [...list].sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
    } else if (filterSort === 'newest') {
      list = [...list].sort((a, b) => b.id - a.id);
    } else {
      list = [...list].sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
    }
    return list;
  }, [posts, filterStatus, filterPlatform, filterDate, filterCover, filterSort, search]);

  const hasFilter =
    filterStatus !== 'all' ||
    filterPlatform !== 'all' ||
    filterDate !== 'all' ||
    filterCover !== 'all' ||
    filterSort !== 'asc' ||
    Boolean(search.trim());

  const resetFilters = () => {
    setFilterStatus('all');
    setFilterPlatform('all');
    setFilterDate('all');
    setFilterCover('all');
    setFilterSort('asc');
    setSearch('');
  };

  useEffect(() => {
    setPage(1);
  }, [filterStatus, filterPlatform, filterDate, filterCover, filterSort, search, pageSize]);

  const totalPages = Math.max(1, Math.ceil(visiblePosts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedPosts = visiblePosts.slice(startIdx, startIdx + pageSize);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allChecked =
    paginatedPosts.length > 0 && paginatedPosts.every((p) => selectedIds.has(p.id));
  const toggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allChecked) {
        paginatedPosts.forEach((p) => next.delete(p.id));
      } else {
        paginatedPosts.forEach((p) => next.add(p.id));
      }
      return next;
    });
  };

  const selectedArray = Array.from(selectedIds).filter((id) =>
    visiblePosts.some((p) => p.id === id)
  );

  const handleBulkDelete = async () => {
    if (!selectedArray.length || !confirm(`Hapus ${selectedArray.length} jadwal terpilih?`)) return;
    try {
      await api('/api/posts/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedArray }),
      });
      setSelectedIds(new Set());
      onNotify(`${selectedArray.length} jadwal dihapus.`);
      onReload();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const handleBulkShift = async (hours) => {
    if (!selectedArray.length) return;
    try {
      await api('/api/posts/bulk-reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedArray, shiftHours: hours }),
      });
      onNotify(`${selectedArray.length} jadwal digeser ${hours > 0 ? `+${hours}` : hours} jam.`);
      onReload();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const handleDuplicate = async (id) => {
    try {
      await api(`/api/posts/${id}/duplicate`, { method: 'POST' });
      onNotify('Jadwal berhasil diduplikat (+1 hari).');
      onReload();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Hapus jadwal post ini?')) return;
    try {
      await api(`/api/posts/${id}`, { method: 'DELETE' });
      onNotify('Jadwal dihapus.');
      onReload();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const handleToggleBot = async () => {
    try {
      await api('/api/scheduler/toggle', { method: 'POST' });
      onNotify('Status scheduler diperbarui.');
      onReload();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const handleTickNow = async () => {
    try {
      await api('/api/scheduler/tick', { method: 'POST' });
      onNotify('Mengecek jadwal jatuh tempo...');
      setTimeout(onReload, 1500);
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* 1. Compact Symmetrical Top Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex items-center justify-between lg:justify-start gap-3 flex-wrap">
          <h1 className="page-title">Dashboard</h1>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-white border border-[var(--divider)] text-[11px] font-semibold text-slate">
              <Globe size={12} className="text-[#25B4E8]" />
              <span>{conn.instagram?.hasPublicUrl ? 'Tunnel ON' : 'Tunnel OFF'}</span>
            </span>
            <span className="plat-chip chip-ig">IG {conn.instagram?.configured ? 'ON' : '-'}</span>
            <span className="plat-chip chip-yt">YT {conn.youtube?.connected ? 'ON' : '-'}</span>
            <span className="plat-chip chip-tt">TT {conn.tiktok?.connected ? 'ON' : '-'}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <a href="/api/posts/export/xlsx" className="btn btn-sm btn-white">
            <Download size={13} />
            <span>Export XLSX</span>
          </a>
          <button onClick={handleToggleBot} className="btn btn-sm btn-white">
            {statusData?.scheduler?.enabled ? 'Pause Bot' : 'Aktifkan Bot'}
          </button>
          <button onClick={handleTickNow} className="btn btn-sm btn-white">
            <Zap size={13} className="text-[#FFC125]" />
            <span>Cek Now</span>
          </button>
          <button className="btn btn-sm btn-primary" onClick={() => onSwitchTab('create')}>
            <Plus size={14} />
            <span>Tambah Konten</span>
          </button>
        </div>
      </div>

      {/* 2. Compact Symmetrical Hero Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
        <div className="xl:col-span-6 panel-card grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div className="flex items-center justify-between gap-2.5 sm:pr-3.5 sm:border-r sm:border-[var(--divider)]">
            <div className="flex flex-col">
              <div className="text-[11.5px] font-semibold text-slate">Kesiapan Sampul</div>
              <div className="text-[24px] font-bold leading-none text-ink tabular-nums mt-1.5">
                {analytics.coverPct}%
              </div>
              <div className="text-[11px] text-slate mt-1.5">
                {analytics.coverCount} dari {analytics.total} video
              </div>
            </div>
            <IconTrophyFlat className="w-[54px] h-[54px] shrink-0" />
          </div>

          <div className="flex items-center justify-between gap-2.5 pt-2.5 border-t border-[var(--divider)] sm:pt-0 sm:border-t-0">
            <div className="flex flex-col">
              <div className="text-[11.5px] font-semibold text-slate">Total Konten</div>
              <div className="text-[24px] font-bold leading-none text-ink tabular-nums mt-1.5">
                {analytics.total}
              </div>
              <div className="text-[11px] text-slate mt-1.5">
                IG {analytics.igCount} · YT {analytics.ytCount} · TT {analytics.ttCount}
              </div>
            </div>
            <IconBubbleRingFlat className="w-[54px] h-[54px] shrink-0" />
          </div>
        </div>

        <div className="xl:col-span-6 grid grid-cols-3 gap-2.5 sm:gap-3.5">
          <button
            type="button"
            onClick={() => setFilterStatus(filterStatus === 'published' ? 'all' : 'published')}
            className="color-block block-lime"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[11.5px] font-bold truncate">Published</span>
              <span className="block-badge-icon hidden sm:grid">
                <CheckCircle2 size={14} />
              </span>
            </div>
            <div className="mt-2">
              <div className="text-[24px] font-bold leading-none tabular-nums">
                {analytics.publishedTotal}
              </div>
              <div className="text-[10.5px] font-semibold mt-1 opacity-85 truncate">
                {analytics.publishedPct}% tayang
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus(filterStatus === 'scheduled' ? 'all' : 'scheduled')}
            className="color-block block-gold"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[11.5px] font-bold truncate">Terjadwal</span>
              <span className="block-badge-icon hidden sm:grid">
                <Clock size={14} />
              </span>
            </div>
            <div className="mt-2">
              <div className="text-[24px] font-bold leading-none tabular-nums">
                {analytics.scheduledTotal}
              </div>
              <div className="text-[10.5px] font-semibold mt-1 opacity-85 truncate">
                {analytics.scheduledPct}% antrian
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus(filterStatus === 'failed' ? 'all' : 'failed')}
            className="color-block block-coral"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[11.5px] font-bold truncate">Perlu Cek</span>
              <span className="block-badge-icon hidden sm:grid">
                <AlertTriangle size={14} />
              </span>
            </div>
            <div className="mt-2">
              <div className="text-[24px] font-bold leading-none tabular-nums">
                {analytics.issueTotal}
              </div>
              <div className="text-[10.5px] font-semibold mt-1 opacity-85 truncate">
                {analytics.issuePct}% error
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* 3. Compact Chart (Left) + Prime Time Recommendations (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
        <div className="xl:col-span-8 panel-card flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <div>
              <h2 className="section-title">Aktivitas Jadwal 14 Hari</h2>
              <div className="text-[12px] text-slate mt-0.5">
                {analytics.in14} video terjadwal dalam 2 minggu ke depan
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#7ED321] inline-block" /> Normal
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#FFC125] inline-block ml-1.5" /> Padat
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#FF7B54] inline-block ml-1.5" /> Puncak
              </span>
              <button
                type="button"
                className="btn btn-xs btn-soft-blue"
                onClick={() => onSwitchTab('calendar')}
              >
                Kalender
              </button>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="chart-bars">
              {analytics.buckets.map((b) => {
                const pct =
                  b.count > 0 ? Math.max(16, Math.round((b.count / analytics.maxCount) * 100)) : 0;
                const barColorClass =
                  b.count >= analytics.maxCount && b.count > 0
                    ? 'bar-peak'
                    : b.count >= Math.ceil(analytics.maxCount * 0.6) && b.count > 0
                      ? 'bar-mid'
                      : 'bar-low';
                return (
                  <div key={b.key} className="chart-col" title={`${b.label}: ${b.count} video`}>
                    <div className="chart-val">{b.count > 0 ? b.count : ''}</div>
                    <div className="chart-bar-wrap">
                      <div
                        className={`chart-bar ${barColorClass} ${b.count > 0 ? 'has-val' : ''}`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <div className="chart-label">{b.label}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Rekomendasi Jam Tayang (Prime Time WIB) */}
        <div className="xl:col-span-4 panel-card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="section-title inline-flex items-center gap-1.5">
                <Flame size={15} className="text-[#FF7B54]" />
                <span>Rekomendasi Jam Tayang</span>
              </h2>
              <div className="text-[11px] text-slate mt-0.5">Prime time audiens Indonesia (WIB)</div>
            </div>
            <span className="pill pill-amber">FYP</span>
          </div>

          <div className="flex flex-col gap-1.5">
            {PRIME_SLOTS.map((slot) => (
              <div
                key={slot.id}
                className="flex items-center justify-between gap-2 bg-canvas border border-[var(--divider)] rounded-[8px] px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[12px] font-bold text-ink tabular-nums">{slot.time} WIB</span>
                    <span className="text-[11px] text-slate truncate">{slot.label}</span>
                    <span className={`pill ${slot.badgeCls}`}>{slot.badge}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onScheduleAtTime?.(nextSlotIso(slot.hour, slot.minute))}
                  className="btn btn-xs btn-white shrink-0"
                  title={`Buat jadwal di jam ${slot.time} WIB`}
                >
                  Pakai
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Antrian Postingan (Reference-Style Pastel Tinted Flat Rows) */}
      <div className="panel-card p-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3.5 border-b-soft">
          <div className="flex items-center gap-2.5">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={allChecked} onChange={toggleAll} />
              <h2 className="section-title">Antrian Postingan</h2>
            </label>
            <span className="pill pill-green tabular-nums">{visiblePosts.length} item</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:justify-end">
            <div className="relative flex-1 sm:flex-none sm:w-[240px]">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, caption, file..."
                className="input input-sm w-full"
                style={{ paddingLeft: 32 }}
              />
            </div>

            {selectedArray.length > 0 && (
              <>
                <button onClick={() => handleBulkShift(-24)} className="btn btn-xs btn-soft-amber">
                  -1 Hari ({selectedArray.length})
                </button>
                <button onClick={() => handleBulkShift(24)} className="btn btn-xs btn-soft-blue">
                  +1 Hari ({selectedArray.length})
                </button>
                <button onClick={handleBulkDelete} className="btn btn-xs btn-danger">
                  <Trash2 size={12} />
                  <span>Hapus ({selectedArray.length})</span>
                </button>
              </>
            )}
            <button onClick={onReload} className="btn btn-xs btn-secondary">
              <RefreshCw size={12} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Sub-Bar (Aligned 2x2 Grid on Mobile, Single Row on Desktop) */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 px-4 py-2.5 border-b-soft bg-canvas">
          <div className="segmented-inline">
            {[
              ['all', 'Semua'],
              ['scheduled', 'Scheduled'],
              ['published', 'Published'],
              ['partial', 'Partial'],
              ['failed', 'Failed'],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={`qpill ${filterStatus === val ? 'active' : ''}`}
                onClick={() => setFilterStatus(val)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex items-center gap-2">
            <select
              value={filterPlatform}
              onChange={(e) => setFilterPlatform(e.target.value)}
              className="pill-select w-full lg:w-auto"
            >
              <option value="all">Semua Platform</option>
              <option value="instagram">Instagram Reels</option>
              <option value="youtube">YouTube Shorts</option>
              <option value="tiktok">TikTok</option>
            </select>
            <select
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="pill-select w-full lg:w-auto"
            >
              <option value="all">Semua Tanggal</option>
              <option value="today">Hari Ini</option>
              <option value="7d">7 Hari ke Depan</option>
              <option value="30d">30 Hari ke Depan</option>
              <option value="past">Lewat Jadwal</option>
            </select>
            <select
              value={filterCover}
              onChange={(e) => setFilterCover(e.target.value)}
              className="pill-select w-full lg:w-auto"
            >
              <option value="all">Semua Sampul</option>
              <option value="with">Ada Sampul</option>
              <option value="without">Tanpa Sampul</option>
            </select>
            <select
              value={filterSort}
              onChange={(e) => setFilterSort(e.target.value)}
              className="pill-select w-full lg:w-auto"
            >
              <option value="asc">Terdekat</option>
              <option value="desc">Terjauh</option>
              <option value="title">Judul A-Z</option>
              <option value="newest">Terbaru</option>
            </select>
            {hasFilter && (
              <button onClick={resetFilters} className="btn btn-xs btn-danger col-span-2 sm:col-span-4 lg:col-span-1">
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Pastel-Tinted Row List (Paginated) */}
        <div className="qcard-list">
          {paginatedPosts.length === 0 ? (
            <div className="text-center text-muted py-12 flex flex-col items-center gap-2 text-[13px]">
              <Play size={22} className="text-[#7ED321]" />
              <span>Tidak ada konten yang cocok dengan filter ini.</span>
            </div>
          ) : (
            paginatedPosts.map((p) => {
              const fullCap = [p.caption, p.hashtags].filter(Boolean).join(' ').trim();
              const isProcessing = p.status === 'processing';
              const postLabel =
                p.status === 'published'
                  ? 'Post Lagi'
                  : p.status === 'failed' || p.status === 'partial'
                    ? 'Retry'
                    : 'Post';
              const rowTint =
                p.status === 'published'
                  ? 'qcard-published'
                  : p.status === 'failed' || p.status === 'partial'
                    ? 'qcard-failed'
                    : 'qcard-scheduled';

              return (
                <div key={p.id} className={`qcard ${rowTint}`}>
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(p.id)}
                      onChange={() => toggleSelect(p.id)}
                    />
                    <button
                      type="button"
                      className="qcard-thumb"
                      title="Preview &amp; Edit Sampul"
                      onClick={() => onOpenPreview(p)}
                    >
                      {p.cover_path ? (
                        <img
                          src={`/media/${encodeMediaPath(p.cover_path)}?v=${encodeURIComponent(p.updated_at || '')}`}
                          alt="Sampul"
                          loading="lazy"
                        />
                      ) : (
                        <span>MP4</span>
                      )}
                    </button>

                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-[13px] text-ink">{p.title}</span>
                        <StatusPill status={p.status} />
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate">
                          <Clock size={11} />
                          <span>{formatLocalDateTime(p.scheduled_at)}</span>
                        </span>
                      </div>

                      {fullCap && (
                        <div className="text-[12px] font-normal text-slate leading-snug line-clamp-1 break-words">
                          {fullCap}
                        </div>
                      )}

                      <div className="flex items-center gap-2 flex-wrap mt-0.5">
                        {(p.platforms || []).includes('instagram') && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px]"
                            title={p.ig_error || ''}
                          >
                            <span className="plat-chip chip-ig">IG</span>
                            <StatusPill status={p.ig_status} />
                            {p.ig_permalink && (
                              <a
                                href={p.ig_permalink}
                                target="_blank"
                                rel="noreferrer"
                                className="text-ink font-semibold hover:underline"
                              >
                                Buka
                              </a>
                            )}
                          </span>
                        )}
                        {(p.platforms || []).includes('youtube') && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px]"
                            title={p.yt_error || ''}
                          >
                            <span className="plat-chip chip-yt">YT</span>
                            <StatusPill status={p.yt_status} />
                            {p.yt_url && (
                              <a
                                href={p.yt_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-ink font-semibold hover:underline"
                              >
                                Buka
                              </a>
                            )}
                          </span>
                        )}
                        {(p.platforms || []).includes('tiktok') && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px]"
                            title={p.tt_error || ''}
                          >
                            <span className="plat-chip chip-tt">TT</span>
                            <StatusPill status={p.tt_status} />
                            {p.tt_url && (
                              <a
                                href={p.tt_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-ink font-semibold hover:underline"
                              >
                                Buka
                              </a>
                            )}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate">
                          <Film size={12} />
                          <span>{p.media_path || p.media_url || '-'}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="qcard-actions flex items-center gap-1.5 flex-wrap shrink-0">
                    <button
                      className="btn btn-xs btn-white"
                      onClick={() => onOpenPreview(p)}
                      title="Preview & Sampul"
                    >
                      <Eye size={12} />
                      <span>Preview</span>
                    </button>
                    {!isProcessing && (
                      <button className="btn btn-xs btn-primary" onClick={() => onOpenPublish(p)}>
                        <Send size={12} />
                        <span>{postLabel}</span>
                      </button>
                    )}
                    <button
                      className="btn btn-xs btn-white"
                      onClick={() => onOpenEdit(p)}
                      title="Edit"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      className="btn btn-xs btn-white"
                      onClick={() => handleDuplicate(p.id)}
                      title="Duplikat (+1 hari)"
                    >
                      <Copy size={12} />
                    </button>
                    <button
                      className="btn btn-xs btn-white"
                      onClick={() => sharePostNative(p, onNotify)}
                      title="Bagikan"
                    >
                      <Share2 size={12} />
                    </button>
                    <button
                      className="btn btn-xs btn-white"
                      onClick={() => {
                        haptic(8);
                        onOpenLogs(p.id);
                      }}
                      title="Log"
                    >
                      <FileText size={12} />
                    </button>
                    <button
                      className="btn btn-xs btn-coral"
                      onClick={() => handleDelete(p.id)}
                      title="Hapus"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Footer (10 / 50 / 100 + Prev / Next) */}
        {visiblePosts.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 border-t border-[var(--divider)] bg-canvas">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[12px] font-medium text-slate tabular-nums">
                Menampilkan <strong>{startIdx + 1}–{Math.min(startIdx + pageSize, visiblePosts.length)}</strong> dari{' '}
                <strong>{visiblePosts.length}</strong> konten
              </span>
              <div className="inline-flex items-center gap-1.5">
                <span className="text-[12px] text-slate">Tampilkan:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="pill-select"
                >
                  <option value={10}>10</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn btn-xs btn-white"
                >
                  <ChevronLeft size={13} />
                  <span>Prev</span>
                </button>
                <span className="px-2.5 py-1 rounded-[6px] bg-white border border-[var(--divider)] text-[11px] font-bold text-ink tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn btn-xs btn-primary"
                >
                  <span>Next</span>
                  <ChevronRight size={13} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
