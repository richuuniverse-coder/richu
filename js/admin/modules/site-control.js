/**
 * SITE-CONTROL.JS — Homepage Editor, Downloads, Storage Manager, Website Settings,
 * Administrator Management, Audit Logs & Backup/Restore.
 */

import {
  listHomepageContent,
  saveHomepageContent,
  listAnimations,
  saveAnimation,
  listStorageAssets,
  deleteStorageObject,
  removeStorageAssetRecord,
  listSiteSettings,
  saveSiteSetting,
  listAdmins,
  updateAdminProfile,
  listAuditLogs,
  exportFullBackup,
} from '../admin-api.js';
import { esc, formatBytes, formatDate, showToast, confirmAction, renderEmptyState, renderErrorBanner } from '../admin-ui.js';

export async function renderHomepageEditor({ mount }) {
  try {
    const sections = await listHomepageContent();
    mount.innerHTML = sections
      .map(
        (s) => `
      <form class="glass-panel" style="display:flex;flex-direction:column;gap:0.85rem;" data-hp-form="${esc(s.key)}">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 class="type-h3">${esc(s.section_name)}</h2>
          <span class="admin-badge ${s.is_published ? 'admin-badge--pub' : 'admin-badge--draft'}">${s.is_published ? 'Published' : 'Draft'}</span>
        </div>
        ${Object.entries(s.draft_data || {})
          .map(
            ([k, v]) => `
          <div class="field-group">
            <label class="field-label">${esc(k)}</label>
            <input type="text" class="glass-input" name="${esc(k)}" value="${esc(v)}" />
          </div>`
          )
          .join('')}
        <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
          <button type="button" class="glass-button btn-sm" data-save-draft="${esc(s.key)}">Save Draft</button>
          <button type="submit" class="glass-button glass-button--primary btn-sm">Publish Section</button>
        </div>
      </form>`
      )
      .join('');

    mount.querySelectorAll('[data-hp-form]').forEach((form) => {
      const key = form.dataset.hpForm;
      const collect = () => {
        const obj = {};
        new FormData(form).forEach((val, k) => (obj[k] = String(val).trim()));
        return obj;
      };
      form.querySelector('[data-save-draft]')?.addEventListener('click', async () => {
        await saveHomepageContent(key, collect(), false);
        showToast('Draft saved');
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveHomepageContent(key, collect(), true);
        showToast('Homepage section published');
        renderHomepageEditor({ mount });
      });
    });
  } catch (err) {
    mount.innerHTML = renderErrorBanner(err.message);
  }
}

export async function renderDownloadsManager({ mount }) {
  try {
    const anims = await listAnimations();
    mount.innerHTML = `
      <div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>Animation</th><th>Downloadable</th><th>Count</th><th>Package Path</th><th>Action</th></tr></thead>
        <tbody>
          ${anims.map((a) => `<tr>
            <td><strong>${esc(a.title)}</strong></td>
            <td><span class="admin-badge ${a.is_downloadable ? 'admin-badge--pub' : 'admin-badge--draft'}">${a.is_downloadable ? 'Enabled' : 'Disabled'}</span></td>
            <td>${a.download_count || 0}</td>
            <td class="type-mono" style="font-size:0.75rem;">${esc(a.download_path || 'None uploaded')}</td>
            <td><button type="button" class="glass-button btn-sm" data-dl-toggle="${a.id}">${a.is_downloadable ? 'Disable' : 'Enable'}</button></td>
          </tr>`).join('')}
        </tbody>
      </table></div>`;
    mount.querySelectorAll('[data-dl-toggle]').forEach((b) => b.addEventListener('click', async () => {
      const a = anims.find((x) => x.id === b.dataset.dlToggle);
      await saveAnimation({ is_downloadable: !a.is_downloadable }, a.id);
      showToast('Download setting updated');
      renderDownloadsManager({ mount });
    }));
  } catch (err) {
    mount.innerHTML = renderErrorBanner(err.message);
  }
}

