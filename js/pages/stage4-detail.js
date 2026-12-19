/**
 * STAGE4-DETAIL.JS — Dedicated Animation Detail Page (/animations/:slug)
 * Features: Breadcrumb, Isolated Preview Engine (Play/Pause/Restart/Fullscreen),
 * Source Code Viewer, Download State Machine, Anonymous Likes, Stage 03 Favorites,
 * Moderated Anonymous Comments, and Related Animations ("YOU MAY ALSO LIKE").
 */

import { initTheme } from '../theme.js';
import {
  fetchAnimationBySlug,
  toggleAnimationLike,
  fetchApprovedComments,
  submitPublicComment,
  prepareAnimationDownload,
} from '../services/animation-service.js';
import { isFavorite, toggleFavorite, recordRecentlyViewed } from '../store/local-store.js';
import { mountPreviewEngine, observeStage4Previews } from '../components/preview-engine.js';
import { mountCodeViewer } from '../components/code-viewer.js';

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveSlug() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('slug')) return params.get('slug');
  if (params.get('id')) return params.get('id');
  const match = window.location.pathname.match(/^\/animations\/([^/]+)\/?$/);
  if (match && match[1] && !match[1].endsWith('.html')) return decodeURIComponent(match[1]);
  return null;
}

async function initDetail() {
  initTheme();
  const main = document.querySelector('[data-detail-root]');
  const banner = document.querySelector('[data-setup-banner]');
  const toastEl = document.querySelector('[data-s4-toast]');
  const toastText = document.querySelector('[data-s4-toast-text]');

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

  const slug = resolveSlug();
  if (!slug) {
    main.innerHTML = `
      <div class="empty-state">
        <span class="type-micro">Invalid URL</span>
        <h1 class="type-h2">No animation selected</h1>
        <p class="type-body-sm">Browse the library to open a live experiment.</p>
        <a href="/animations/" class="glass-button glass-button--primary">Back to Animations</a>
      </div>`;
    return;
  }

  try {
    const { item, related, fallbackMode } = await fetchAnimationBySlug(slug);
    if (fallbackMode && banner) banner.hidden = false;

    if (!item) {
      main.innerHTML = `
        <div class="empty-state">
          <span class="type-micro">404</span>
          <h1 class="type-h2">Animation not found</h1>
          <p class="type-body-sm">This animation may have been unpublished, removed, or the link is invalid.</p>
          <a href="/animations/" class="glass-button glass-button--primary">Browse Library</a>
        </div>`;
      return;
    }

    document.title = `${item.title} — RICHU UNIVERSE`;
    recordRecentlyViewed(item.id);
    const fav = isFavorite(item.id);

    main.innerHTML = `
      <nav class="s4-breadcrumb" aria-label="Breadcrumb">
        <a href="/explore/">Home</a><span>/</span>
        <a href="/animations/">Animations</a><span>/</span>
        <a href="/animations/?category=${encodeURIComponent(item.category_slug)}">${escapeHtml(item.category_name)}</a><span>/</span>
        <span class="text-primary">${escapeHtml(item.title)}</span>
      </nav>

      <div class="s4-detail-layout">
        <!-- Main Preview Area -->
        <div class="s4-stage-wrap">
          <div class="s4-stage" data-detail-stage></div>
          <div class="s4-stage-controls">
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
              <button type="button" class="glass-button btn-sm" data-play-toggle>Pause</button>
              <button type="button" class="glass-button btn-sm" data-restart>Restart</button>
              <button type="button" class="glass-button btn-sm" data-fullscreen>Fullscreen</button>
            </div>
            <span class="type-micro">Isolated Sandbox Preview</span>
          </div>
        </div>

        <!-- Metadata & Actions -->
        <aside class="glass-panel" style="display:flex;flex-direction:column;gap:1.1rem;" data-spotlight>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
            <span class="type-micro text-accent">${escapeHtml(item.category_name)}</span>
            ${item.is_featured ? '<span class="new-badge" style="position:static;">Featured</span>' : ''}
          </div>
          <h1 class="type-h1" style="line-height:1.12;font-size:clamp(1.55rem,1.2rem + 1.1vw,2.2rem);">${escapeHtml(item.title)}</h1>
          <p class="type-body">${escapeHtml(item.description)}</p>
          <div class="tag-row">
            ${item.technologies.map((t) => `<a class="tag-pill" href="/animations/?tech=${encodeURIComponent(t)}">${escapeHtml(t)}</a>`).join('')}
            ${item.tags.filter((t) => !item.technologies.includes(t)).map((t) => `<span class="tag-pill">${escapeHtml(t)}</span>`).join('')}
          </div>

          <div class="s4-meta-grid">
            <div class="s4-meta-tile"><span class="type-micro">Published</span><p class="type-body-sm text-primary">${escapeHtml(item.published_at?.slice(0, 10) || '—')}</p></div>
            <div class="s4-meta-tile"><span class="type-micro">Updated</span><p class="type-body-sm text-primary">${escapeHtml(item.updated_at?.slice(0, 10) || '—')}</p></div>
            <div class="s4-meta-tile"><span class="type-micro">Preview Type</span><p class="type-body-sm text-primary" style="text-transform:uppercase;">${escapeHtml(item.preview_type)}</p></div>
            <div class="s4-meta-tile"><span class="type-micro">Downloads</span><p class="type-body-sm text-primary" data-dl-count>${item.download_count}</p></div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:0.6rem;padding-top:0.5rem;border-top:1px solid var(--hairline);">
            <button type="button" class="like-btn ${item.viewer_liked ? 'is-liked' : ''}" data-detail-like aria-pressed="${item.viewer_liked}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>
              <span data-like-num>${item.like_count}</span>
            </button>
            <button type="button" class="glass-button btn-sm" data-detail-fav aria-pressed="${fav}">${fav ? 'Saved ★' : 'Favorite'}</button>
            <button type="button" class="glass-button glass-button--primary btn-sm" style="margin-left:auto;" data-download-btn ${item.is_downloadable ? '' : 'disabled'}>
              ${item.is_downloadable ? 'Download' : 'Download Unavailable'}
            </button>
          </div>
          <p class="type-caption" data-download-status aria-live="polite" hidden></p>
        </aside>
      </div>

      <!-- Source Code Viewer -->
      <section aria-label="Source code">
        <div style="margin-bottom:0.85rem;">
          <span class="type-micro text-accent">Inspect Source</span>
          <h2 class="type-h2" style="margin-top:0.2rem;">Source Code</h2>
        </div>
        <div data-code-mount></div>
      </section>

      <!-- Anonymous Moderated Comments -->
      <section class="glass-panel" style="display:flex;flex-direction:column;gap:1.25rem;" aria-labelledby="comments-heading">
        <div>
          <span class="type-micro text-accent">Community Feedback · No Account Needed</span>
          <h2 id="comments-heading" class="type-h2" style="margin-top:0.2rem;">Comments</h2>
          <p class="type-body-sm">New comments enter a moderation queue and appear publicly after administrator approval.</p>
        </div>

        <form style="display:flex;flex-direction:column;gap:0.85rem;max-width:640px;" data-comment-form>
          <input type="text" name="website" class="s4-honeypot" tabindex="-1" autocomplete="off" aria-hidden="true" />
          <div class="field-group">
            <label class="field-label" for="c-name">Display Name <span class="type-caption">(optional — leave blank to post as Anonymous)</span></label>
            <input id="c-name" type="text" class="glass-input" maxlength="48" placeholder="Anonymous" autocomplete="off" />
          </div>
          <div class="field-group">
            <label class="field-label" for="c-text">Comment</label>
            <textarea id="c-text" class="glass-input" rows="3" required minlength="4" maxlength="800" placeholder="Share what inspired you about this motion study..." style="resize:vertical;"></textarea>
          </div>
          <div style="display:flex;align-items:center;gap:0.85rem;flex-wrap:wrap;">
            <button type="submit" class="glass-button glass-button--primary btn-sm" data-comment-submit>Post Comment</button>
            <span class="type-caption" data-comment-feedback aria-live="polite"></span>
          </div>
        </form>

        <div class="s4-comments-list" data-comments-list></div>
      </section>

      <!-- Related Animations -->
      ${related.length ? `
      <section aria-labelledby="related-heading">
        <div style="margin-bottom:1rem;">
          <span class="type-micro text-accent">Discover More</span>
          <h2 id="related-heading" class="type-h2" style="margin-top:0.2rem;">YOU MAY ALSO LIKE</h2>
        </div>
        <div class="s4-grid" data-related-grid>
          ${related
            .map(
              (r) => `
              <article class="s4-card">
                <div class="s4-card__media" data-s4-preview="${escapeHtml(r.id)}"></div>
                <div class="s4-card__body">
                  <span class="type-micro text-accent">${escapeHtml(r.category_name)}</span>
                  <h3 class="type-h3"><a href="/animations/detail.html?slug=${encodeURIComponent(r.slug)}">${escapeHtml(r.title)}</a></h3>
                  <p class="type-body-sm">${escapeHtml(r.short_description)}</p>
                  <div class="s4-card__footer">
                    <span class="type-caption">♥ ${r.like_count}</span>
                    <a href="/animations/detail.html?slug=${encodeURIComponent(r.slug)}" class="glass-button btn-sm">View →</a>
                  </div>
                </div>
              </article>`
            )
            .join('')}
        </div>
      </section>` : ''}
    `;

    // Mount preview engine
    const stageCtrl = mountPreviewEngine(main.querySelector('[data-detail-stage]'), item, { autoplay: true });
    const playBtn = main.querySelector('[data-play-toggle]');
    playBtn?.addEventListener('click', () => {
      if (stageCtrl.isPaused()) {
        stageCtrl.play();
        playBtn.textContent = 'Pause';
      } else {
        stageCtrl.pause();
        playBtn.textContent = 'Play';
      }
    });
    main.querySelector('[data-restart]')?.addEventListener('click', () => {
      stageCtrl.restart();
      if (playBtn) playBtn.textContent = 'Pause';
    });
    main.querySelector('[data-fullscreen]')?.addEventListener('click', () => stageCtrl.toggleFullscreen());

    // Mount source code viewer
    mountCodeViewer(main.querySelector('[data-code-mount]'), item, { onToast: showToast });

    // Like & Favorite
    const likeBtn = main.querySelector('[data-detail-like]');
    likeBtn?.addEventListener('click', async () => {
      likeBtn.disabled = true;
      try {
        const res = await toggleAnimationLike(item.id);
        likeBtn.classList.toggle('is-liked', res.liked);
        likeBtn.setAttribute('aria-pressed', String(res.liked));
        likeBtn.querySelector('[data-like-num]').textContent = String(res.like_count);
        showToast(res.liked ? 'Liked!' : 'Like removed');
      } catch {
        showToast('Could not update like');
      } finally {
        likeBtn.disabled = false;
      }
    });

    const favBtn = main.querySelector('[data-detail-fav]');
    favBtn?.addEventListener('click', () => {
      const added = toggleFavorite(item.id);
      favBtn.setAttribute('aria-pressed', String(added));
      favBtn.textContent = added ? 'Saved ★' : 'Favorite';
      showToast(added ? 'Saved to Favorites' : 'Removed from Favorites');
    });

    // Download button states
    const dlBtn = main.querySelector('[data-download-btn]');
    const dlStatus = main.querySelector('[data-download-status]');
    const dlCountEl = main.querySelector('[data-dl-count]');
    dlBtn?.addEventListener('click', async () => {
      if (!item.is_downloadable) return;
      dlBtn.disabled = true;
      dlBtn.textContent = 'Preparing download...';
      if (dlStatus) { dlStatus.hidden = false; dlStatus.textContent = 'Preparing secure package...'; }
      try {
        const pkg = await prepareAnimationDownload(item);
        const a = document.createElement('a');
        a.href = pkg.url;
        a.download = pkg.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        if (pkg.isBlob) setTimeout(() => URL.revokeObjectURL(pkg.url), 4000);
        if (dlCountEl && typeof pkg.download_count === 'number') dlCountEl.textContent = String(pkg.download_count);
        dlBtn.textContent = 'Download ready';
        if (dlStatus) dlStatus.textContent = pkg.fallbackMode ? 'Demo standalone HTML downloaded locally (connect Supabase for signed ZIP downloads).' : 'Signed download started.';
        setTimeout(() => {
          dlBtn.textContent = 'Download';
          dlBtn.disabled = false;
        }, 2000);
      } catch {
        dlBtn.textContent = 'Download failed';
        dlBtn.disabled = false;
        if (dlStatus) dlStatus.textContent = 'Download failed. Please try again.';
      }
    });

    // Comments
    const listEl = main.querySelector('[data-comments-list]');
    async function loadComments() {
      const { comments } = await fetchApprovedComments(item.id);
      if (!comments.length) {
        listEl.innerHTML = `<p class="type-caption">No approved comments yet. Be the first to share feedback.</p>`;
        return;
      }
      listEl.innerHTML = '';
      comments.forEach((c) => {
        const div = document.createElement('article');
        div.className = 's4-comment';
        const head = document.createElement('div');
        head.style.cssText = 'display:flex;justify-content:space-between;gap:0.5rem;margin-bottom:0.35rem;';
        const nameSpan = document.createElement('strong');
        nameSpan.className = 'type-body-sm text-primary';
        nameSpan.textContent = c.display_name;
        const dateSpan = document.createElement('span');
        dateSpan.className = 'type-caption';
        dateSpan.textContent = (c.created_at || '').slice(0, 10);
        const bodyP = document.createElement('p');
        bodyP.className = 'type-body-sm';
        bodyP.textContent = c.comment_text;
        head.append(nameSpan, dateSpan);
        div.append(head, bodyP);
        listEl.appendChild(div);
      });
    }
    loadComments();

    const form = main.querySelector('[data-comment-form]');
    const fb = main.querySelector('[data-comment-feedback]');
    const submitBtn = main.querySelector('[data-comment-submit]');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      submitBtn.disabled = true;
      fb.textContent = 'Submitting...';
      try {
        const res = await submitPublicComment({
          animationId: item.id,
          displayName: form.querySelector('#c-name').value,
          commentText: form.querySelector('#c-text').value,
          honeypot: form.querySelector('[name="website"]').value,
        });
        form.reset();
        fb.textContent = res.message || 'Submitted for approval.';
        showToast('Comment awaiting moderation');
      } catch (err) {
        fb.textContent = err.message || 'Could not submit comment.';
      } finally {
        submitBtn.disabled = false;
      }
    });

    // Related lazy previews
    const relGrid = main.querySelector('[data-related-grid]');
    if (relGrid && related.length) {
      observeStage4Previews(relGrid, Object.fromEntries(related.map((r) => [r.id, r])));
    }
  } catch (err) {
    console.warn('[stage4-detail] Error loading animation:', err);
    main.innerHTML = `
      <div class="empty-state">
        <h1 class="type-h2">Unable to load animation</h1>
        <p class="type-body-sm">A network or configuration error occurred.</p>
        <a href="/animations/" class="glass-button">Back to Library</a>
      </div>`;
  }
}

initDetail();
