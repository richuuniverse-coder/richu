/**
 * ADMIN-DASHBOARD.JS — Private Admin Control Center Shell & Module Router
 * Enforces Supabase Auth + active admin_profiles authorization BEFORE rendering
 * any protected module. Zero protected data is exposed before auth completes.
 */

import { ADMIN_NAV_GROUPS, can } from './admin-config.js';
import {
  isSupabaseConfigured,
  getAdminUser,
  signOutAdmin,
  listNotifications,
  markNotificationRead,
  logAudit,
} from './admin-api.js';
import { esc, showToast, formatDate } from './admin-ui.js';
import { initTheme } from '../theme.js';

import { renderOverviewModule } from './modules/overview.js';
import { renderUploadCentre } from './modules/upload-centre.js';
import {
  renderContentManager,
  renderAnimationsManager,
  renderPlatformTypeManager,
  renderFeaturedManager,
} from './modules/content-managers.js';
import {
  renderCategoriesManager,
  renderCommentsModeration,
  renderVisitorActivity,
} from './modules/moderation.js';
import {
  renderHomepageEditor,
  renderDownloadsManager,
  renderStorageManager,
  renderWebsiteSettings,
  renderAdminManagement,
  renderAuditLogs,
  renderBackupRestore,
} from './modules/site-control.js';

const root = document.getElementById('dashboard-root');

const MODULE_LABELS = {
  overview: 'Overview',
  content: 'Content Manager',
  uploads: 'Upload Centre',
  animations: 'Animations',
  websites: 'Websites',
  models: '3D Models',
  games: 'Web Games',
  categories: 'Categories',
  comments: 'Comments & Moderation',
  activity: 'Visitor Activity',
  homepage: 'Homepage Editor',
  featured: 'Featured Content',
  downloads: 'Downloads',
  storage: 'Storage Manager',
  settings: 'Website Settings',
  administrators: 'Admin Management',
  'audit-logs': 'Audit Logs',
  backup: 'Backup & Restore',
};

function resolveInitialModule() {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash && MODULE_LABELS[hash]) return hash;
  const pathMatch = window.location.pathname.match(/^\/admin\/([^/]+)\/?$/);
  if (pathMatch && MODULE_LABELS[pathMatch[1]]) return pathMatch[1];
  return 'overview';
}

