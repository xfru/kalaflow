import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Pencil, Send } from 'lucide-react';
import { formatLocalDateTime, statusMeta } from '../lib/api.js';

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export default function CalendarTab({ posts, onOpenPreview, onOpenEdit, onOpenPublish }) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDayKey, setSelectedDayKey] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`
  );

  const postsByDay = useMemo(() => {
    const map = new Map();
    for (const p of posts) {
      if (!p.scheduled_at) continue;
      const d = new Date(p.scheduled_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    }
    return map;
  }, [posts]);

  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startWeekday = first.getDay();
    const startDate = new Date(viewYear, viewMonth, 1 - startWeekday);
    const arr = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      arr.push({
        key,
        day: d.getDate(),
        inMonth: d.getMonth() === viewMonth,
        items: postsByDay.get(key) || [],
      });
    }
    return arr;
  }, [viewYear, viewMonth, postsByDay]);

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const selectedPosts = postsByDay.get(selectedDayKey) || [];

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
        <h1 className="page-title">Kalender Jadwal</h1>
        <div className="flex items-center gap-2">
          <button className="btn btn-sm btn-white" onClick={() => shiftMonth(-1)}>
            <ChevronLeft size={14} />
          </button>
          <span className="px-4 py-1.5 rounded-[8px] bg-white border border-[var(--divider)] font-semibold text-[13px] capitalize">
            {monthTitle}
          </span>
          <button className="btn btn-sm btn-white" onClick={() => shiftMonth(1)}>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 panel-card">
          <div className="cal-grid mb-2">
            {DAYS.map((d) => (
              <div key={d} className="text-center text-[11px] font-semibold text-slate py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="cal-grid">
            {cells.map((c) => (
              <div
                key={c.key}
                onClick={() => setSelectedDayKey(c.key)}
                className={`cal-cell ${!c.inMonth ? 'cal-other' : ''} ${
                  selectedDayKey === c.key ? 'cal-selected' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-ink">{c.day}</span>
                  {c.items.length > 0 && (
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-[6px] bg-[#7ED321] text-[#1F2328]">
                      {c.items.length}
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-1 mt-1 overflow-hidden">
                  {c.items.slice(0, 2).map((p) => (
                    <div
                      key={p.id}
                      className="text-[10px] font-medium text-ink truncate bg-white rounded-md px-1.5 py-0.5"
                    >
                      {p.title}
                    </div>
                  ))}
                  {c.items.length > 2 && (
                    <div className="text-[11px] text-slate font-semibold">+{c.items.length - 2} lagi</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 panel-card">
          <h3 className="font-semibold text-[14px] text-ink mb-3">
            Jadwal {selectedDayKey} ({selectedPosts.length})
          </h3>
          {selectedPosts.length === 0 ? (
            <div className="text-[12px] text-slate py-6 text-center">Tidak ada jadwal di tanggal ini.</div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {selectedPosts.map((p) => {
                const [lbl, cls] = statusMeta(p.status);
                return (
                  <div key={p.id} className="bg-canvas rounded-2xl p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[13px] text-ink truncate">{p.title}</span>
                      <span className={`pill ${cls}`}>{lbl}</span>
                    </div>
                    <div className="text-[11px] text-slate">{formatLocalDateTime(p.scheduled_at)}</div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(p.platforms || []).includes('instagram') && <span className="plat-chip chip-ig">IG</span>}
                      {(p.platforms || []).includes('youtube') && <span className="plat-chip chip-yt">YT</span>}
                      {(p.platforms || []).includes('tiktok') && <span className="plat-chip chip-tt">TT</span>}
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <button className="btn btn-xs btn-soft-blue" onClick={() => onOpenPreview(p)}>
                        <Eye size={12} />
                        <span>Preview</span>
                      </button>
                      <button className="btn btn-xs btn-primary" onClick={() => onOpenPublish(p)}>
                        <Send size={12} />
                        <span>Post</span>
                      </button>
                      <button className="btn btn-xs btn-secondary" onClick={() => onOpenEdit(p)}>
                        <Pencil size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
