/**
 * MODERATION.JS — Categories Manager, Comment Moderation & Visitor Activity
 */

import {
  listCategories,
  saveCategory,
  deleteCategory,
  listComments,
  moderateComment,
  deleteComment,
  listVisitorRestrictions,
  saveVisitorRestriction,
  deleteVisitorRestriction,
} from '../admin-api.js';
import { esc, formatDate, slugify, showToast, confirmAction, renderEmptyState, renderErrorBanner } from '../admin-ui.js';

export async function renderCategoriesManager({ mount }) {
  try {
    const cats = await listCategories();
    mount.innerHTML = `
      <form class="glass-panel admin-form-grid" data-cform>
        <div class="field-group"><label class="field-label" for="cm-n">Name</label><input id="cm-n" class="glass-input" required placeholder="Shaders" /></div>
        <div class="field-group"><label class="field-label" for="cm-s">Slug</label><input id="cm-s" class="glass-input" required placeholder="shaders" /></div>
        <div class="field-group span-all"><label class="field-label" for="cm-d">Description</label><input id="cm-d" class="glass-input" placeholder="Short category description" /></div>
        <div class="span-all" style="display:flex;justify-content:flex-end;"><button type="submit" class="glass-button glass-button--primary btn-sm">+ Create Category</button></div>
      </form>
      <div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>Order</th><th>Name</th><th>Slug</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${cats.map((c) => `<tr>
            <td>${c.sort_order}</td>
            <td><strong>${esc(c.name)}</strong><div class="type-caption">${esc(c.description || '')}</div></td>
            <td>${esc(c.slug)}</td>
            <td><span class="admin-badge ${c.is_active ? 'admin-badge--pub' : 'admin-badge--draft'}">${c.is_active ? 'Active' : 'Hidden'}</span></td>
            <td style="display:flex;gap:0.35rem;">
              <button type="button" class="glass-button btn-sm" data-toggle="${c.id}">${c.is_active ? 'Deactivate' : 'Activate'}</button>
              <button type="button" class="glass-button btn-sm" style="color:#FF6B8B;" data-del="${c.id}">Delete</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table></div>`;

    mount.querySelector('#cm-n')?.addEventListener('input', (e) => {
      mount.querySelector('#cm-s').value = slugify(e.target.value);
    });
    mount.querySelector('[data-cform]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await saveCategory({
          name: mount.querySelector('#cm-n').value.trim(),
          slug: slugify(mount.querySelector('#cm-s').value),
          description: mount.querySelector('#cm-d').value.trim(),
          is_active: true,
          sort_order: cats.length + 1,
        });
        showToast('Category added');
        renderCategoriesManager({ mount });
      } catch (err) { showToast(err.message, true); }
    });
    mount.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', async () => {
      const c = cats.find((x) => x.id === b.dataset.toggle);
      await saveCategory({ is_active: !c.is_active }, c.id);
      showToast('Category updated');
      renderCategoriesManager({ mount });
    }));
    mount.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      const ok = await confirmAction({ title: 'Delete category?', message: 'Ensure no content relies on this category before deleting.', confirmLabel: 'Delete', danger: true });
      if (!ok) return;
      try {
        await deleteCategory(b.dataset.del);
        showToast('Category deleted');
        renderCategoriesManager({ mount });
      } catch (err) { showToast(err.message, true); }
    }));
  } catch (err) {
    mount.innerHTML = renderErrorBanner(err.message);
  }
}

export async function renderCommentsModeration({ mount }) {
  let filter = 'pending';

  async function load() {
    try {
      const list = await listComments(filter);
      mount.innerHTML = `
        <div class="s4-cat-ribbon">
          ${['pending', 'approved', 'rejected', 'all'].map((s) => `<button type="button" class="s4-cat-pill ${s === filter ? 'is-active' : ''}" data-cfilt="${s}">${s.toUpperCase()}</button>`).join('')}
        </div>
        ${
          list.length
            ? `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Animation</th><th>Display Name</th><th>Comment</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
                <tbody>
                  ${list.map((c) => `<tr>
                    <td>${esc(c.animations?.title || '—')}</td>
                    <td><strong>${esc(c.display_name)}</strong></td>
                    <td style="max-width:340px;">${esc(c.comment_text)}</td>
                    <td><span class="admin-badge ${c.moderation_status === 'approved' ? 'admin-badge--pub' : c.moderation_status === 'rejected' ? 'admin-badge--rej' : 'admin-badge--draft'}">${esc(c.moderation_status)}</span></td>
                    <td>${formatDate(c.created_at)}</td>
                    <td style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <button type="button" class="glass-button btn-sm" data-mod="approved" data-id="${c.id}">Approve</button>
                      <button type="button" class="glass-button btn-sm" data-mod="rejected" data-id="${c.id}">Reject</button>
                      <button type="button" class="glass-button btn-sm" style="color:#FF6B8B;" data-cdel="${c.id}">Delete</button>
                    </td>
                  </tr>`).join('')}
                </tbody>
              </table></div>`
            : renderEmptyState(`No ${filter} comments`, 'Public visitor comments appear here for review before going live.')
        }`;

      mount.querySelectorAll('[data-cfilt]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.cfilt; load(); }));
      mount.querySelectorAll('[data-mod]').forEach((b) => b.addEventListener('click', async () => {
        await moderateComment(b.dataset.id, b.dataset.mod);
        showToast(`Comment marked ${b.dataset.mod}`);
        load();
      }));
      mount.querySelectorAll('[data-cdel]').forEach((b) => b.addEventListener('click', async () => {
        const ok = await confirmAction({ title: 'Delete comment?', message: 'Permanently remove this comment record.', confirmLabel: 'Delete', danger: true });
        if (!ok) return;
        await deleteComment(b.dataset.cdel);
        showToast('Comment deleted');
        load();
      }));
    } catch (err) {
      mount.innerHTML = renderErrorBanner(err.message);
    }
  }

  load();
}

export async function renderVisitorActivity({ mount }) {
  try {
    const restrictions = await listVisitorRestrictions();
    mount.innerHTML = `
      <div class="glass-panel">
        <span class="type-micro" style="color:#54D6E8;">Anonymous Safety Controls</span>
        <p class="type-body-sm" style="margin-top:0.3rem;">There are no public user accounts. Anonymous browser identifiers are only approximate and cannot uniquely identify a real person.</p>
      </div>
      <form class="glass-panel admin-form-grid" data-vform>
        <div class="field-group"><label class="field-label" for="vr-id">Anonymous Visitor ID</label><input id="vr-id" class="glass-input" required minlength="8" placeholder="v_abc123..." /></div>
        <div class="field-group"><label class="field-label" for="vr-st">Action</label>
          <select id="vr-st" class="s4-select" style="width:100%;"><option value="flagged">Flag Suspicious</option><option value="restricted">Restrict Submissions</option></select>
        </div>
        <div class="field-group span-all"><label class="field-label" for="vr-r">Reason</label><input id="vr-r" class="glass-input" placeholder="Repeated spam submissions" /></div>
        <div class="span-all" style="display:flex;justify-content:flex-end;"><button type="submit" class="glass-button glass-button--primary btn-sm">Save Restriction</button></div>
      </form>
      ${
        restrictions.length
          ? `<div class="admin-table-wrap"><table class="admin-table">
              <thead><tr><th>Visitor ID</th><th>Status</th><th>Reason</th><th>Updated</th><th>Action</th></tr></thead>
              <tbody>
                ${restrictions.map((r) => `<tr>
                  <td class="type-mono">${esc(r.visitor_id)}</td>
                  <td><span class="admin-badge ${r.status === 'restricted' ? 'admin-badge--rej' : 'admin-badge--draft'}">${esc(r.status)}</span></td>
                  <td>${esc(r.reason)}</td>
                  <td>${formatDate(r.updated_at)}</td>
                  <td><button type="button" class="glass-button btn-sm" data-rm="${r.id}">Remove</button></td>
                </tr>`).join('')}
              </tbody>
            </table></div>`
          : renderEmptyState('No flagged visitors', 'Suspicious anonymous identifiers you flag will appear here.')
      }`;

    mount.querySelector('[data-vform]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await saveVisitorRestriction(mount.querySelector('#vr-id').value.trim(), mount.querySelector('#vr-st').value, mount.querySelector('#vr-r').value.trim());
        showToast('Restriction saved');
        renderVisitorActivity({ mount });
      } catch (err) { showToast(err.message, true); }
    });
    mount.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', async () => {
      await deleteVisitorRestriction(b.dataset.rm);
      showToast('Restriction removed');
      renderVisitorActivity({ mount });
    }));
  } catch (err) {
    mount.innerHTML = renderErrorBanner(err.message);
  }
}
