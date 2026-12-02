document.addEventListener('DOMContentLoaded', async () => {
  const F = window.FiaoApp;
  F.initPreferences();
  try {
    if (!F.configured()) throw new Error('Configura Supabase antes de acceder.');
    const current = await F.session();
    if (!current?.user) {
      location.replace('login.html');
      return;
    }
    const { data: profile, error } = await F.client().from('profiles').select('id,full_name').eq('id', current.user.id).maybeSingle();
    F.fail(error);
    if (profile && current.user.user_metadata?.account_type === 'owner') {
      location.replace('owner-dashboard.html');
      return;
    }
    const welcome = document.getElementById('welcomeHeading');
    if (welcome) welcome.textContent = 'Portal de clientes no configurado';
    const cards = document.querySelectorAll('.financial-grid .financial-card .card-value');
    cards.forEach(el => { el.textContent = '—'; });
    const activity = document.querySelector('.recent-activity-section .activity-list');
    if (activity) activity.innerHTML = '<div style="padding:24px;text-align:center">Tu cuenta de cliente todavía no está vinculada a un negocio. Solicita una invitación al propietario para consultar tus movimientos.</div>';
    document.querySelectorAll('.nav-menu a').forEach(a => {
      if (/credit\\.html|products\\.html|clients\\.html|reports\\.html/.test(a.getAttribute('href') || '')) a.setAttribute('href', 'contacto.html');
    });
    document.getElementById('logoutBtn')?.addEventListener('click', async e => {
      e.preventDefault();
      await F.client().auth.signOut();
      location.replace('login.html');
    });
  } catch (error) {
    F.showError(error);
  }
});