export async function renderStorageManager({ mount }) {
  try {
    const assets = await listStorageAssets();
    const totalBytes = assets.reduce((s, x) => s + (Number(x.size_bytes) || 0), 0);
    mount.innerHTML = `
      <div class="glass-panel" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
        <div><span class="type-micro" style="color:#54D6E8;">Tracked Storage Usage</span><p class="type-h2">${formatBytes(totalBytes)}</p></div>
        <span class="type-caption">${assets.length} registered asset${assets.length === 1 ? '' : 's'}</span>
      </div>
      ${
        assets.length
          ? `<div class="admin-table-wrap"><table class="admin-table">
              <thead><tr><th>File</th><th>Bucket</th><th>Size</th><th>Date</th><th>Action</th></tr></thead>
              <tbody>
                ${assets.map((f) => `<tr>
                  <td><strong>${esc(f.filename)}</strong><div class="type-caption type-mono">${esc(f.object_path)}</div></td>
                  <td>${esc(f.bucket_id)}</td>
                  <td>${formatBytes(f.size_bytes)}</td>
                  <td>${formatDate(f.created_at)}</td>
                  <td><button type="button" class="glass-button btn-sm" style="color:#FF6B8B;" data-sdel="${f.id}">Delete</button></td>
                </tr>`).join('')}
              </tbody>
            </table></div>`
          : renderEmptyState('No assets uploaded yet', 'Use the Upload Centre to push media, ZIPs, or 3D models to Supabase Storage.')
      }`;

    mount.querySelectorAll('[data-sdel]').forEach((b) => b.addEventListener('click', async () => {
      const f = assets.find((x) => x.id === b.dataset.sdel);
      if (!f) return;
      const ok = await confirmAction({
        title: 'Delete stored file?',
        message: `Remove "${f.filename}" from bucket "${f.bucket_id}". Confirm no published item references it.`,
        confirmLabel: 'Delete File',
        danger: true,
      });
      if (!ok) return;
      try {
        await deleteStorageObject(f.bucket_id, f.object_path);
        await removeStorageAssetRecord(f.id);
        showToast('File deleted from storage');
        renderStorageManager({ mount });
      } catch (err) { showToast(err.message, true); }
    }));
  } catch (err) {
    mount.innerHTML = renderErrorBanner(err.message);
  }
}

export async function renderWebsiteSettings({ mount }) {
  try {
    const settings = await listSiteSettings();
    mount.innerHTML = settings
      .map(
        (s) => `
      <form class="glass-panel" style="display:flex;flex-direction:column;gap:0.8rem;" data-set-form="${esc(s.key)}">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 class="type-h3" style="text-transform:capitalize;">${esc(s.category)} Settings</h2>
          <span class="admin-badge ${s.is_public ? 'admin-badge--pub' : 'admin-badge--draft'}">${s.is_public ? 'Public' : 'Private'}</span>
        </div>
        <textarea class="glass-input type-mono" rows="4" name="json">${esc(JSON.stringify(s.value_json, null, 2))}</textarea>
        <div style="display:flex;justify-content:flex-end;">
          <button type="submit" class="glass-button glass-button--primary btn-sm">Save ${esc(s.category)}</button>
        </div>
      </form>`
      )
      .join('');
    mount.querySelectorAll('[data-set-form]').forEach((f) => {
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const parsed = JSON.parse(f.querySelector('textarea').value);
          await saveSiteSetting(f.dataset.setForm, parsed);
          showToast('Settings updated');
        } catch {
          showToast('Invalid JSON syntax', true);
        }
      });
    });
  } catch (err) {
    mount.innerHTML = renderErrorBanner(err.message);
  }
}

