document.addEventListener('DOMContentLoaded', async () => {
  const F = window.FiaoApp;
  const preferences = F.initPreferences();
  const form = document.getElementById('login-form');
  const forgotForm = document.getElementById('forgot-form');
  const forgotModal = document.getElementById('forgot-modal');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const togglePassword = document.getElementById('togglePassword');

  const message = (text, kind = 'error') => F.notify(text, kind);
  const setBusy = (button, busy, label) => {
    if (!button) return;
    if (busy) {
      button.dataset.originalText = button.textContent;
      button.disabled = true;
      button.textContent = label || 'Procesando…';
    } else {
      button.disabled = false;
      if (button.dataset.originalText) button.textContent = button.dataset.originalText;
    }
  };

  togglePassword?.addEventListener('click', () => {
    const show = passwordInput.type === 'password';
    passwordInput.type = show ? 'text' : 'password';
    togglePassword.classList.toggle('fa-eye', !show);
    togglePassword.classList.toggle('fa-eye-slash', show);
  });

  document.getElementById('forgot-link')?.addEventListener('click', event => {
    event.preventDefault();
    F.openModal('forgot-modal');
    document.getElementById('reset-email').value = emailInput.value.trim();
  });
  document.getElementById('close-modal-btn')?.addEventListener('click', () => F.closeModal('forgot-modal'));
  forgotModal?.addEventListener('click', event => {
    if (event.target === forgotModal) F.closeModal('forgot-modal');
  });

  forgotForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const button = forgotForm.querySelector('[type="submit"]');
    const email = document.getElementById('reset-email').value.trim().toLowerCase();
    if (!email) return message('Enter the email linked to your account.');
    try {
      setBusy(button, true, 'Enviando…');
      const sb = F.client();
      const redirectTo = `${location.origin}${location.pathname}`;
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
      F.fail(error);
      F.closeModal('forgot-modal');
      forgotForm.reset();
      message('A recovery link has been sent. Check your email.', 'success');
    } catch (error) {
      F.showError(error);
    } finally {
      setBusy(button, false);
    }
  });

  // El enlace de recuperación regresa aquí con un evento PASSWORD_RECOVERY.
  const recoveryForm = document.createElement('form');
  recoveryForm.id = 'fiao-recovery-form';
  recoveryForm.style.cssText = 'display:none; position:fixed; inset:0; z-index:100000; background:rgba(0,0,0,.55); align-items:center; justify-content:center; padding:20px;';
  recoveryForm.innerHTML = `
    <div style="max-width:420px;width:100%;background:var(--card-bg,#fff);padding:24px;border-radius:16px;">
      <h2>Create a new password</h2>
      <label for="fiao-new-password">New password</label>
      <input id="fiao-new-password" type="password" minlength="8" required autocomplete="new-password" style="width:100%;margin:8px 0 14px;">
      <label for="fiao-confirm-password">Confirm password</label>
      <input id="fiao-confirm-password" type="password" minlength="8" required autocomplete="new-password" style="width:100%;margin:8px 0 14px;">
      <button type="submit" class="sign-in-submit-btn">Save password</button>
    </div>`;
  document.body.appendChild(recoveryForm);
  recoveryForm.addEventListener('submit', async event => {
    event.preventDefault();
    const password = document.getElementById('fiao-new-password').value;
    const confirmation = document.getElementById('fiao-confirm-password').value;
    if (password.length < 8 || password !== confirmation) return message('The password must be at least 8 characters long and both must match.');
    const button = recoveryForm.querySelector('button');
    try {
      setBusy(button, true, 'Guardando…');
      const { error } = await F.client().auth.updateUser({ password });
      F.fail(error);
      await F.client().auth.signOut();
      recoveryForm.style.display = 'none';
      message('Password updated. Sign in with your new password.', 'success');
    } catch (error) {
      F.showError(error);
    } finally {
      setBusy(button, false);
    }
  });

  try {
    if (!F.configured()) {
      message('Falta configurar Supabase en asset/js/supabase-config.js.', 'error');
    } else {
      const sb = F.client();
      sb.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') recoveryForm.style.display = 'flex';
      });
      const current = await F.session();
      if (current?.user && current.user.email_confirmed_at) location.replace(current.user.user_metadata?.account_type === 'customer' ? 'customer-dashboard.html' : 'owner-dashboard.html');
    }
  } catch (error) {
    F.showError(error);
  }

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector('[type="submit"]');
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    try {
      setBusy(button, true, 'Ingresando…');
      const sb = F.client();
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      F.fail(error);
      if (!data?.user) throw new Error('Supabase did not return a valid session.');
      if (!data.user.email_confirmed_at) {
        await sb.auth.signOut();
        throw new Error('Confirm your email address before signing in.');
      }
      const { data: profile, error: profileError } = await sb.from('profiles').select('id').eq('id', data.user.id).maybeSingle();
      F.fail(profileError);
      if (!profile) throw new Error('Business profile not found. Contact the administrator.');
      const params = new URLSearchParams(location.search);
      const next = params.get('next');
      const allowed = new Set(['owner-dashboard.html', 'owner-clients.html', 'owner-products.html', 'owner-credits.html', 'owner-reports.html', 'profile.html', 'customer-dashboard.html']);
      location.replace(allowed.has(next) ? next : (data.user.user_metadata?.account_type === 'customer' ? 'customer-dashboard.html' : 'owner-dashboard.html'));
    } catch (error) {
      F.showError(error);
    } finally {
      setBusy(button, false);
    }
  });

  document.querySelector('.google-signin-btn')?.addEventListener('click', async () => {
    try {
      // El retorno se fija en el panel privado y normaliza localhost a 127.0.0.1
      // cuando se prueba con Live Server en el puerto 5500.
      const redirectUrl = new URL('owner-dashboard.html', window.location.href);
      if (redirectUrl.port === '5500' && ['localhost', '127.0.0.1'].includes(redirectUrl.hostname)) {
        redirectUrl.hostname = '127.0.0.1';
      }
      const { error } = await F.client().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: redirectUrl.href }
      });
      F.fail(error);
    } catch (error) {
      F.showError(new Error(`Google sign-in unavailable: ${error.message}. Check that Google OAuth is enabled in Supabase.`));
    }
  });
});
