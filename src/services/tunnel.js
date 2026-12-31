import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { setSetting } from '../db.js';

let tunnelProc = null;
let currentTunnelUrl = '';

function findCloudflaredBin() {
  const candidates = [
    path.join(PATHS.root, 'bin', 'cloudflared.exe'),
    'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
    'C:\\Program Files\\cloudflared\\cloudflared.exe',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return 'cloudflared';
}

export function startCloudflareTunnel(port) {
  stopCloudflareTunnel();
  const bin = findCloudflaredBin();

  try {
    tunnelProc = spawn(bin, ['tunnel', '--url', `http://localhost:${port}`], {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
  } catch (err) {
    console.warn('[Tunnel] cloudflared tidak ditemukan, skip auto-tunnel:', err.message);
    return;
  }

  const handleOutput = (chunk) => {
    const text = chunk.toString();
    const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (match && match[0] !== currentTunnelUrl) {
      currentTunnelUrl = match[0];
      setSetting('public_base_url', currentTunnelUrl);
      console.log(`🌐 Cloudflare Tunnel aktif & otomatis tersimpan: ${currentTunnelUrl}`);
    }
  };

  tunnelProc.stdout.on('data', handleOutput);
  tunnelProc.stderr.on('data', handleOutput);

  tunnelProc.on('error', (err) => {
    console.warn('[Tunnel] Gagal menjalankan cloudflared:', err.message);
    tunnelProc = null;
  });

  tunnelProc.on('exit', () => {
    tunnelProc = null;
  });
}

export function stopCloudflareTunnel() {
  if (tunnelProc) {
    try {
      tunnelProc.kill();
    } catch {
      // ignore
    }
    tunnelProc = null;
  }
  currentTunnelUrl = '';
}

export function getTunnelUrl() {
  return currentTunnelUrl;
}
