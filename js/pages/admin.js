/**
 * ADMIN.JS — Separate Private Administrator Portal (/admin)
 * - ZERO public signup / registration UI.
 * - Verifies Supabase Auth session AND active admin_profiles record server-side via RLS.
 * - Supports full Animation CRUD, Storage file uploads, Categories, and Comment Moderation.
 */

import { isSupabaseConfigured, STORAGE_BUCKETS } from '../services/supabase-config.js';
import {
  signInAdmin,
  signOutAdmin,
  getAdminUser,
  uploadStorageFile,
} from '../services/supabase-client.js';
import {
  adminListAnimations,
  adminSaveAnimation,
  adminDeleteAnimation,
  adminListCategories,
  adminSaveCategory,
  adminListComments,
  adminModerateComment,
} from '../services/animation-service.js';

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const root = document.getElementById('admin-root');
const toastEl = document.querySelector('[data-admin-toast]');
const toastText = document.querySelector('[data-admin-toast-text]');
let toastTimer = null;

function showToast(msg) {
  if (!toastEl || !toastText) return;
  toastText.textContent = msg;
  toastEl.hidden = false;
  requestAnimationFrame(() => toastEl.classList.add('is-visible'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
    setTimeout(() => { if (!toastEl.classList.contains('is-visible')) toastEl.hidden = true; }, 240);
  }, 2400);
}

function renderLogin(errorMessage = '') {
  const configured = isSupabaseConfigured();
  root.innerHTML = `
    <main class="admin-login-wrap">
      <section class="glass-panel admin-login-card" aria-labelledby="admin-login-title">
        <div>
          <span class="type-micro text-accent">Authorized Access Only</span>
          <h1 id="admin-login-title" class="type-h1" style="margin-top:0.3rem;">Admin Portal</h1>
          <p class="type-body-sm" style="margin-top:0.35rem;">
            Sign in with your owner-provisioned administrator credentials. Public registration is disabled.
          </p>
        </div>

        ${!configured ? `
          <div class="s4-setup-banner" style="font-size:0.8rem;">
            <div>
              <strong>Supabase Not Configured:</strong> Insert your project URL and Anon key inside <code>js/services/supabase-config.js</code>, execute the SQL migrations, and create an admin user in Supabase Auth + <code>admin_profiles</code>.
            </div>
          </div>` : ''}

        ${errorMessage ? `<p class="portal-error" role="alert">${esc(errorMessage)}</p>` : ''}

        <form data-login-form style="display:flex;flex-direction:column;gap:0.9rem;">
          <div class="field-group">
            <label class="field-label" for="adm-email">Administrator Email</label>
            <input id="adm-email" type="email" class="glass-input" required autocomplete="username" placeholder="admin@yourdomain.com" ${!configured ? 'disabled' : ''} />
          </div>
          <div class="field-group">
            <label class="field-label" for="adm-pass">Password</label>
            <input id="adm-pass" type="password" class="glass-input" required autocomplete="current-password" placeholder="••••••••" ${!configured ? 'disabled' : ''} />
          </div>
          <button type="submit" class="glass-button glass-button--primary" style="margin-top:0.4rem;" ${!configured ? 'disabled' : ''}>
            Sign In
          </button>
        </form>

        <p class="type-caption" style="text-align:center;">
          Protected by Supabase Auth &amp; PostgreSQL Row Level Security.
        </p>
      </section>
    </main>
  `;

  root.querySelector('[data-login-form]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Verifying...';
    try {
      await signInAdmin(
        e.target.querySelector('#adm-email').value.trim(),
        e.target.querySelector('#adm-pass').value
      );
      const verified = await getAdminUser();
      if (!verified) {
        await signOutAdmin();
        renderLogin('Access denied: this account is not an active administrator.');
        return;
      }
      renderStudio(verified);
    } catch (err) {
      renderLogin(err.message || 'Sign-in failed.');
    }
  });
}

