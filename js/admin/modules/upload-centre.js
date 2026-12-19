/**
 * UPLOAD-CENTRE.JS — Complete Multi-File Drag-and-Drop Upload Centre
 * Validates MIME + extension + size + count + filename, uploads via XHR with
 * live progress %, cancel, retry, remove, and orphan cleanup guidance.
 */

import { UPLOAD_PROFILES } from '../admin-config.js';
import { uploadFileWithProgress, registerStorageAsset, deleteStorageObject } from '../admin-api.js';
import { esc, formatBytes, sanitizeFilename, showToast } from '../admin-ui.js';

export function renderUploadCentre({ mount, navigate }) {
  let activeProfileKey = 'animations';
  const queue = [];

  function validateFile(file, profile) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!profile.extensions.includes(ext)) {
      return `Unsupported extension (.${ext}). Allowed: ${profile.extensions.join(', ')}`;
    }
    if (file.type && !profile.mimes.includes(file.type)) {
      return `MIME type "${file.type}" is not permitted for ${profile.label}.`;
    }
    const maxBytes = profile.maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      return `File exceeds ${profile.maxSizeMb} MB limit (${formatBytes(file.size)}).`;
    }
    return null;
  }

  function addFiles(fileList) {
    const profile = UPLOAD_PROFILES[activeProfileKey];
    const incoming = Array.from(fileList || []);
    if (queue.length + incoming.length > profile.maxFiles) {
      showToast(`Maximum ${profile.maxFiles} files per batch.`, true);
      return;
    }
    incoming.forEach((file) => {
      const error = validateFile(file, profile);
      queue.push({
        uid: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        profileKey: activeProfileKey,
        bucket: /^(png|jpe?g|webp|gif)$/i.test(file.name.split('.').pop() || '')
          ? profile.previewBucket
          : profile.bucket,
        status: error ? 'invalid' : 'ready',
        error,
        progress: 0,
        abortRef: {},
        uploadedPath: null,
      });
    });
    drawQueue();
  }

  async function startUploadItem(item) {
    if (item.status === 'invalid' || item.status === 'uploading' || item.status === 'done') return;
    item.status = 'uploading';
    item.error = null;
    item.progress = 0;
    drawQueue();

    const safeName = sanitizeFilename(item.file.name);
    const objectPath = `${item.profileKey}/${Date.now()}-${safeName}`;

    try {
      const res = await uploadFileWithProgress(item.bucket, objectPath, item.file, {
        onProgress: (pct) => {
          item.progress = pct;
          const bar = mount.querySelector(`[data-bar="${item.uid}"]`);
          const pctEl = mount.querySelector(`[data-pct="${item.uid}"]`);
          if (bar) bar.style.width = `${pct}%`;
          if (pctEl) pctEl.textContent = `${pct}%`;
        },
        onAbortRef: item.abortRef,
      });

      // Register metadata record in database (cleanup orphaned file if DB write fails)
      try {
        await registerStorageAsset({
          bucket_id: res.bucket,
          object_path: res.path,
          filename: item.file.name,
          mime_type: item.file.type || 'application/octet-stream',
          size_bytes: res.size,
          content_kind: item.profileKey,
        });
      } catch (metaErr) {
        await deleteStorageObject(res.bucket, res.path).catch(() => {});
        throw new Error(`Metadata save failed (file rolled back): ${metaErr.message}`);
      }

      item.status = 'done';
      item.uploadedPath = `${res.bucket}/${res.path}`;
      item.progress = 100;
      showToast(`Uploaded ${item.file.name}`);
    } catch (err) {
      item.status = 'failed';
      item.error = err.message || 'Upload failed.';
      showToast(item.error, true);
    }
    drawQueue();
  }

  function draw() {
    const profile = UPLOAD_PROFILES[activeProfileKey];
    mount.innerHTML = `
      <div class="glass-panel" style="display:flex;flex-direction:column;gap:1.1rem;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
          <div>
            <span class="type-micro" style="color:#54D6E8;">Step 1 — Select Upload Category</span>
            <h2 class="type-h2" style="margin-top:0.2rem;">Central Upload Centre</h2>
          </div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <button type="button" class="glass-button btn-sm" data-goto-editor>Open Content Editor →</button>
          </div>
        </div>

        <div class="s4-cat-ribbon" role="tablist">
          ${Object.entries(UPLOAD_PROFILES)
            .map(
              ([key, p]) => `<button type="button" class="s4-cat-pill ${key === activeProfileKey ? 'is-active' : ''}" data-prof="${key}">${esc(p.label)}</button>`
            )
            .join('')}
        </div>

        <div class="adm-dropzone" data-dropzone tabindex="0" role="button" aria-label="Drop files here or press Enter to browse">
          <p class="type-h3">Drop ${esc(profile.label)} files here</p>
          <p class="type-body-sm" style="margin-top:0.35rem;">
            Allowed: ${esc(profile.extensions.join(', '))} · Max ${profile.maxSizeMb} MB · Up to ${profile.maxFiles} files
          </p>
          <div style="margin-top:1.1rem;">
            <label class="glass-button glass-button--primary btn-sm" style="cursor:pointer;">
              Browse Files
              <input type="file" multiple hidden accept="${profile.extensions.map((e) => '.' + e).join(',')}" data-file-input />
            </label>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.65rem;">
          <span class="type-caption" data-queue-summary>0 files queued</span>
          <div style="display:flex;gap:0.5rem;">
            <button type="button" class="glass-button btn-sm" data-clear-queue>Clear Completed</button>
            <button type="button" class="glass-button glass-button--primary btn-sm" data-upload-all>Upload All Ready</button>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:0.65rem;" data-queue-list></div>
      </div>`;

    mount.querySelectorAll('[data-prof]').forEach((b) => {
      b.addEventListener('click', () => {
        activeProfileKey = b.dataset.prof;
        draw();
      });
    });

    const dz = mount.querySelector('[data-dropzone]');
    const fi = mount.querySelector('[data-file-input]');
    dz?.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('is-dragover'); });
    dz?.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
    dz?.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('is-dragover');
      addFiles(e.dataTransfer.files);
    });
    fi?.addEventListener('change', () => {
      addFiles(fi.files);
      fi.value = '';
    });

    mount.querySelector('[data-upload-all]')?.addEventListener('click', () => {
      queue.filter((q) => q.status === 'ready').forEach(startUploadItem);
    });
    mount.querySelector('[data-clear-queue]')?.addEventListener('click', () => {
      for (let i = queue.length - 1; i >= 0; i--) {
        if (queue[i].status === 'done') queue.splice(i, 1);
      }
      drawQueue();
    });
    mount.querySelector('[data-goto-editor]')?.addEventListener('click', () => {
      const target = activeProfileKey === 'media' ? 'storage' : activeProfileKey;
      navigate(target);
    });

    drawQueue();
  }

  function drawQueue() {
    const listEl = mount.querySelector('[data-queue-list]');
    const summaryEl = mount.querySelector('[data-queue-summary]');
    if (!listEl) return;
    if (summaryEl) summaryEl.textContent = `${queue.length} file${queue.length === 1 ? '' : 's'} queued`;
    if (!queue.length) {
      listEl.innerHTML = `<p class="type-caption" style="text-align:center;padding:1rem;">No files selected yet.</p>`;
      return;
    }

    listEl.innerHTML = queue
      .map(
        (item) => `
        <div class="adm-upload-item">
          <div style="min-width:0;">
            <strong class="type-body-sm text-primary">${esc(item.file.name)}</strong>
            <div class="type-caption">${formatBytes(item.file.size)} · bucket: ${esc(item.bucket)} · ${item.status.toUpperCase()}</div>
            ${item.error ? `<div class="type-caption" style="color:#FF6B8B;margin-top:0.2rem;">${esc(item.error)}</div>` : ''}
            ${item.uploadedPath ? `<div class="type-caption" style="color:#54D6E8;margin-top:0.2rem;">Stored at: ${esc(item.uploadedPath)}</div>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:0.4rem;">
            <span class="type-mono" data-pct="${item.uid}">${item.progress}%</span>
            ${item.status === 'ready' || item.status === 'failed' ? `<button type="button" class="glass-button btn-sm" data-start="${item.uid}">${item.status === 'failed' ? 'Retry' : 'Upload'}</button>` : ''}
            ${item.status === 'uploading' ? `<button type="button" class="glass-button btn-sm" data-cancel="${item.uid}">Cancel</button>` : ''}
            <button type="button" class="glass-button btn-sm" data-remove="${item.uid}" ${item.status === 'uploading' ? 'disabled' : ''}>Remove</button>
          </div>
          <div class="adm-progress-track">
            <div class="adm-progress-bar" data-bar="${item.uid}" style="width:${item.progress}%;${item.status === 'invalid' || item.status === 'failed' ? 'background:#FF6B8B;' : ''}"></div>
          </div>
        </div>`
      )
      .join('');

    listEl.querySelectorAll('[data-start]').forEach((b) => {
      b.addEventListener('click', () => {
        const found = queue.find((q) => q.uid === b.dataset.start);
        if (found) startUploadItem(found);
      });
    });
    listEl.querySelectorAll('[data-cancel]').forEach((b) => {
      b.addEventListener('click', () => {
        const found = queue.find((q) => q.uid === b.dataset.cancel);
        found?.abortRef?.abort?.();
      });
    });
    listEl.querySelectorAll('[data-remove]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = queue.findIndex((q) => q.uid === b.dataset.remove);
        if (idx >= 0) queue.splice(idx, 1);
        drawQueue();
      });
    });
  }

  draw();
}
