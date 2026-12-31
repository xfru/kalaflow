import React, { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { api } from '../lib/api.js';

export default function GuideTab({ onNotify }) {
  const [sub, setSub] = useState(localStorage.getItem('kalaflow_guide_sub') || 'ig');
  const [uris, setUris] = useState({
    yt: 'http://localhost:3000/api/auth/youtube/callback',
    tt: 'http://localhost:3000/api/auth/tiktok/callback',
  });

  useEffect(() => {
    localStorage.setItem('kalaflow_guide_sub', sub);
  }, [sub]);

  useEffect(() => {
    api('/api/settings')
      .then(({ settings }) => {
        setUris({
          yt: settings.yt_redirect_uri || 'http://localhost:3000/api/auth/youtube/callback',
          tt: settings.tt_redirect_uri || 'http://localhost:3000/api/auth/tiktok/callback',
        });
      })
      .catch(() => {});
  }, []);

  const copy = async (txt) => {
    try {
      await navigator.clipboard.writeText(txt);
      onNotify('Disalin ke clipboard.');
    } catch {
      onNotify('Gagal menyalin.', true);
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between gap-3 mb-5 flex-wrap">
        <h1 className="page-title">Panduan &amp; Troubleshooting</h1>
        <div className="segmented-inline">
          {[
            ['ig', 'Instagram'],
            ['yt', 'YouTube'],
            ['tt', 'TikTok'],
            ['ops', 'Operasional'],
          ].map(([k, lbl]) => (
            <button key={k} type="button" className={`qpill ${sub === k ? 'active' : ''}`} onClick={() => setSub(k)}>
              {lbl}
            </button>
          ))}
        </div>
      </header>

      {sub === 'ig' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="panel-card">
            <h3 className="font-semibold text-[15px] mb-3">Langkah Connect Instagram</h3>
            <ol className="list-decimal pl-5 flex flex-col gap-2 text-[12px] text-slate">
              <li>Ubah akun IG ke <strong>Akun Profesional (Creator/Business)</strong> di aplikasi HP.</li>
              <li>Buka <a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer" className="text-link">developers.facebook.com/apps</a> lalu pilih app Meta.</li>
              <li>Masuk <strong>Instagram &gt; API setup with Instagram / Unified login</strong>, tambahkan akun IG, lalu klik <strong>Generate token</strong>.</li>
              <li>Paste token ke <strong>Pengaturan &gt; Instagram</strong>, lalu klik <strong>Test IG</strong> dan <strong>Token 60 Hari</strong>.</li>
            </ol>
          </div>
          <div className="panel-card flex flex-col gap-2.5">
            <h3 className="font-semibold text-[15px]">Troubleshooting Instagram</h3>
            <div className="bg-canvas rounded-2xl p-3 text-[12px]">
              <div className="font-semibold text-ink">Error (#100) nonexisting field (username)</div>
              <div className="text-slate mt-0.5">Token <code>IGAA...</code> pakai mode IG Login (kosongkan ID lalu Test). Token <code>EAA...</code> wajib pakai IG User ID berawalan <code>1784...</code>.</div>
            </div>
            <div className="bg-canvas rounded-2xl p-3 text-[12px]">
              <div className="font-semibold text-ink">Meta gagal download video</div>
              <div className="text-slate mt-0.5">Pastikan Tunnel aktif dan file video ada di <code>media/</code>. Restart bot via <code>start-bot.bat</code>.</div>
            </div>
          </div>
        </div>
      )}

      {sub === 'yt' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="panel-card">
            <h3 className="font-semibold text-[15px] mb-3">Langkah Connect YouTube</h3>
            <ol className="list-decimal pl-5 flex flex-col gap-2 text-[12px] text-slate">
              <li>Buka <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer" className="text-link">console.cloud.google.com</a> dan enable <strong>YouTube Data API v3</strong>.</li>
              <li>Di <strong>Audience / OAuth consent screen</strong> pilih External lalu tambahkan <strong>email channel YouTube</strong> di <strong>Test users</strong>.</li>
              <li>Buat <strong>OAuth client ID (Web application)</strong> dengan Redirect URI:
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <code>{uris.yt}</code>
                  <button type="button" className="btn btn-xs btn-secondary" onClick={() => copy(uris.yt)}><Copy size={11} /> Copy</button>
                </div>
              </li>
              <li>Paste Client ID &amp; Secret ke Pengaturan lalu klik <strong>Connect YT</strong>.</li>
            </ol>
          </div>
          <div className="panel-card flex flex-col gap-2.5">
            <h3 className="font-semibold text-[15px]">Troubleshooting YouTube</h3>
            <div className="bg-canvas rounded-2xl p-3 text-[12px]">
              <div className="font-semibold text-ink">Error 403: access_denied</div>
              <div className="text-slate mt-0.5">Email akun YouTube belum dimasukkan ke daftar <strong>Test users</strong> di Google Cloud Console.</div>
            </div>
            <div className="bg-canvas rounded-2xl p-3 text-[12px]">
              <div className="font-semibold text-ink">Sampul kustom tidak muncul di feed Shorts</div>
              <div className="text-slate mt-0.5">Batasan resmi YouTube: custom thumbnail tampil di Studio/desktop, sedangkan feed Shorts HP selalu mengambil frame video.</div>
            </div>
          </div>
        </div>
      )}

      {sub === 'tt' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="panel-card">
            <h3 className="font-semibold text-[15px] mb-3">Langkah Connect TikTok API</h3>
            <ol className="list-decimal pl-5 flex flex-col gap-2 text-[12px] text-slate">
              <li>Buka <a href="https://developers.tiktok.com/" target="_blank" rel="noreferrer" className="text-link">developers.tiktok.com</a>, buat App Web, tambah <strong>Login Kit</strong> + <strong>Content Posting API</strong>.</li>
              <li>Aktifkan scope <code>user.info.basic</code> &amp; <code>video.upload</code>.</li>
              <li>Masukkan Redirect URI HTTPS berikut di Login Kit:
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <code>{uris.tt}</code>
                  <button type="button" className="btn btn-xs btn-secondary" onClick={() => copy(uris.tt)}><Copy size={11} /> Copy</button>
                </div>
              </li>
              <li>Masuk tab <strong>Sandbox</strong>, tambahkan akun TikTok di Target Users, copy Client Key &amp; Secret ke Pengaturan, pilih mode <strong>Inbox Draft</strong>, lalu klik <strong>Connect TT</strong>.</li>
            </ol>
          </div>
          <div className="panel-card flex flex-col gap-2.5">
            <h3 className="font-semibold text-[15px]">Troubleshooting TikTok</h3>
            <div className="bg-canvas rounded-2xl p-3 text-[12px]">
              <div className="font-semibold text-ink">Direct Post gagal (integration guidelines)</div>
              <div className="text-slate mt-0.5">Akun Public di Sandbox wajib memakai mode <strong>Inbox Draft</strong> — video langsung masuk Inbox TikTok HP, tinggal 1 tap Publish.</div>
            </div>
          </div>
        </div>
      )}

      {sub === 'ops' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="panel-card">
            <h3 className="font-semibold text-[15px] mb-3">Checklist Harian</h3>
            <ol className="list-decimal pl-5 flex flex-col gap-2 text-[12px] text-slate">
              <li>Jalankan <code>start-bot.bat</code> saat PC menyala (minimize saja).</li>
              <li>Pastikan status di kiri bawah <strong>Aktif</strong> &amp; <strong>LIVE</strong>.</li>
              <li>Gunakan fitur <strong>Kalender</strong> &amp; <strong>Preview</strong> untuk cek tampilan sebelum tayang.</li>
            </ol>
          </div>
          <div className="panel-card flex flex-col gap-2.5">
            <h3 className="font-semibold text-[15px]">Troubleshooting Umum</h3>
            <div className="bg-canvas rounded-2xl p-3 text-[12px]">
              <div className="font-semibold text-ink">PC sempat mati pas jam tayang</div>
              <div className="text-slate mt-0.5">Begitu <code>start-bot.bat</code> dinyalakan lagi, bot otomatis langsung memproses jadwal yang terlewat.</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
