import React, { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { api } from '../lib/api.js';

export default function SettingsTab({ onReloadStatus, onNotify, onSwitchTab }) {
  const [form, setForm] = useState({
    dry_run: false,
    poll_interval_sec: 30,
    public_base_url: '',
    ig_auth_mode: 'instagram_login',
    ig_graph_version: 'v21.0',
    ig_access_token: '',
    ig_user_id: '',
    ig_app_secret: '',
    ig_app_id: '',
    ig_username: '',
    yt_client_id: '',
    yt_client_secret: '',
    yt_redirect_uri: '',
    yt_connected: false,
    yt_channel_title: '',
    tt_client_key: '',
    tt_client_secret: '',
    tt_post_mode: 'inbox',
    tt_privacy: 'SELF_ONLY',
    tt_redirect_uri: '',
    tt_connected: false,
    tt_username: '',
  });

  const load = async () => {
    try {
      const { settings } = await api('/api/settings');
      setForm((prev) => ({ ...prev, ...settings }));
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    const payload = {
      dry_run: Boolean(form.dry_run),
      poll_interval_sec: Number(form.poll_interval_sec || 30),
      public_base_url: String(form.public_base_url || '').trim().replace(/\/+$/, ''),
      ig_auth_mode: form.ig_auth_mode,
      ig_graph_version: form.ig_graph_version || 'v21.0',
      ig_access_token: String(form.ig_access_token || '').trim(),
      ig_user_id: String(form.ig_user_id || '').trim(),
      ig_app_secret: String(form.ig_app_secret || '').trim(),
      ig_app_id: String(form.ig_app_id || '').trim(),
      yt_client_id: String(form.yt_client_id || '').trim(),
      yt_client_secret: String(form.yt_client_secret || '').trim(),
      yt_redirect_uri: String(form.yt_redirect_uri || '').trim(),
      tt_client_key: String(form.tt_client_key || '').trim(),
      tt_client_secret: String(form.tt_client_secret || '').trim(),
      tt_post_mode: form.tt_post_mode || 'inbox',
      tt_privacy: form.tt_privacy || 'SELF_ONLY',
      tt_redirect_uri: String(form.tt_redirect_uri || '').trim(),
    };
    await api('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    await onReloadStatus();
    await load();
  };

  const copyText = async (txt) => {
    try {
      await navigator.clipboard.writeText(txt);
      onNotify('Disalin ke clipboard.');
    } catch {
      onNotify('Gagal menyalin.', true);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await save();
      onNotify('Pengaturan disimpan.');
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const testIg = async () => {
    try {
      await save();
      const res = await api('/api/auth/instagram/test', { method: 'POST' });
      onNotify(`IG Terhubung: @${res.account.username}`);
      load();
      onReloadStatus();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const exchangeIg = async () => {
    try {
      await save();
      const res = await api('/api/auth/instagram/exchange-token', { method: 'POST' });
      onNotify(`Token ditukar (~${res.expiresInDays} hari).`);
      load();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const connectYt = async () => {
    try {
      await save();
      const res = await api('/api/auth/youtube/url');
      window.location.href = res.url;
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const testYt = async () => {
    try {
      const res = await api('/api/auth/youtube/test', { method: 'POST' });
      onNotify(`YouTube Terhubung: ${res.channel.title}`);
      load();
      onReloadStatus();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const disconnectYt = async () => {
    try {
      await api('/api/auth/youtube/disconnect', { method: 'POST' });
      onNotify('Koneksi YouTube diputuskan.');
      load();
      onReloadStatus();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const connectTt = async () => {
    try {
      await save();
      const res = await api('/api/auth/tiktok/url');
      window.location.href = res.url;
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const testTt = async () => {
    try {
      const res = await api('/api/auth/tiktok/test', { method: 'POST' });
      onNotify(`TikTok Terhubung: ${res.account.username}`);
      load();
      onReloadStatus();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  const disconnectTt = async () => {
    try {
      await api('/api/auth/tiktok/disconnect', { method: 'POST' });
      onNotify('Koneksi TikTok diputuskan.');
      load();
      onReloadStatus();
    } catch (err) {
      onNotify(err.message, true);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="page-title">Pengaturan</h1>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-sm btn-white" onClick={() => onSwitchTab('guide')}>
            Panduan
          </button>
          <button type="submit" className="btn btn-sm btn-primary px-5">
            Simpan Semua
          </button>
        </div>
      </header>

      <div className="panel-card flex items-end gap-4 flex-wrap">
        <label className="inline-flex items-center gap-2 bg-canvas px-3.5 py-2.5 rounded-xl text-[12px] font-medium cursor-pointer">
          <input type="checkbox" checked={Boolean(form.dry_run)} onChange={(e) => setField('dry_run', e.target.checked)} />
          <span>Dry-Run Mode</span>
        </label>
        <div className="field w-32">
          <label>Interval (detik)</label>
          <input type="number" className="input" min={10} max={3600} value={form.poll_interval_sec} onChange={(e) => setField('poll_interval_sec', e.target.value)} />
        </div>
        <div className="field flex-1 min-w-[220px]">
          <label>Public Base URL (Tunnel)</label>
          <input type="url" className="input" value={form.public_base_url} onChange={(e) => setField('public_base_url', e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="panel-card flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="plat-chip chip-ig">IG</span>
              <h3 className="font-semibold text-[14px]">Instagram</h3>
            </div>
            <span className={`pill ${form.ig_access_token ? 'pill-ig' : 'pill-gray'}`}>
              {form.ig_access_token ? (form.ig_username ? `@${form.ig_username}` : 'Siap') : 'Belum'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="field">
              <label>Metode</label>
              <select className="input" value={form.ig_auth_mode} onChange={(e) => setField('ig_auth_mode', e.target.value)}>
                <option value="instagram_login">IG Login</option>
                <option value="facebook_login">FB / Unified</option>
              </select>
            </div>
            <div className="field">
              <label>API Version</label>
              <input className="input" value={form.ig_graph_version} onChange={(e) => setField('ig_graph_version', e.target.value)} />
            </div>
            <div className="field col-span-2">
              <label>Access Token</label>
              <input type="password" className="input" value={form.ig_access_token} onChange={(e) => setField('ig_access_token', e.target.value)} />
            </div>
            <div className="field">
              <label>IG User ID</label>
              <input className="input" value={form.ig_user_id} onChange={(e) => setField('ig_user_id', e.target.value)} />
            </div>
            <div className="field">
              <label>App Secret</label>
              <input type="password" className="input" value={form.ig_app_secret} onChange={(e) => setField('ig_app_secret', e.target.value)} />
            </div>
            <div className="field col-span-2">
              <label>Meta App ID (opsional)</label>
              <input className="input" value={form.ig_app_id} onChange={(e) => setField('ig_app_id', e.target.value)} />
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1 flex-wrap">
            <button type="button" onClick={testIg} className="btn btn-sm btn-coral flex-1">Test IG</button>
            <button type="button" onClick={exchangeIg} className="btn btn-sm btn-secondary">Token 60 Hari</button>
          </div>
        </div>

        <div className="panel-card flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="plat-chip chip-yt">YT</span>
              <h3 className="font-semibold text-[14px]">YouTube</h3>
            </div>
            <span className={`pill ${form.yt_connected ? 'pill-green' : 'pill-amber'}`}>
              {form.yt_connected ? form.yt_channel_title || 'Terhubung' : 'Belum'}
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            <div className="field">
              <label>Client ID</label>
              <input className="input" value={form.yt_client_id} onChange={(e) => setField('yt_client_id', e.target.value)} />
            </div>
            <div className="field">
              <label>Client Secret</label>
              <input type="password" className="input" value={form.yt_client_secret} onChange={(e) => setField('yt_client_secret', e.target.value)} />
            </div>
            <div className="field">
              <label>Redirect URI</label>
              <div className="flex gap-1.5">
                <input className="input flex-1" value={form.yt_redirect_uri} onChange={(e) => setField('yt_redirect_uri', e.target.value)} />
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => copyText(form.yt_redirect_uri)}>
                  <Copy size={12} />
                </button>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1 flex-wrap">
            <button type="button" onClick={connectYt} className="btn btn-sm btn-sky flex-1">Connect YT</button>
            <button type="button" onClick={testYt} className="btn btn-sm btn-secondary">Test</button>
            <button type="button" onClick={disconnectYt} className="btn btn-sm btn-ghost">Putus</button>
          </div>
        </div>

        <div className="panel-card flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="plat-chip chip-tt">TT</span>
              <h3 className="font-semibold text-[14px]">TikTok API</h3>
            </div>
            <span className={`pill ${form.tt_connected ? 'pill-tt' : 'pill-gray'}`}>
              {form.tt_connected ? form.tt_username || 'Terhubung' : 'Belum'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="field">
              <label>Client Key</label>
              <input className="input" value={form.tt_client_key} onChange={(e) => setField('tt_client_key', e.target.value)} />
            </div>
            <div className="field">
              <label>Client Secret</label>
              <input type="password" className="input" value={form.tt_client_secret} onChange={(e) => setField('tt_client_secret', e.target.value)} />
            </div>
            <div className="field">
              <label>Mode Upload</label>
              <select className="input" value={form.tt_post_mode} onChange={(e) => setField('tt_post_mode', e.target.value)}>
                <option value="inbox">Inbox Draft</option>
                <option value="direct">Direct Post</option>
              </select>
            </div>
            <div className="field">
              <label>Privacy (Direct)</label>
              <select className="input" value={form.tt_privacy} onChange={(e) => setField('tt_privacy', e.target.value)}>
                <option value="SELF_ONLY">Private</option>
                <option value="PUBLIC_TO_EVERYONE">Public</option>
                <option value="MUTUAL_FOLLOW_FRIENDS">Friends</option>
              </select>
            </div>
            <div className="field col-span-2">
              <label>Redirect URI (HTTPS)</label>
              <div className="flex gap-1.5">
                <input className="input flex-1" value={form.tt_redirect_uri} onChange={(e) => setField('tt_redirect_uri', e.target.value)} />
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => copyText(form.tt_redirect_uri)}>
                  <Copy size={12} />
                </button>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1 flex-wrap">
            <button type="button" onClick={connectTt} className="btn btn-sm btn-primary flex-1">Connect TT</button>
            <button type="button" onClick={testTt} className="btn btn-sm btn-secondary">Test</button>
            <button type="button" onClick={disconnectTt} className="btn btn-sm btn-ghost">Putus</button>
          </div>
        </div>
      </div>
    </form>
  );
}