export async function renderAdminManagement({ mount }) {
  try {
    const admins = await listAdmins();
    mount.innerHTML = `
      <div class="glass-panel">
        <span class="type-micro" style="color:#54D6E8;">Owner-Only Provisioning</span>
        <p class="type-body-sm" style="margin-top:0.35rem;">New Supabase Auth administrator users must be created inside the Supabase Dashboard and linked in SQL. Owner records are protected from accidental removal.</p>
      </div>
      <div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>User ID</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          ${admins.map((a) => `<tr>
            <td class="type-mono" style="font-size:0.78rem;">${esc(a.user_id)}</td>
            <td><strong>${esc(a.role)}</strong></td>
            <td><span class="admin-badge ${a.is_active ? 'admin-badge--pub' : 'admin-badge--rej'}">${a.is_active ? 'Active' : 'Disabled'}</span></td>
            <td>
              ${
                a.role === 'owner'
                  ? '<span class="type-caption">Protected Owner</span>'
                  : `<button type="button" class="glass-button btn-sm" data-atoggle="${a.user_id}">${a.is_active ? 'Deactivate' : 'Activate'}</button>`
              }
            </td>
          </tr>`).join('')}
        </tbody>
      </table></div>`;
    mount.querySelectorAll('[data-atoggle]').forEach((b) => b.addEventListener('click', async () => {
      const a = admins.find((x) => x.user_id === b.dataset.atoggle);
      const ok = await confirmAction({
        title: a.is_active ? 'Deactivate administrator?' : 'Activate administrator?',
        message: `Update access for ${a.user_id}.`,
        confirmLabel: 'Confirm',
        danger: a.is_active,
      });
      if (!ok) return;
      await updateAdminProfile(a.user_id, { is_active: !a.is_active });
      showToast('Admin access updated');
      renderAdminManagement({ mount });
    }));
  } catch (err) {
    mount.innerHTML = renderErrorBanner(`Owner permission required or unavailable: ${err.message}`);
  }
}

export async function renderAuditLogs({ mount }) {
  try {
    const logs = await listAuditLogs(80);
    mount.innerHTML = logs.length
      ? `<div class="admin-table-wrap"><table class="admin-table">
          <thead><tr><th>Date</th><th>Action</th><th>Resource</th><th>Actor</th></tr></thead>
          <tbody>
            ${logs.map((l) => `<tr>
              <td>${formatDate(l.created_at)}</td>
              <td><strong>${esc(l.action)}</strong></td>
              <td>${esc(l.resource_type)} ${l.resource_id ? `<span class="type-caption">${esc(l.resource_id.slice(0, 14))}</span>` : ''}</td>
              <td class="type-mono" style="font-size:0.74rem;">${esc((l.actor_id || 'system').slice(0, 12))}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>`
      : renderEmptyState('No audit logs recorded', 'Administrative actions are logged immutably here.');
  } catch (err) {
    mount.innerHTML = renderErrorBanner(err.message);
  }
}

export function renderBackupRestore({ mount }) {
  mount.innerHTML = `
    <div class="glass-panel" style="display:flex;flex-direction:column;gap:0.9rem;">
      <span class="type-micro" style="color:#54D6E8;">Database Metadata Only</span>
      <h2 class="type-h2">Backup &amp; Restore</h2>
      <p class="type-body-sm">
        Exporting creates a JSON snapshot of categories, animations, platform content, homepage drafts, site settings, and moderation records.
        <strong>Note:</strong> Binary files inside Supabase Storage buckets are NOT included inside JSON exports — back up Storage buckets separately.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:0.75rem;margin-top:0.35rem;">
        <button type="button" class="glass-button glass-button--primary" data-exp>Export Metadata Backup (.json)</button>
        <label class="glass-button" style="cursor:pointer;">
          Preview Import File
          <input type="file" accept="application/json" hidden data-imp />
        </label>
      </div>
      <div data-imp-preview style="margin-top:0.5rem;"></div>
    </div>`;

  mount.querySelector('[data-exp]')?.addEventListener('click', async () => {
    try {
      const snap = await exportFullBackup();
      const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `richu-universe-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup exported');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  mount.querySelector('[data-imp]')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    const preview = mount.querySelector('[data-imp-preview]');
    if (!file || !preview) return;
    try {
      const parsed = JSON.parse(await file.text());
      const counts = parsed?.data
        ? Object.entries(parsed.data).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.length : 0}`).join(' · ')
        : 'Unknown schema';
      preview.innerHTML = `<div class="s4-setup-banner"><span><strong>Backup Preview (${esc(parsed.version || 'v1')}):</strong> ${esc(counts)}. Automatic production overwrite is disabled for safety; apply records selectively via SQL or API.</span></div>`;
    } catch {
      preview.innerHTML = renderErrorBanner('Invalid JSON backup file.');
    }
  });
}
