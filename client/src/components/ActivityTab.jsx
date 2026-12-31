import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, formatLocalDateTime } from '../lib/api.js';

export default function ActivityTab({ onNotify }) {
  const [logs, setLogs] = useState([]);

  const load = async () => {
    try {
      const res = await api('/api/logs/recent?limit=80');
      setLogs(res.logs || []);
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="page-title">Log Aktivitas Bot</h1>
          <div className="text-[12px] text-slate mt-0.5">80 aktivitas eksekusi terbaru lintas semua post</div>
        </div>
        <button onClick={load} className="btn btn-sm btn-white">
          <RefreshCw size={13} />
          <span>Refresh</span>
        </button>
      </header>

      <div className="panel-card flex flex-col gap-2">
        {logs.length === 0 ? (
          <div className="text-center text-muted py-10 text-[13px]">Belum ada log aktivitas.</div>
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
              <div className="flex items-center justify-between gap-2 text-[11px] opacity-80 mb-0.5 flex-wrap">
                <span className="font-semibold">
                  [{String(l.platform || 'system').toUpperCase()}] #{l.post_id} {l.post_title || ''}
                </span>
                <span>{formatLocalDateTime(l.created_at)}</span>
              </div>
              <div>{l.message}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
