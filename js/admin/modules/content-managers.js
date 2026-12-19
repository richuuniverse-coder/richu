/**
 * CONTENT-MANAGERS.JS — Unified Content Manager, Animations Manager,
 * Websites / 3D Models / Web Games Managers, and Featured Content Manager.
 */

import { can } from '../admin-config.js';
import {
  listAnimations,
  saveAnimation,
  deleteAnimation,
  listPlatformContent,
  savePlatformContent,
  deletePlatformContent,
  listCategories,
} from '../admin-api.js';
import { esc, formatDate, slugify, showToast, confirmAction, renderEmptyState, renderErrorBanner } from '../admin-ui.js';

export async function renderContentManager({ mount, navigate, searchTerm }) {
  mount.innerHTML = '<div class="s4-skeleton" style="height:260px;border-radius:16px;"></div>';
  try {
    const [anims, plat] = await Promise.all([listAnimations(), listPlatformContent()]);
    const rows = [
      ...anims.map((a) => ({ kind: 'animation', id: a.id, title: a.title, slug: a.slug, pub: a.is_published, arch: a.is_archived, feat: a.is_featured, updated: a.updated_at })),
      ...plat.map((p) => ({ kind: p.content_type, id: p.id, title: p.title, slug: p.slug, pub: p.is_published, arch: p.is_archived, feat: p.is_featured, updated: p.updated_at })),
    ].filter((r) => !searchTerm || `${r.title} ${r.slug} ${r.kind}`.toLowerCase().includes(searchTerm));

    mount.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
        <p class="type-body-sm">${rows.length} unified item${rows.length === 1 ? '' : 's'} across Animations, Websites, 3D Models, and Web Games.</p>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button type="button" class="glass-button btn-sm" data-go="animations">Animations</button>
          <button type="button" class="glass-button btn-sm" data-go="websites">Websites</button>
          <button type="button" class="glass-button btn-sm" data-go="models">3D Models</button>
          <button type="button" class="glass-button btn-sm" data-go="games">Web Games</button>
        </div>
      </div>
      ${
        rows.length
          ? `<div class="admin-table-wrap"><table class="admin-table">
              <thead><tr><th>Type</th><th>Title</th><th>Status</th><th>Featured</th><th>Updated</th></tr></thead>
              <tbody>
                ${rows.map((r) => `<tr>
                  <td style="text-transform:uppercase;font-size:0.72rem;color:#967CFF;">${esc(r.kind)}</td>
                  <td><strong>${esc(r.title)}</strong><div class="type-caption">/${esc(r.slug)}</div></td>
                  <td><span class="admin-badge ${r.arch ? 'admin-badge--rej' : r.pub ? 'admin-badge--pub' : 'admin-badge--draft'}">${r.arch ? 'Archived' : r.pub ? 'Published' : 'Draft'}</span></td>
                  <td>${r.feat ? '★ Yes' : '—'}</td>
                  <td>${formatDate(r.updated)}</td>
                </tr>`).join('')}
              </tbody>
            </table></div>`
          : renderEmptyState('No matching content', 'Upload or create new items from the Upload Centre or any dimension manager.')
      }`;
    mount.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => navigate(b.dataset.go)));
  } catch (err) {
    mount.innerHTML = renderErrorBanner(err.message);
  }
}

export async function renderAnimationsManager({ mount, adminUser, searchTerm }) {
  let editing = null;
  let showForm = false;

  async function load() {
    mount.innerHTML = '<div class="s4-skeleton" style="height:260px;border-radius:16px;"></div>';
    try {
      const [items, cats] = await Promise.all([listAnimations(), listCategories()]);
      if (showForm) {
        drawForm(cats);
        return;
      }
      const filtered = items.filter((a) => !searchTerm || `${a.title} ${a.slug}`.toLowerCase().includes(searchTerm));
      const canPublish = can(adminUser.role, 'content.publish');
      const canDelete = can(adminUser.role, 'content.delete');

      mount.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
          <p class="type-body-sm">${filtered.length} animation${filtered.length === 1 ? '' : 's'}</p>
          <button type="button" class="glass-button glass-button--primary btn-sm" data-new-anim>+ New Animation</button>
        </div>
        ${
          filtered.length
            ? `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Likes</th><th>Downloads</th><th>Actions</th></tr></thead>
                <tbody>
                  ${filtered.map((a) => `<tr>
                    <td><strong>${esc(a.title)}</strong><div class="type-caption">/${esc(a.slug)}</div></td>
                    <td>${esc(a.animation_categories?.name || '—')}</td>
                    <td><span class="admin-badge ${a.is_archived ? 'admin-badge--rej' : a.is_published ? 'admin-badge--pub' : 'admin-badge--draft'}">${a.is_archived ? 'Archived' : a.is_published ? 'Published' : 'Draft'}</span></td>
                    <td>${a.like_count || 0}</td>
                    <td>${a.download_count || 0}</td>
                    <td style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <button type="button" class="glass-button btn-sm" data-edit="${a.id}">Edit</button>
                      <button type="button" class="glass-button btn-sm" data-dup="${a.id}">Duplicate</button>
                      ${canPublish ? `<button type="button" class="glass-button btn-sm" data-pub="${a.id}">${a.is_published ? 'Unpublish' : 'Publish'}</button>` : ''}
                      <button type="button" class="glass-button btn-sm" data-arch="${a.id}">${a.is_archived ? 'Restore' : 'Archive'}</button>
                      ${canDelete ? `<button type="button" class="glass-button btn-sm" style="color:#FF6B8B;" data-del="${a.id}">Delete</button>` : ''}
                    </td>
                  </tr>`).join('')}
                </tbody>
              </table></div>`
            : renderEmptyState('No animations yet', 'Create your first animation draft to preview before publishing.')
        }`;

      mount.querySelector('[data-new-anim]')?.addEventListener('click', () => { editing = null; showForm = true; load(); });
      mount.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => { editing = items.find((x) => x.id === b.dataset.edit); showForm = true; load(); }));
      mount.querySelectorAll('[data-dup]').forEach((b) => b.addEventListener('click', async () => {
        const src = items.find((x) => x.id === b.dataset.dup);
        if (!src) return;
        await saveAnimation({
          title: `${src.title} Copy`,
          slug: `${src.slug}-copy-${Date.now().toString(36).slice(-4)}`,
          short_description: src.short_description,
          description: src.description,
          category_id: src.category_id,
          preview_type: src.preview_type,
          technologies: src.technologies,
          tags: src.tags,
          is_published: false,
          is_featured: false,
          is_downloadable: src.is_downloadable,
        });
        showToast('Draft copy created');
        load();
      }));
      mount.querySelectorAll('[data-pub]').forEach((b) => b.addEventListener('click', async () => {
        const src = items.find((x) => x.id === b.dataset.pub);
        await saveAnimation({ is_published: !src.is_published }, src.id);
        showToast(src.is_published ? 'Moved to draft' : 'Published');
        load();
      }));
      mount.querySelectorAll('[data-arch]').forEach((b) => b.addEventListener('click', async () => {
        const src = items.find((x) => x.id === b.dataset.arch);
        await saveAnimation({ is_archived: !src.is_archived, is_published: src.is_archived ? src.is_published : false }, src.id);
        showToast(src.is_archived ? 'Restored' : 'Archived');
        load();
      }));
      mount.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const ok = await confirmAction({ title: 'Delete animation?', message: 'This permanently deletes the database record.', confirmLabel: 'Delete', danger: true });
        if (!ok) return;
        await deleteAnimation(b.dataset.del);
        showToast('Animation deleted');
        load();
      }));
    } catch (err) {
      mount.innerHTML = renderErrorBanner(err.message);
    }
  }

  function drawForm(cats) {
    const canPublish = can(adminUser.role, 'content.publish');
    const a = editing || {};
    mount.innerHTML = `
      <form class="glass-panel admin-form-grid" data-form>
        <div class="span-all" style="display:flex;justify-content:space-between;align-items:center;">
          <h2 class="type-h2">${editing ? 'Edit Animation' : 'Create Animation'}</h2>
          <button type="button" class="glass-button btn-sm" data-back>← Back</button>
        </div>
        <div class="field-group"><label class="field-label" for="an-t">Title</label><input id="an-t" class="glass-input" required value="${esc(a.title || '')}" /></div>
        <div class="field-group"><label class="field-label" for="an-s">Slug</label><input id="an-s" class="glass-input" required value="${esc(a.slug || '')}" /></div>
        <div class="field-group"><label class="field-label" for="an-c">Category</label>
          <select id="an-c" class="s4-select" style="width:100%;">${cats.map((c) => `<option value="${esc(c.id)}" ${a.category_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        </div>
        <div class="field-group"><label class="field-label" for="an-pt">Preview Type</label>
          <select id="an-pt" class="s4-select" style="width:100%;">${['html', '3d', 'video', 'image'].map((t) => `<option value="${t}" ${a.preview_type === t ? 'selected' : ''}>${t.toUpperCase()}</option>`).join('')}</select>
        </div>
        <div class="field-group span-all"><label class="field-label" for="an-sd">Short Description</label><input id="an-sd" class="glass-input" value="${esc(a.short_description || '')}" /></div>
        <div class="field-group span-all"><label class="field-label" for="an-d">Full Description</label><textarea id="an-d" class="glass-input" rows="3">${esc(a.description || '')}</textarea></div>
        <div class="field-group"><label class="field-label" for="an-tech">Technologies (comma-separated)</label><input id="an-tech" class="glass-input" value="${esc((a.technologies || ['HTML', 'CSS']).join(', '))}" /></div>
        <div class="field-group"><label class="field-label" for="an-tags">Tags (comma-separated)</label><input id="an-tags" class="glass-input" value="${esc((a.tags || []).join(', '))}" /></div>
        <div class="field-group span-all" style="display:flex;flex-wrap:wrap;gap:1.1rem;">
          ${canPublish ? `<label class="admin-switch"><input id="an-pub" type="checkbox" ${a.is_published ? 'checked' : ''} /> Published</label>` : '<span class="type-caption">Editor role: saves as Draft only.</span>'}
          <label class="admin-switch"><input id="an-feat" type="checkbox" ${a.is_featured ? 'checked' : ''} /> Featured</label>
          <label class="admin-switch"><input id="an-dl" type="checkbox" ${a.is_downloadable !== false ? 'checked' : ''} /> Downloadable</label>
          <label class="admin-switch"><input id="an-src" type="checkbox" ${a.is_source_public !== false ? 'checked' : ''} /> Public Source</label>
        </div>
        <div class="span-all" style="display:flex;justify-content:flex-end;gap:0.65rem;">
          <button type="button" class="glass-button" data-back>Cancel</button>
          <button type="submit" class="glass-button glass-button--primary">Save Animation</button>
        </div>
      </form>`;

    const tIn = mount.querySelector('#an-t');
    const sIn = mount.querySelector('#an-s');
    tIn?.addEventListener('input', () => { if (!editing) sIn.value = slugify(tIn.value); });
    mount.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { showForm = false; load(); }));
    mount.querySelector('[data-form]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await saveAnimation({
          title: tIn.value.trim(),
          slug: slugify(sIn.value || tIn.value),
          category_id: mount.querySelector('#an-c').value || null,
          preview_type: mount.querySelector('#an-pt').value,
          short_description: mount.querySelector('#an-sd').value.trim(),
          description: mount.querySelector('#an-d').value.trim(),
          technologies: mount.querySelector('#an-tech').value.split(',').map((x) => x.trim()).filter(Boolean),
          tags: mount.querySelector('#an-tags').value.split(',').map((x) => x.trim()).filter(Boolean),
          is_published: canPublish ? Boolean(mount.querySelector('#an-pub')?.checked) : false,
          is_featured: mount.querySelector('#an-feat').checked,
          is_downloadable: mount.querySelector('#an-dl').checked,
          is_source_public: mount.querySelector('#an-src').checked,
        }, editing?.id || null);
        showToast('Animation saved');
        showForm = false;
        load();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  load();
}

export async function renderPlatformTypeManager({ mount, adminUser, searchTerm }, type) {
  const labels = { website: 'Websites', model: '3D Models', game: 'Web Games' };
  let editing = null;
  let showForm = false;

  async function load() {
    mount.innerHTML = '<div class="s4-skeleton" style="height:240px;border-radius:16px;"></div>';
    try {
      const items = await listPlatformContent(type);
      if (showForm) {
        drawForm();
        return;
      }
      const filtered = items.filter((i) => !searchTerm || `${i.title} ${i.slug}`.toLowerCase().includes(searchTerm));
      const canPublish = can(adminUser.role, 'content.publish');
      const canDelete = can(adminUser.role, 'content.delete');

      mount.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
          <div>
            <p class="type-body-sm">Prepare ${labels[type]} privately in draft mode. Unpublished entries stay hidden from public visitors.</p>
          </div>
          <button type="button" class="glass-button glass-button--primary btn-sm" data-new>+ New ${labels[type].replace(/s$/, '')}</button>
        </div>
        ${
          filtered.length
            ? `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Title</th><th>Status</th><th>Downloadable</th><th>Updated</th><th>Actions</th></tr></thead>
                <tbody>
                  ${filtered.map((i) => `<tr>
                    <td><strong>${esc(i.title)}</strong><div class="type-caption">/${esc(i.slug)}</div></td>
                    <td><span class="admin-badge ${i.is_published ? 'admin-badge--pub' : 'admin-badge--draft'}">${i.is_published ? 'Published' : 'Draft'}</span></td>
                    <td>${i.is_downloadable ? 'Yes' : 'No'}</td>
                    <td>${formatDate(i.updated_at)}</td>
                    <td style="display:flex;gap:0.35rem;">
                      <button type="button" class="glass-button btn-sm" data-edit="${i.id}">Edit</button>
                      ${canPublish ? `<button type="button" class="glass-button btn-sm" data-pub="${i.id}">${i.is_published ? 'Unpublish' : 'Publish'}</button>` : ''}
                      ${canDelete ? `<button type="button" class="glass-button btn-sm" style="color:#FF6B8B;" data-del="${i.id}">Delete</button>` : ''}
                    </td>
                  </tr>`).join('')}
                </tbody>
              </table></div>`
            : renderEmptyState(`No ${labels[type]} yet`, `Add a draft entry or upload packages in the Upload Centre.`)
        }`;

      mount.querySelector('[data-new]')?.addEventListener('click', () => { editing = null; showForm = true; load(); });
      mount.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => { editing = items.find((x) => x.id === b.dataset.edit); showForm = true; load(); }));
      mount.querySelectorAll('[data-pub]').forEach((b) => b.addEventListener('click', async () => {
        const src = items.find((x) => x.id === b.dataset.pub);
        await savePlatformContent({ content_type: type, is_published: !src.is_published }, src.id);
        showToast('Publication status updated');
        load();
      }));
      mount.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const ok = await confirmAction({ title: 'Delete item?', message: 'This permanently deletes the entry.', confirmLabel: 'Delete', danger: true });
        if (!ok) return;
        await deletePlatformContent(b.dataset.del, type);
        showToast('Deleted');
        load();
      }));
    } catch (err) {
      mount.innerHTML = renderErrorBanner(err.message);
    }
  }

  function drawForm() {
    const x = editing || {};
    const canPublish = can(adminUser.role, 'content.publish');
    mount.innerHTML = `
      <form class="glass-panel admin-form-grid" data-pform>
        <div class="span-all" style="display:flex;justify-content:space-between;align-items:center;">
          <h2 class="type-h2">${editing ? 'Edit' : 'New'} ${labels[type].replace(/s$/, '')}</h2>
          <button type="button" class="glass-button btn-sm" data-back>← Back</button>
        </div>
        <div class="field-group"><label class="field-label" for="pf-t">Title</label><input id="pf-t" class="glass-input" required value="${esc(x.title || '')}" /></div>
        <div class="field-group"><label class="field-label" for="pf-s">Slug</label><input id="pf-s" class="glass-input" required value="${esc(x.slug || '')}" /></div>
        <div class="field-group span-all"><label class="field-label" for="pf-sd">Short Description</label><input id="pf-sd" class="glass-input" value="${esc(x.short_description || '')}" /></div>
        <div class="field-group span-all"><label class="field-label" for="pf-d">Full Description</label><textarea id="pf-d" class="glass-input" rows="3">${esc(x.description || '')}</textarea></div>
        ${type === 'website' ? `<div class="field-group span-all"><label class="field-label" for="pf-url">Sandboxed Preview URL (optional)</label><input id="pf-url" type="url" class="glass-input" value="${esc(x.preview_url || '')}" /></div>` : ''}
        ${type === 'game' ? `<div class="field-group span-all"><label class="field-label" for="pf-inst">Game Instructions</label><textarea id="pf-inst" class="glass-input" rows="2">${esc(x.instructions || '')}</textarea></div>` : ''}
        <div class="field-group"><label class="field-label" for="pf-tech">Technologies</label><input id="pf-tech" class="glass-input" value="${esc((x.technologies || []).join(', '))}" /></div>
        <div class="field-group"><label class="field-label" for="pf-tags">Tags</label><input id="pf-tags" class="glass-input" value="${esc((x.tags || []).join(', '))}" /></div>
        <div class="field-group span-all" style="display:flex;gap:1.1rem;flex-wrap:wrap;">
          ${canPublish ? `<label class="admin-switch"><input id="pf-pub" type="checkbox" ${x.is_published ? 'checked' : ''} /> Published</label>` : ''}
          <label class="admin-switch"><input id="pf-feat" type="checkbox" ${x.is_featured ? 'checked' : ''} /> Featured</label>
          <label class="admin-switch"><input id="pf-dl" type="checkbox" ${x.is_downloadable ? 'checked' : ''} /> Downloadable</label>
        </div>
        <div class="span-all" style="display:flex;justify-content:flex-end;gap:0.65rem;">
          <button type="button" class="glass-button" data-back>Cancel</button>
          <button type="submit" class="glass-button glass-button--primary">Save</button>
        </div>
      </form>`;
    mount.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { showForm = false; load(); }));
    mount.querySelector('[data-pform]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await savePlatformContent({
          content_type: type,
          title: mount.querySelector('#pf-t').value.trim(),
          slug: slugify(mount.querySelector('#pf-s').value),
          short_description: mount.querySelector('#pf-sd').value.trim(),
          description: mount.querySelector('#pf-d').value.trim(),
          preview_url: mount.querySelector('#pf-url')?.value.trim() || null,
          instructions: mount.querySelector('#pf-inst')?.value.trim() || null,
          technologies: mount.querySelector('#pf-tech').value.split(',').map((v) => v.trim()).filter(Boolean),
          tags: mount.querySelector('#pf-tags').value.split(',').map((v) => v.trim()).filter(Boolean),
          is_published: canPublish ? Boolean(mount.querySelector('#pf-pub')?.checked) : false,
          is_featured: mount.querySelector('#pf-feat').checked,
          is_downloadable: mount.querySelector('#pf-dl').checked,
        }, editing?.id || null);
        showToast('Saved');
        showForm = false;
        load();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  load();
}

