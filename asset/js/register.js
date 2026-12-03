document.addEventListener('DOMContentLoaded', () => {
  const F = window.FiaoApp;
  F.initPreferences();

  const typeOwner = document.getElementById('type-owner');
  const typeCustomer = document.getElementById('type-customer');
  const businessGroup = document.getElementById('business-name-group');
  const businessInput = document.getElementById('businessname');
  const form = document.getElementById('register-form');
  const togglePassword = document.getElementById('togglePassword');
  const toggleConfirmPassword = document.getElementById('toggleConfirmPassword');
  const passwordInput = document.getElementById('password');
  const confirmInput = document.getElementById('confirmpassword');

  const selectOwner = () => {
    typeOwner?.classList.add('active');
    typeCustomer?.classList.remove('active');
    if (businessGroup) businessGroup.style.display = '';
    if (businessInput) businessInput.required = true;
  };
  typeOwner?.addEventListener('click', selectOwner);
  typeCustomer?.addEventListener('click', () => {
    selectOwner();
    F.notify('El portal de cuentas de clientes aún no tiene una vinculación segura con negocios. Por ahora solo se pueden crear cuentas de propietario.', 'error');
  });
  selectOwner();

  const bindEye = (button, input) => button?.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.classList.toggle('fa-eye', !show);
    button.classList.toggle('fa-eye-slash', show);
  });
  bindEye(togglePassword, passwordInput);
  bindEye(toggleConfirmPassword, confirmInput);

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const fullName = document.getElementById('fullname').value.trim();
    const storeName = businessInput?.value.trim() || '';
    const email = document.getElementById('email').value.trim().toLowerCase();
    const phone = document.getElementById('phone').value.trim();
    const password = passwordInput.value;

    if (!fullName || !storeName || !phone) return F.notify('Completa nombre, negocio y teléfono.');
    if (password.length < 8) return F.notify('La contraseña debe tener al menos 8 caracteres.');
    if (password !== confirmInput.value) return F.notify('Las contraseñas no coinciden.');

    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    const oldText = button.textContent;
    button.textContent = 'Creando cuenta…';
    try {
      const sb = F.client();
      const emailRedirect = new URL('owner-dashboard.html', window.location.href);
      if (emailRedirect.port === '5500' && ['localhost', '127.0.0.1'].includes(emailRedirect.hostname)) {
        emailRedirect.hostname = '127.0.0.1';
      }
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: emailRedirect.href,
          data: { full_name: fullName, store_name: storeName, phone, account_type: 'owner' }
        }
      });
      F.fail(error);
      if (data?.user?.identities?.length === 0) throw new Error('Este correo ya está registrado. Inicia sesión.');
      if (data?.session) {
        const { error: profileError } = await sb.from('profiles').upsert({
          id: data.user.id, full_name: fullName, store_name: storeName, phone
        });
        F.fail(profileError);
        location.replace('owner-dashboard.html');
        return;
      }
      form.reset();
      F.notify('Cuenta creada. Confirma tu correo desde el mensaje de Supabase; después inicia sesión.', 'success');
      setTimeout(() => location.replace('login.html'), 1800);
    } catch (error) {
      F.showError(error);
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  });
});
