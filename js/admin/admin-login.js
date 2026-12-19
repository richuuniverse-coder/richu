/**
 * ADMIN-LOGIN.JS — Dedicated Private Admin Login Controller (/admin/login/)
 * ZERO public signup / registration UI.
 * Supports show/hide password, Supabase Auth session check, and password recovery.
 */

import { isSupabaseConfigured, signInAdmin, getAdminUser, signOutAdmin, sendAdminPasswordReset, logAudit } from './admin-api.js';
import { esc, showToast } from './admin-ui.js';

const root = document.getElementById('login-root');

function render(errorMsg = '', resetMode = false) {
  const configured = isSupabaseConfigured();

  root.innerHTML = `
    <main class="adm-login-page">
      <section class="adm-login-card" aria-labelledby="login-heading">
        <div class="brand-lockup">
          <img src="/assets/images/logo-admin.svg" alt="RICHU CONTROL" style="height:38px;width:auto;" />
        </div>

        <div>
          <span class="type-micro" style="color:#54D6E8;">Private Administration</span>
          <h1 id="login-heading" class="type-h1" style="margin-top:0.35rem;font-size:clamp(1.6rem,3vw,2.1rem);">
            ${resetMode ? 'RESET PASSWORD.' : 'WELCOME BACK, ADMIN.'}
          </h1>
          <p class="type-body-sm" style="margin-top:0.35rem;">
            ${resetMode ? 'Enter your administrator email to receive a recovery link.' : 'Access your creative universe control center.'}
          </p>
        </div>

        ${!configured ? `
          <div class="s4-setup-banner" style="font-size:0.78rem;">
            <div>
              <strong>Supabase Configuration Required:</strong> Add your public <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> in <code>js/services/supabase-config.js</code> and run migrations <code>001</code>–<code>004</code> to enable live admin authentication.
            </div>
          </div>` : ''}

        ${errorMsg ? `<p class="portal-error" role="alert">${esc(errorMsg)}</p>` : ''}

        ${resetMode ? `
          <form data-reset-form style="display:flex;flex-direction:column;gap:0.95rem;">
            <div class="field-group">
              <label class="field-label" for="rst-email">Administrator Email</label>
              <input id="rst-email" type="email" class="glass-input" required placeholder="owner@yourdomain.com" ${!configured ? 'disabled' : ''} />
            </div>
            <button type="submit" class="glass-button glass-button--primary" ${!configured ? 'disabled' : ''}>Send Recovery Link</button>
            <button type="button" class="glass-button glass-button--ghost btn-sm" data-back-login>← Back to Sign In</button>
          </form>
        ` : `
          <form data-login-form style="display:flex;flex-direction:column;gap:0.95rem;">
            <div class="field-group">
              <label class="field-label" for="adm-email">Email Address</label>
              <input id="adm-email" type="email" class="glass-input" required autocomplete="username" placeholder="admin@yourdomain.com" ${!configured ? 'disabled' : ''} />
            </div>
            <div class="field-group">
              <label class="field-label" for="adm-pass">Password</label>
              <div class="adm-pw-wrap">
                <input id="adm-pass" type="password" class="glass-input" style="padding-right:4.2rem;" required autocomplete="current-password" placeholder="••••••••" ${!configured ? 'disabled' : ''} />
                <button type="button" class="adm-pw-toggle" data-toggle-pw aria-label="Show password" style="min-height:44px;min-width:48px;" ${!configured ? 'disabled' : ''}>Show</button>
              </div>
            </div>
            <div style="display:flex;justify-content:flex-end;">
              <button type="button" class="type-caption" style="color:#967CFF;min-height:44px;padding-inline:0.4rem;" data-go-reset ${!configured ? 'disabled' : ''}>Forgot password?</button>
            </div>
            <button type="submit" class="glass-button glass-button--primary" style="min-height:46px;" ${!configured ? 'disabled' : ''}>
              Sign In
            </button>
          </form>
        `}

        <p class="type-caption" style="text-align:center;color:#747F9C;">
          Authorized administrators only · Public registration is disabled.
        </p>
      </section>
    </main>`;

  root.querySelector('[data-toggle-pw]')?.addEventListener('click', (e) => {
    const inp = root.querySelector('#adm-pass');
    const showing = inp.type === 'text';
    inp.type = showing ? 'password' : 'text';
    e.target.textContent = showing ? 'Show' : 'Hide';
    e.target.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });

  root.querySelector('[data-go-reset]')?.addEventListener('click', () => render('', true));
  root.querySelector('[data-back-login]')?.addEventListener('click', () => render('', false));

  root.querySelector('[data-reset-form]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      await sendAdminPasswordReset(e.target.querySelector('#rst-email').value.trim());
      showToast('If that account exists, a reset email was sent.');
      render('', false);
    } catch (err) {
      render(err.message || 'Recovery failed.', true);
    }
  });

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
        render('Access denied: this account does not have active administrator permissions.');
        return;
      }
      await logAudit('admin.login', 'session', verified.id, { role: verified.role });
      window.location.replace('/admin/dashboard/');
    } catch (err) {
      render(err.message || 'Invalid credentials.');
    }
  });
}

(async () => {
  if (isSupabaseConfigured()) {
    const existing = await getAdminUser();
    if (existing) {
      window.location.replace('/admin/dashboard/');
      return;
    }
  }
  render();
})();