export async function renderFeaturedManager({ mount }) {
  try {
    const anims = await listAnimations();
    const published = anims.filter((a) => a.is_published && !a.is_archived);
    mount.innerHTML = `
      <div class="glass-panel">
        <span class="type-micro" style="color:#54D6E8;">Published Highlights Only</span>
        <p class="type-body-sm" style="margin-top:0.35rem;">Unpublished drafts can never be featured publicly.</p>
      </div>
      ${
        published.length
          ? `<div class="admin-table-wrap"><table class="admin-table">
              <thead><tr><th>Animation</th><th>Order</th><th>Featured</th><th>Action</th></tr></thead>
              <tbody>
                ${published.map((a) => `<tr>
                  <td><strong>${esc(a.title)}</strong></td>
                  <td>${a.sort_order}</td>
                  <td><span class="admin-badge ${a.is_featured ? 'admin-badge--pub' : 'admin-badge--draft'}">${a.is_featured ? 'Featured' : 'Standard'}</span></td>
                  <td><button type="button" class="glass-button btn-sm" data-ftoggle="${a.id}">${a.is_featured ? 'Unfeature' : 'Feature'}</button></td>
                </tr>`).join('')}
              </tbody>
            </table></div>`
          : renderEmptyState('No published animations', 'Publish an animation first to highlight it on the homepage or dashboard.')
      }`;
    mount.querySelectorAll('[data-ftoggle]').forEach((b) => b.addEventListener('click', async () => {
      const a = published.find((x) => x.id === b.dataset.ftoggle);
      await saveAnimation({ is_featured: !a.is_featured }, a.id);
      showToast('Featured state updated');
      renderFeaturedManager({ mount });
    }));
  } catch (err) {
    mount.innerHTML = renderErrorBanner(err.message);
  }
}
