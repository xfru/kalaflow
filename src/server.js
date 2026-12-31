import express from 'express';
import { ENV_DEFAULTS, PATHS } from './config.js';
import apiRouter from './routes/api.js';
import { startScheduler, stopScheduler } from './services/scheduler.js';
import { startCloudflareTunnel, stopCloudflareTunnel } from './services/tunnel.js';

const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve local video media (used by preview & by Meta Graph API via Public Base URL tunnel)
app.use('/media', express.static(PATHS.media));

// API routes
app.use('/api', apiRouter);

// Legal pages (useful for TikTok / Meta / Google OAuth app verification)
app.get('/terms', (_req, res) => {
  res.type('html').send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Terms of Service - AutoPost</title></head><body style="font-family:sans-serif;max-width:720px;margin:40px auto;padding:0 16px;line-height:1.6"><h1>Terms of Service</h1><p>AutoPost is a personal content scheduling tool operated by the account owner to manage and publish their own videos to Instagram, YouTube, and TikTok.</p><p>By using this application, you agree to comply with the terms and community guidelines of each connected platform.</p></body></html>`);
});

app.get('/privacy', (_req, res) => {
  res.type('html').send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Privacy Policy - AutoPost</title></head><body style="font-family:sans-serif;max-width:720px;margin:40px auto;padding:0 16px;line-height:1.6"><h1>Privacy Policy</h1><p>AutoPost runs locally on the user's computer. OAuth tokens, scheduled captions, and media files are stored only in the local database and are never shared with third parties except directly with the official APIs of Instagram, YouTube, and TikTok when publishing content.</p></body></html>`);
});

// Serve web dashboard
app.use(express.static(PATHS.public));

// Fallback to index.html
app.get('*', (_req, res) => {
  res.sendFile('index.html', { root: PATHS.public });
});

const port = ENV_DEFAULTS.port;
const server = app.listen(port, () => {
  console.log(`\n🚀 Auto-Post Scheduler Bot berjalan di: http://localhost:${port}`);
  console.log(`📁 Folder media lokal: ${PATHS.media}`);
  startScheduler();
  if (process.env.DISABLE_TUNNEL !== 'true') {
    startCloudflareTunnel(port);
  }
});

process.on('SIGINT', () => {
  console.log('\nMenghentikan scheduler & tunnel...');
  stopScheduler();
  stopCloudflareTunnel();
  server.close(() => process.exit(0));
});
