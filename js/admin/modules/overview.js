/**
 * OVERVIEW.JS — Real Database KPIs & Recent Activity Feed
 * Never invents statistics; renders explicit unavailable states on failure.
 */

import { fetchOverviewMetrics } from '../admin-api.js';
import { esc, formatBytes, formatDate, renderErrorBanner, renderEmptyState } from '../admin-ui.js';

export async function renderOverviewModule({ mount, navigate }) {
  mount.innerHTML = `<div class="adm-kpi-grid">${Array.from({ length: 6 })
    .map(() => '<div class="adm-kpi s4-skeleton" style="height:96px;"></div>')
    .join('')}</div>`;

  try {
    const m = await fetchOverviewMetrics();
    mount.innerHTML = `
      <div class="adm-kpi-grid">
        <div class="adm-kpi"><span class="type-micro">Published Animations</span><span class="adm-kpi__val">${m.publishedAnimations}</span></div>
        <div class="adm-kpi"><span class="type-micro">Draft Animations</span><span class="adm-kpi__val">${m.draftAnimations}</span></div>
        <div class="adm-kpi"><span class="type-micro">Total Published Content</span><span class="adm-kpi__val">${m.totalPublishedContent}</span></div>
        <div class="adm-kpi"><span class="type-micro">Pending Comments</span><span class="adm-kpi__val" style="color:${m.pendingComments > 0 ? '#F5C76B' : '#F4F5FF'};">${m.pendingComments}</span></div>
        <div class="adm-kpi"><span class="type-micro">Recorded Downloads</span><span class="adm-kpi__val">${m.totalDownloads}</span></div>
        <div class="adm-kpi"><span class="type-micro">Tracked Storage</span><span class="adm-kpi__val" style="font-size:1.35rem;">${formatBytes(m.storageBytes)}</span><span class="type-caption">${m.uploadCount} file${m.uploadCount === 1 ? '' : 's'}</span></div>
      </div>

      <section class="glass-panel" style="display:flex;flex-direction:column;gap:0.85rem;">
        <span class="type-micro" style="color:#54D6E8;">Quick Actions</span>
        <div style="display:flex;flex-wrap:wrap;gap:0.65rem;">
          <button type="button" class="glass-button glass-button--primary btn-sm" data-qa="uploads">+ Open Upload Centre</button>
          <button type="button" class="glass-button btn-sm" data-qa="animations">Manage Animations</button>
          <button type="button" class="glass-button btn-sm" data-qa="comments">Review Comments (${m.pendingComments})</button>
          <button type="button" class="glass-button btn-sm" data-qa="homepage">Edit Homepage</button>
          <button type="button" class="glass-button btn-sm" data-qa="backup">Export Backup</button>
        </div>
      </section>

      <section class="glass-panel" style="display:flex;flex-direction:column;gap:0.85rem;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div>
            <span class="type-micro" style="color:#54D6E8;">Live Audit Feed</span>
            <h2 class="type-h3" style="margin-top:0.15rem;">Recent Activity</h2>
          </div>
          <button type="button" class="glass-button btn-sm" data-qa="audit-logs">View All Logs</button>
        </div>
        ${
          m.recentLogs.length
            ? `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Action</th><th>Resource</th><th>Date</th></tr></thead>
                <tbody>
                  ${m.recentLogs
                    .map(
                      (log) => `<tr>
                        <td><strong>${esc(log.action)}</strong></td>
                        <td>${esc(log.resource_type)} ${log.resource_id ? `<span class="type-caption">(${esc(log.resource_id.slice(0, 14))})</span>` : ''}</td>
                        <td>${formatDate(log.created_at)}</td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table></div>`
            : renderEmptyState('No activity logged yet', 'Actions such as publishing, uploads, and moderation will appear here.')
        }
      </section>
    `;

    mount.querySelectorAll('[data-qa]').forEach((b) => {
      b.addEventListener('click', () => navigate(b.dataset.qa));
    });
  } catch (err) {
    mount.innerHTML = renderErrorBanner(`Metrics unavailable: ${err.message}`, 'overview');
    mount.querySelector('[data-retry]')?.addEventListener('click', () => renderOverviewModule({ mount, navigate }));
  }
}