function renderShell(adminUser) {
  let activeModule = resolveInitialModule();
  let searchTerm = '';

  const allowedGroups = ADMIN_NAV_GROUPS.map((g) => ({
    label: g.label,
    items: g.items.filter((i) => can(adminUser.role, i.perm)),
  })).filter((g) => g.items.length > 0);

  root.innerHTML = `
    <div class="adm-backdrop" data-adm-backdrop></div>
    <div class="adm-layout">
      <aside class="adm-sidebar" data-adm-sidebar aria-label="Administrator navigation">
        <div class="adm-brand">
          <img src="/assets/images/logo-admin.svg" alt="RICHU CONTROL" style="height:34px;width:auto;" />
          <div class="type-micro" style="font-size:0.6rem;color:#54D6E8;margin-left:auto;">${esc(adminUser.role)}</div>
        </div>

        ${allowedGroups
          .map(
            (g) => `
          <div class="adm-nav-group">
            <span class="adm-nav-group__label">${esc(g.label)}</span>
            ${g.items
              .map(
                (i) => `<button type="button" class="adm-nav-btn" data-nav-mod="${i.id}">${esc(i.label)}</button>`
              )
              .join('')}
          </div>`
          )
          .join('')}

        <div style="margin-top:auto;padding-top:0.75rem;border-top:1px solid rgba(244,245,255,0.08);">
          <button type="button" class="adm-nav-btn" style="color:#FF6B8B;" data-logout>Logout</button>
        </div>
      </aside>

      <div class="adm-main-col">
        <header class="adm-topbar">
          <div class="adm-topbar__left">
            <button type="button" class="glass-button glass-button--icon adm-mobile-btn" data-adm-menu aria-label="Open admin menu">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8h16M4 16h16"/></svg>
            </button>
            <div style="min-width:0;">
              <div class="type-micro" style="font-size:0.62rem;">Admin / <span data-breadcrumb>Overview</span></div>
              <h1 class="type-h3" style="line-height:1.1;" data-page-title>Overview</h1>
            </div>
          </div>

          <div class="adm-topbar__right">
            <input type="search" class="glass-input" style="min-height:38px;max-width:220px;border-radius:99px;" placeholder="Filter view..." aria-label="Global admin search" data-adm-search />
            <div class="popover-anchor">
              <button type="button" class="glass-button glass-button--icon" style="min-width:40px;min-height:40px;" data-notif-btn aria-label="Admin notifications">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>
              </button>
              <div class="popover-panel" data-notif-panel hidden></div>
            </div>
            <button type="button" class="glass-button glass-button--icon theme-toggle" style="min-width:40px;min-height:40px;" data-theme-toggle aria-label="Toggle theme"></button>
            <button type="button" class="glass-button btn-sm" data-logout>Sign Out</button>
          </div>
        </header>

        <main class="adm-content" data-module-mount></main>
      </div>
    </div>`;

  // Inject clean sun/moon SVG icons into theme toggle
  const tt = root.querySelector('[data-theme-toggle]');
  if (tt) {
    tt.innerHTML = `<span class="theme-icon-wrap" aria-hidden="true">
      <svg class="theme-icon theme-icon--moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>
      <svg class="theme-icon theme-icon--sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.55 1.55M17.55 17.55l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.55-1.55M17.55 6.45l1.55-1.55"/></svg>
    </span>`;
  }
  initTheme();

  const mount = root.querySelector('[data-module-mount]');
  const titleEl = root.querySelector('[data-page-title]');
  const breadEl = root.querySelector('[data-breadcrumb]');
  const sidebar = root.querySelector('[data-adm-sidebar]');
  const backdrop = root.querySelector('[data-adm-backdrop]');

  const setSidebar = (open) => {
    sidebar?.classList.toggle('is-open', open);
    backdrop?.classList.toggle('is-open', open);
  };
  root.querySelector('[data-adm-menu]')?.addEventListener('click', () => setSidebar(true));
  backdrop?.addEventListener('click', () => setSidebar(false));

  // Logout
  root.querySelectorAll('[data-logout]').forEach((b) => {
    b.addEventListener('click', async () => {
      await logAudit('admin.logout', 'session', adminUser.id);
      await signOutAdmin();
      window.location.replace('/admin/login/');
    });
  });

  // Notifications popover (real DB records only)
  const notifBtn = root.querySelector('[data-notif-btn]');
  const notifPanel = root.querySelector('[data-notif-panel]');
  notifBtn?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const opening = notifPanel.hidden;
    notifPanel.hidden = !opening;
    if (!opening) return;
    notifPanel.innerHTML = '<p class="type-caption">Loading notifications...</p>';
    try {
      const list = await listNotifications();
      if (!list.length) {
        notifPanel.innerHTML = '<p class="type-caption">No recorded admin notifications.</p>';
        return;
      }
      notifPanel.innerHTML = list
        .map(
          (n) => `
          <div class="announcement-item" style="${n.is_read ? 'opacity:0.55;' : ''}">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;">
              <strong class="type-caption text-primary">${esc(n.title)}</strong>
              ${n.is_read ? '' : `<button type="button" class="type-micro" style="color:#54D6E8;" data-read-notif="${esc(n.id)}">Read</button>`}
            </div>
            <p class="type-body-sm" style="font-size:0.78rem;">${esc(n.message)}</p>
            <span class="type-micro" style="font-size:0.6rem;">${formatDate(n.created_at)}</span>
          </div>`
        )
        .join('');
      notifPanel.querySelectorAll('[data-read-notif]').forEach((rb) => {
        rb.addEventListener('click', async () => {
          await markNotificationRead(rb.dataset.readNotif);
          rb.remove();
        });
      });
    } catch {
      notifPanel.innerHTML = '<p class="type-caption">Notifications unavailable.</p>';
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.popover-anchor')) notifPanel.hidden = true;
  });

  function navigate(modId) {
    activeModule = MODULE_LABELS[modId] ? modId : 'overview';
    window.location.hash = activeModule;
    setSidebar(false);

    root.querySelectorAll('[data-nav-mod]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.navMod === activeModule);
    });
    if (titleEl) titleEl.textContent = MODULE_LABELS[activeModule];
    if (breadEl) breadEl.textContent = MODULE_LABELS[activeModule];

    const ctx = { adminUser, searchTerm, navigate, mount, showToast };
    switch (activeModule) {
      case 'overview': renderOverviewModule(ctx); break;
      case 'content': renderContentManager(ctx); break;
      case 'uploads': renderUploadCentre(ctx); break;
      case 'animations': renderAnimationsManager(ctx); break;
      case 'websites': renderPlatformTypeManager(ctx, 'website'); break;
      case 'models': renderPlatformTypeManager(ctx, 'model'); break;
      case 'games': renderPlatformTypeManager(ctx, 'game'); break;
      case 'categories': renderCategoriesManager(ctx); break;
      case 'comments': renderCommentsModeration(ctx); break;
      case 'activity': renderVisitorActivity(ctx); break;
      case 'homepage': renderHomepageEditor(ctx); break;
      case 'featured': renderFeaturedManager(ctx); break;
      case 'downloads': renderDownloadsManager(ctx); break;
      case 'storage': renderStorageManager(ctx); break;
      case 'settings': renderWebsiteSettings(ctx); break;
      case 'administrators': renderAdminManagement(ctx); break;
      case 'audit-logs': renderAuditLogs(ctx); break;
      case 'backup': renderBackupRestore(ctx); break;
      default: renderOverviewModule(ctx);
    }
  }

  root.querySelectorAll('[data-nav-mod]').forEach((b) => {
    b.addEventListener('click', () => navigate(b.dataset.navMod));
  });

  root.querySelector('[data-adm-search]')?.addEventListener('input', (e) => {
    searchTerm = e.target.value.trim().toLowerCase();
    navigate(activeModule);
  });

  navigate(activeModule);
}

// Strict session verification gate BEFORE exposing any protected UI
(async () => {
  if (!isSupabaseConfigured()) {
    window.location.replace('/admin/login/');
    return;
  }
  const user = await getAdminUser();
  if (!user) {
    window.location.replace('/admin/login/');
    return;
  }
  renderShell(user);
})();
