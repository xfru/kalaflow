import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Menu, Moon, Plus, RefreshCw, Sun, WifiOff, X } from 'lucide-react';
import { api } from './lib/api.js';
import { haptic, updateThemeColorMeta } from './lib/mobile.js';
import { BrandFourGems, IconNavGem } from './components/KalaIcons.jsx';
import { KalaFlowWordmark, KaloInteractiveCard } from './components/KaloMascot.jsx';
import DashboardTab from './components/DashboardTab.jsx';
import CalendarTab from './components/CalendarTab.jsx';
import CreateTab from './components/CreateTab.jsx';
import MediaPresetsTab from './components/MediaPresetsTab.jsx';
import ActivityTab from './components/ActivityTab.jsx';
import SettingsTab from './components/SettingsTab.jsx';
import GuideTab from './components/GuideTab.jsx';
import {
  EditPostModal,
  LogsModal,
  PreviewModal,
  PublishPlatformModal,
} from './components/Modals.jsx';

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const [tab, setTab] = useState(
    params.get('tab') || localStorage.getItem('kalaflow_tab') || 'queue'
  );
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [pullDist, setPullDist] = useState(0);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const touchStartYRef = useRef(null);
  const [posts, setPosts] = useState([]);
  const [statusData, setStatusData] = useState(null);
  const [presets, setPresets] = useState([]);
  const [toast, setToast] = useState(null);

  const [previewPost, setPreviewPost] = useState(null);
  const [editPost, setEditPost] = useState(null);
  const [publishPost, setPublishPost] = useState(null);
  const [logsPostId, setLogsPostId] = useState(null);
  const [prefillMedia, setPrefillMedia] = useState('');
  const [prefillTime, setPrefillTime] = useState('');

  const notify = useCallback((msg, isError = false) => {
    setToast({ msg, isError });
    clearTimeout(window.__kfToast);
    window.__kfToast = setTimeout(() => setToast(null), 3500);
  }, []);

  const reloadAll = useCallback(async () => {
    try {
      const [st, p, pr] = await Promise.all([
        api('/api/status'),
        api('/api/posts'),
        api('/api/presets'),
      ]);
      setStatusData(st);
      setPosts(p.posts || []);
      setPresets(pr.presets || []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('yt_connected') === '1') {
      notify('Channel YouTube berhasil terhubung.');
      history.replaceState({}, '', '/');
    }
    if (p.get('yt_error')) {
      notify(`Gagal connect YouTube: ${p.get('yt_error')}`, true);
      history.replaceState({}, '', '/');
    }
    if (p.get('tt_connected') === '1') {
      notify('Akun TikTok berhasil terhubung.');
      history.replaceState({}, '', '/');
    }
    if (p.get('tt_error')) {
      notify(`Gagal connect TikTok: ${p.get('tt_error')}`, true);
      history.replaceState({}, '', '/');
    }

    reloadAll();
    const timer = setInterval(reloadAll, 10000);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      notify('KalaFlow terpasang di perangkat kamu!');
    };
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [reloadAll, notify]);

  useEffect(() => {
    localStorage.setItem('kalaflow_tab', tab);
  }, [tab]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setPreviewPost(null);
        setEditPost(null);
        setPublishPost(null);
        setLogsPostId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = () => {
    haptic(10);
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('kalaflow_theme', next ? 'dark' : 'light');
    updateThemeColorMeta(next);
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    haptic(15);
    installPrompt.prompt();
    const choice = await installPrompt.userChoice.catch(() => null);
    if (choice?.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const selectTab = (nextTab) => {
    haptic(8);
    setTab(nextTab);
    setMobileMenuOpen(false);
  };

  // Native Pull-to-Refresh on Mobile
  const handleTouchStart = (e) => {
    if (window.scrollY <= 0 && !mobileMenuOpen) {
      touchStartYRef.current = e.touches[0].clientY;
    } else {
      touchStartYRef.current = null;
    }
  };

  const handleTouchMove = (e) => {
    if (touchStartYRef.current === null || isPullRefreshing) return;
    const dy = e.touches[0].clientY - touchStartYRef.current;
    if (dy > 8 && window.scrollY <= 0) {
      setPullDist(Math.min(72, Math.round(dy * 0.45)));
    }
  };

  const handleTouchEnd = async () => {
    if (touchStartYRef.current === null) return;
    touchStartYRef.current = null;
    if (pullDist >= 48 && !isPullRefreshing) {
      haptic(18);
      setIsPullRefreshing(true);
      await reloadAll();
      setTimeout(() => {
        setIsPullRefreshing(false);
        setPullDist(0);
      }, 450);
    } else {
      setPullDist(0);
    }
  };

  const handleScheduleFromMedia = (filename) => {
    setPrefillMedia(filename);
    selectTab('create');
  };

  const handleScheduleAtTime = (isoTime) => {
    setPrefillTime(isoTime);
    selectTab('create');
  };

  const navItems = [
    { id: 'queue', label: 'Dashboard', shortLabel: 'Home', shape: 'home', color: '#7ED321', count: posts.length },
    { id: 'calendar', label: 'Kalender', shortLabel: 'Kalender', shape: 'cal', color: '#FFC125' },
    { id: 'create', label: 'Tambah Konten', shortLabel: 'Tambah', shape: 'plus', color: '#FF7B54' },
    { id: 'media', label: 'Media & Template', shortLabel: 'Media', shape: 'media', color: '#25B4E8' },
    { id: 'activity', label: 'Aktivitas Log', shortLabel: 'Log', shape: 'pulse', color: '#7C5CFA' },
  ];

  const scheduledCount =
    (statusData?.stats?.counts?.scheduled || 0) +
    (statusData?.stats?.counts?.processing || 0);
  const failedCount =
    (statusData?.stats?.counts?.failed || 0) +
    (statusData?.stats?.counts?.partial || 0);

  const renderSidebarBody = (isDrawer = false) => (
    <>
      <div className="flex flex-col gap-3.5">
        {/* Pure Wordmark Brand Header */}
        <div className="sidebar-brand-card flex items-center justify-between gap-2 px-3 py-2.5">
          <KalaFlowWordmark />
          {isDrawer ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="theme-toggle-btn inline-flex items-center justify-center shrink-0"
              aria-label="Tutup Menu"
            >
              <X size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleTheme}
              className="theme-toggle-btn inline-flex items-center justify-center shrink-0"
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
            >
              {isDark ? <Sun size={13} /> : <Moon size={13} />}
            </button>
          )}
        </div>

        {/* Primary Nav */}
        <nav className="flex flex-col gap-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`nav-item ${tab === item.id ? 'active' : ''}`}
            >
              <span className="inline-flex items-center gap-2.5">
                <IconNavGem color={item.color} shape={item.shape} />
                <span>{item.label}</span>
              </span>
              {item.count !== undefined && <span className="nav-count">{item.count}</span>}
            </button>
          ))}
        </nav>

        {/* Secondary Utility Nav */}
        <div className="flex flex-col gap-1 pt-3 border-t border-[var(--divider)]">
          <button
            type="button"
            onClick={() => selectTab('guide')}
            className={`nav-item ${tab === 'guide' ? 'active' : ''}`}
          >
            <span className="inline-flex items-center gap-2.5">
              <IconNavGem color="#25B4E8" shape="book" />
              <span>Panduan</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => selectTab('settings')}
            className={`nav-item ${tab === 'settings' ? 'active' : ''}`}
          >
            <span className="inline-flex items-center gap-2.5">
              <IconNavGem color="#FF7B54" shape="gear" />
              <span>Pengaturan</span>
            </span>
          </button>
        </div>
      </div>

      {/* Interactive Mascot Widget ("Kalo") + Live Status */}
      <div className="flex flex-col gap-2.5 pt-4">
        {installPrompt && (
          <button
            type="button"
            onClick={handleInstallPwa}
            className="btn btn-sm btn-primary w-full"
          >
            <Download size={14} />
            <span>Install Aplikasi (PWA)</span>
          </button>
        )}
        <KaloInteractiveCard
          botEnabled={Boolean(statusData?.scheduler?.enabled)}
          isDryRun={Boolean(statusData?.scheduler?.dryRun)}
          scheduledCount={scheduledCount}
          failedCount={failedCount}
          onQuickAction={(targetTab) => selectTab(targetTab)}
        />

        <div className="flex items-center justify-between px-1 text-[11px] text-slate">
          <BrandFourGems />
          <a
            href="https://inkscod.com"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-ink hover:underline"
          >
            inkscod.com
          </a>
        </div>
      </div>
    </>
  );

  return (
    <div
      className="flex min-h-screen w-full flex-col lg:flex-row"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Mobile Sticky Top Navbar (< lg) */}
      <header className="mobile-topbar lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              haptic(8);
              setMobileMenuOpen(true);
            }}
            className="mobile-icon-btn"
            aria-label="Buka Menu"
          >
            <Menu size={18} />
          </button>
          <div className="inline-flex items-baseline tracking-[-0.04em] font-bold text-[18px] select-none">
            <span className="text-ink">Kala</span>
            <span className="text-[#69BD14]">Flow</span>
            <span className="inline-block w-1.5 h-1.5 rounded-[2px] bg-[#FF7B54] ml-0.5" />
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallPwa}
              className="btn btn-xs btn-sky"
              title="Install KalaFlow PWA"
            >
              <Download size={12} />
              <span>Install</span>
            </button>
          )}
          <span
            className={`pill ${
              statusData?.scheduler?.dryRun ? 'pill-amber' : 'pill-green'
            }`}
          >
            {statusData?.scheduler?.dryRun ? 'DRY' : 'LIVE'}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            className="mobile-icon-btn"
            title={isDark ? 'Mode Terang' : 'Mode Gelap'}
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button
            type="button"
            onClick={() => selectTab('create')}
            className="btn btn-xs btn-primary"
            aria-label="Tambah Konten"
          >
            <Plus size={14} />
          </button>
        </div>
      </header>

      {/* Pull-to-Refresh Indicator (Mobile) */}
      {(pullDist > 0 || isPullRefreshing) && (
        <div
          className="lg:hidden flex items-center justify-center gap-2 text-[11.5px] font-semibold text-slate bg-canvas overflow-hidden transition-all"
          style={{ height: isPullRefreshing ? 38 : Math.max(24, pullDist) }}
        >
          <RefreshCw size={13} className={isPullRefreshing ? 'animate-spin text-[#69BD14]' : ''} />
          <span>
            {isPullRefreshing
              ? 'Memperbarui data...'
              : pullDist >= 48
                ? 'Lepas untuk refresh'
                : 'Tarik ke bawah untuk refresh'}
          </span>
        </div>
      )}

      {/* Offline Status Banner */}
      {!isOnline && (
        <div className="bg-[#FF7B54] text-white text-[12px] font-semibold px-4 py-2 flex items-center justify-center gap-2">
          <WifiOff size={14} />
          <span>Mode Offline — beberapa aksi menunggu koneksi kembali.</span>
        </div>
      )}

      {/* Mobile Slide-Over Drawer (< lg) */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/45 flex"
          onClick={(e) => e.target === e.currentTarget && setMobileMenuOpen(false)}
        >
          <aside className="sidebar-shell w-[276px] max-w-[85vw] h-full flex flex-col justify-between p-4 overflow-y-auto">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Desktop Left Sidebar (>= lg) */}
      <aside className="sidebar-shell hidden lg:flex lg:w-[228px] lg:sticky lg:top-0 lg:h-screen flex-col justify-between p-3.5 shrink-0 z-20 overflow-y-auto">
        {renderSidebarBody(false)}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-3.5 py-3.5 pb-20 lg:px-5 lg:py-4 lg:pb-6">
        <div className="w-full max-w-[1440px] mx-auto">
          {tab === 'queue' && (
            <DashboardTab
              posts={posts}
              statusData={statusData}
              onReload={reloadAll}
              onNotify={notify}
              onSwitchTab={selectTab}
              onScheduleAtTime={handleScheduleAtTime}
              onOpenPreview={setPreviewPost}
              onOpenPublish={setPublishPost}
              onOpenEdit={setEditPost}
              onOpenLogs={setLogsPostId}
            />
          )}
          {tab === 'calendar' && (
            <CalendarTab
              posts={posts}
              onOpenPreview={setPreviewPost}
              onOpenEdit={setEditPost}
              onOpenPublish={setPublishPost}
            />
          )}
          {tab === 'create' && (
            <CreateTab
              presets={presets}
              prefillMedia={prefillMedia}
              prefillTime={prefillTime}
              onNotify={notify}
              onCreated={() => {
                setPrefillMedia('');
                setPrefillTime('');
                reloadAll();
                selectTab('queue');
              }}
            />
          )}
          {tab === 'media' && (
            <MediaPresetsTab
              posts={posts}
              presets={presets}
              onPresetsChange={setPresets}
              onScheduleMedia={handleScheduleFromMedia}
              onNotify={notify}
            />
          )}
          {tab === 'activity' && <ActivityTab onNotify={notify} />}
          {tab === 'settings' && (
            <SettingsTab onReloadStatus={reloadAll} onNotify={notify} onSwitchTab={selectTab} />
          )}
          {tab === 'guide' && <GuideTab onNotify={notify} />}

          {/* Compact Flat Footer */}
          <footer className="mt-5 pt-3.5 pb-1 border-t border-[var(--divider)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-[11.5px] text-slate">
            <div className="flex items-center gap-2 flex-wrap">
              <BrandFourGems />
              <span className="font-bold text-ink">KalaFlow</span>
              <span>·</span>
              <span>
                Built by{' '}
                <a
                  href="https://inkscod.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-link"
                >
                  inkscod.com
                </a>
              </span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">© {new Date().getFullYear()} All rights reserved</span>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => selectTab('guide')}
                className="bg-transparent border-none p-0 text-[11.5px] font-medium text-slate hover:text-ink cursor-pointer"
              >
                Panduan
              </button>
              <button
                type="button"
                onClick={() => selectTab('settings')}
                className="bg-transparent border-none p-0 text-[11.5px] font-medium text-slate hover:text-ink cursor-pointer"
              >
                Pengaturan
              </button>
              <a href="/terms" target="_blank" rel="noreferrer" className="text-slate hover:text-ink">
                Terms
              </a>
              <a href="/privacy" target="_blank" rel="noreferrer" className="text-slate hover:text-ink">
                Privacy
              </a>
            </div>
          </footer>
        </div>
      </main>

      {/* Mobile Sticky Bottom Navigation Bar (< lg) */}
      <nav className="mobile-bottom-nav lg:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5">
        {navItems.map((item) => {
          const isActive = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`mobile-nav-btn ${isActive ? 'active' : ''}`}
            >
              <IconNavGem color={item.color} shape={item.shape} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <PreviewModal
        post={previewPost}
        igUsername={statusData?.connections?.instagram?.username || ''}
        onClose={() => setPreviewPost(null)}
        onUpdated={(updated) => {
          setPreviewPost(updated);
          reloadAll();
        }}
        onOpenEdit={setEditPost}
        onNotify={notify}
      />
      <EditPostModal
        key={editPost?.id || 'edit-none'}
        post={editPost}
        presets={presets}
        onClose={() => setEditPost(null)}
        onSaved={reloadAll}
        onNotify={notify}
      />
      <PublishPlatformModal
        key={publishPost?.id || 'pub-none'}
        post={publishPost}
        onClose={() => setPublishPost(null)}
        onStarted={reloadAll}
        onNotify={notify}
      />
      <LogsModal postId={logsPostId} onClose={() => setLogsPostId(null)} />

      {toast && <div className={`toast ${toast.isError ? 'toast-error' : ''}`}>{toast.msg}</div>}
    </div>
  );
}