async function renderStudio(adminUser) {
  let activeTab = 'animations';
  let animations = [];
  let categories = [];
  let comments = [];
  let editingId = null;

  async function refreshAll() {
    try {
      [animations, categories, comments] = await Promise.all([
        adminListAnimations(),
        adminListCategories(),
        adminListComments(),
      ]);
      draw();
    } catch (err) {
      showToast(err.message || 'Failed to load admin records');
    }
  }

  function draw() {
    const publishedCount = animations.filter((a) => a.is_published).length;
    const draftCount = animations.length - publishedCount;
    const pendingComments = comments.filter((c) => c.moderation_status === 'pending').length;
    const totalLikes = animations.reduce((s, a) => s + (a.like_count || 0), 0);

    root.innerHTML = `
      <header class="s4-header">
        <div class="s4-header__inner">
          <div class="brand-lockup">
            <span class="status-dot" aria-hidden="true"></span>
            <span class="brand-wordmark">ADMIN STUDIO</span>
          </div>
          <div style="display:flex;align-items:center;gap:0.75rem;">
            <span class="type-caption">${esc(adminUser.email)} · ${esc(adminUser.role)}</span>
            <a href="/animations/" class="glass-button btn-sm" target="_blank" rel="noopener noreferrer">Public Library ↗</a>
            <button type="button" class="glass-button btn-sm" data-logout>Sign Out</button>
          </div>
        </div>
      </header>

      <main class="admin-shell">
        <div class="admin-stats">
          <div class="glass-panel admin-stat"><span class="type-micro">Published</span><span class="admin-stat__num">${publishedCount}</span></div>
          <div class="glass-panel admin-stat"><span class="type-micro">Drafts</span><span class="admin-stat__num">${draftCount}</span></div>
          <div class="glass-panel admin-stat"><span class="type-micro">Pending Comments</span><span class="admin-stat__num">${pendingComments}</span></div>
          <div class="glass-panel admin-stat"><span class="type-micro">Total Likes</span><span class="admin-stat__num">${totalLikes}</span></div>
        </div>

        <div class="admin-tabs" role="tablist">
          <button type="button" class="s4-cat-pill ${activeTab === 'animations' ? 'is-active' : ''}" data-adm-tab="animations">Animations (${animations.length})</button>
          <button type="button" class="s4-cat-pill ${activeTab === 'editor' ? 'is-active' : ''}" data-adm-tab="editor">${editingId ? 'Edit Animation' : '+ New Animation'}</button>
          <button type="button" class="s4-cat-pill ${activeTab === 'categories' ? 'is-active' : ''}" data-adm-tab="categories">Categories (${categories.length})</button>
          <button type="button" class="s4-cat-pill ${activeTab === 'comments' ? 'is-active' : ''}" data-adm-tab="comments">Moderation (${pendingComments})</button>
        </div>

        <div data-tab-body></div>
      </main>
    `;

    root.querySelector('[data-logout]')?.addEventListener('click', async () => {
      await signOutAdmin();
      renderLogin();
    });

    root.querySelectorAll('[data-adm-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.admTab;
        if (activeTab !== 'editor') editingId = null;
        draw();
      });
    });

    const body = root.querySelector('[data-tab-body]');

    if (activeTab === 'animations') {
      body.innerHTML = `
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr><th>Title</th><th>Category</th><th>Status</th><th>Likes</th><th>Downloads</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${animations.length ? animations.map((a) => `
                <tr>
                  <td><strong>${esc(a.title)}</strong><div class="type-caption">/${esc(a.slug)}</div></td>
                  <td>${esc(a.animation_categories?.name || '—')}</td>
                  <td><span class="admin-badge ${a.is_published ? 'admin-badge--pub' : 'admin-badge--draft'}">${a.is_published ? 'Published' : 'Draft'}</span></td>
                  <td>${a.like_count || 0}</td>
                  <td>${a.download_count || 0}</td>
                  <td style="display:flex;gap:0.4rem;">
                    <button type="button" class="glass-button btn-sm" data-edit="${esc(a.id)}">Edit</button>
                    <button type="button" class="glass-button btn-sm" data-toggle-pub="${esc(a.id)}">${a.is_published ? 'Unpublish' : 'Publish'}</button>
                    <button type="button" class="glass-button btn-sm" data-del="${esc(a.id)}">Delete</button>
                  </td>
                </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:2rem;">No animations yet. Click "+ New Animation" to upload one.</td></tr>'}
            </tbody>
          </table>
        </div>`;

      body.querySelectorAll('[data-edit]').forEach((b) => {
        b.addEventListener('click', () => {
          editingId = b.dataset.edit;
          activeTab = 'editor';
          draw();
        });
      });

      body.querySelectorAll('[data-toggle-pub]').forEach((b) => {
        b.addEventListener('click', async () => {
          const item = animations.find((x) => x.id === b.dataset.togglePub);
          if (!item) return;
          await adminSaveAnimation({ is_published: !item.is_published }, item.id);
          showToast(item.is_published ? 'Moved to draft' : 'Published live!');
          refreshAll();
        });
      });

      body.querySelectorAll('[data-del]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (!confirm('Delete this animation permanently?')) return;
          await adminDeleteAnimation(b.dataset.del);
          showToast('Animation deleted');
          refreshAll();
        });
      });
    }

    if (activeTab === 'editor') {
      const existing = editingId ? animations.find((x) => x.id === editingId) : null;
      body.innerHTML = `
        <form class="glass-panel admin-form-grid" data-anim-form>
          <div class="field-group">
            <label class="field-label" for="f-title">Title</label>
            <input id="f-title" class="glass-input" required value="${esc(existing?.title || '')}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="f-slug">Slug</label>
            <input id="f-slug" class="glass-input" required value="${esc(existing?.slug || '')}" placeholder="my-aurora-effect" />
          </div>
          <div class="field-group">
            <label class="field-label" for="f-cat">Category</label>
            <select id="f-cat" class="s4-select" style="width:100%;">
              ${categories.map((c) => `<option value="${esc(c.id)}" ${existing?.category_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="f-ptype">Preview Type</label>
            <select id="f-ptype" class="s4-select" style="width:100%;">
              ${['html', '3d', 'video', 'image'].map((t) => `<option value="${t}" ${existing?.preview_type === t ? 'selected' : ''}>${t.toUpperCase()}</option>`).join('')}
            </select>
          </div>
          <div class="field-group span-all">
            <label class="field-label" for="f-short">Short Description</label>
            <input id="f-short" class="glass-input" value="${esc(existing?.short_description || '')}" />
          </div>
          <div class="field-group span-all">
            <label class="field-label" for="f-desc">Full Description</label>
            <textarea id="f-desc" class="glass-input" rows="3">${esc(existing?.description || '')}</textarea>
          </div>
          <div class="field-group">
            <label class="field-label" for="f-tech">Technologies (comma-separated)</label>
            <input id="f-tech" class="glass-input" value="${esc((existing?.technologies || ['HTML', 'CSS']).join(', '))}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="f-tags">Tags (comma-separated)</label>
            <input id="f-tags" class="glass-input" value="${esc((existing?.tags || []).join(', '))}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="f-thumb">Upload Thumbnail (Public bucket)</label>
            <input id="f-thumb" type="file" accept="image/*" class="glass-input" />
          </div>
          <div class="field-group">
            <label class="field-label" for="f-zip">Upload Download ZIP (Private bucket)</label>
            <input id="f-zip" type="file" accept=".zip,.html,.css,.js" class="glass-input" />
          </div>
          <div class="field-group">
            <label class="field-label" for="f-order">Sort Order</label>
            <input id="f-order" type="number" class="glass-input" value="${existing?.sort_order ?? 0}" />
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:1.1rem;align-items:center;">
            <label class="admin-switch"><input id="f-pub" type="checkbox" ${existing?.is_published ? 'checked' : ''} /> Published</label>
            <label class="admin-switch"><input id="f-feat" type="checkbox" ${existing?.is_featured ? 'checked' : ''} /> Featured</label>
            <label class="admin-switch"><input id="f-dl" type="checkbox" ${existing?.is_downloadable !== false ? 'checked' : ''} /> Downloadable</label>
            <label class="admin-switch"><input id="f-src" type="checkbox" ${existing?.is_source_public !== false ? 'checked' : ''} /> Public Source</label>
          </div>
          <div class="span-all" style="display:flex;justify-content:flex-end;gap:0.65rem;">
            <button type="button" class="glass-button" data-cancel-edit>Cancel</button>
            <button type="submit" class="glass-button glass-button--primary">Save Animation</button>
          </div>
        </form>`;

      body.querySelector('[data-cancel-edit]')?.addEventListener('click', () => {
        editingId = null;
        activeTab = 'animations';
        draw();
      });

      body.querySelector('[data-anim-form]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const slug = form.querySelector('#f-slug').value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
        const payload = {
          title: form.querySelector('#f-title').value.trim(),
          slug,
          category_id: form.querySelector('#f-cat').value || null,
          preview_type: form.querySelector('#f-ptype').value,
          short_description: form.querySelector('#f-short').value.trim(),
          description: form.querySelector('#f-desc').value.trim(),
          technologies: form.querySelector('#f-tech').value.split(',').map((x) => x.trim()).filter(Boolean),
          tags: form.querySelector('#f-tags').value.split(',').map((x) => x.trim()).filter(Boolean),
          sort_order: Number(form.querySelector('#f-order').value) || 0,
          is_published: form.querySelector('#f-pub').checked,
          is_featured: form.querySelector('#f-feat').checked,
          is_downloadable: form.querySelector('#f-dl').checked,
          is_source_public: form.querySelector('#f-src').checked,
        };

        try {
          const thumbFile = form.querySelector('#f-thumb').files?.[0];
          if (thumbFile) {
            const path = `${slug}/${Date.now()}-${thumbFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
            await uploadStorageFile(STORAGE_BUCKETS.thumbnails, path, thumbFile);
            payload.thumbnail_path = path;
          }
          const zipFile = form.querySelector('#f-zip').files?.[0];
          if (zipFile) {
            const path = `${slug}/${Date.now()}-${zipFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
            await uploadStorageFile(STORAGE_BUCKETS.downloads, path, zipFile);
            payload.download_path = path;
          }
          await adminSaveAnimation(payload, editingId);
          showToast('Animation saved!');
          editingId = null;
          activeTab = 'animations';
          refreshAll();
        } catch (err) {
          showToast(err.message || 'Save failed');
        }
      });
    }

    if (activeTab === 'categories') {
      body.innerHTML = `
        <form class="glass-panel" style="display:flex;flex-wrap:wrap;gap:0.75rem;margin-bottom:1rem;align-items:flex-end;" data-cat-form>
          <div class="field-group" style="flex:1 1 200px;"><label class="field-label" for="c-new-name">New Category Name</label><input id="c-new-name" class="glass-input" required placeholder="Shaders" /></div>
          <div class="field-group" style="flex:1 1 180px;"><label class="field-label" for="c-new-slug">Slug</label><input id="c-new-slug" class="glass-input" required placeholder="shaders" /></div>
          <button type="submit" class="glass-button glass-button--primary">Add Category</button>
        </form>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Order</th><th>Name</th><th>Slug</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${categories.map((c) => `
                <tr>
                  <td>${c.sort_order}</td>
                  <td><strong>${esc(c.name)}</strong></td>
                  <td>${esc(c.slug)}</td>
                  <td><span class="admin-badge ${c.is_active ? 'admin-badge--pub' : 'admin-badge--draft'}">${c.is_active ? 'Active' : 'Hidden'}</span></td>
                  <td><button type="button" class="glass-button btn-sm" data-cat-toggle="${esc(c.id)}">${c.is_active ? 'Hide' : 'Activate'}</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;

      body.querySelector('[data-cat-form]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await adminSaveCategory({
            name: e.target.querySelector('#c-new-name').value.trim(),
            slug: e.target.querySelector('#c-new-slug').value.trim().toLowerCase(),
            is_active: true,
            sort_order: categories.length + 1,
          });
          showToast('Category added');
          refreshAll();
        } catch (err) {
          showToast(err.message || 'Could not add category');
        }
      });

      body.querySelectorAll('[data-cat-toggle]').forEach((b) => {
        b.addEventListener('click', async () => {
          const cat = categories.find((x) => x.id === b.dataset.catToggle);
          if (!cat) return;
          await adminSaveCategory({ is_active: !cat.is_active }, cat.id);
          showToast('Category updated');
          refreshAll();
        });
      });
    }

    if (activeTab === 'comments') {
      body.innerHTML = `
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Animation</th><th>Name</th><th>Comment</th><th>Status</th><th>Moderation</th></tr></thead>
            <tbody>
              ${comments.length ? comments.map((c) => `
                <tr>
                  <td>${esc(c.animations?.title || '—')}</td>
                  <td>${esc(c.display_name)}</td>
                  <td style="max-width:340px;">${esc(c.comment_text)}</td>
                  <td><span class="admin-badge ${c.moderation_status === 'approved' ? 'admin-badge--pub' : c.moderation_status === 'rejected' ? 'admin-badge--rej' : 'admin-badge--draft'}">${esc(c.moderation_status)}</span></td>
                  <td style="display:flex;gap:0.4rem;">
                    <button type="button" class="glass-button btn-sm" data-mod="approved" data-cid="${esc(c.id)}">Approve</button>
                    <button type="button" class="glass-button btn-sm" data-mod="rejected" data-cid="${esc(c.id)}">Reject</button>
                  </td>
                </tr>`).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:2rem;">No comments submitted yet.</td></tr>'}
            </tbody>
          </table>
        </div>`;

      body.querySelectorAll('[data-mod]').forEach((b) => {
        b.addEventListener('click', async () => {
          await adminModerateComment(b.dataset.cid, b.dataset.mod);
          showToast(`Comment ${b.dataset.mod}`);
          refreshAll();
        });
      });
    }
  }

  refreshAll();
}

async function boot() {
  if (!isSupabaseConfigured()) {
    renderLogin();
    return;
  }
  const user = await getAdminUser();
  if (user) renderStudio(user);
  else renderLogin();
}

boot();
