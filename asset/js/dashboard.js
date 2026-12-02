/* Compatibilidad para despliegues antiguos. La ruta HTML activa es owner-dashboard.html.
   La autenticación se gestiona exclusivamente con Supabase Auth desde FiaoApp. */
(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    if (!window.FiaoApp) return;
    try {
      const context = await window.FiaoApp.startPrivatePage();
      if (context) location.replace('owner-dashboard.html');
    } catch (error) {
      window.FiaoApp.showError(error);
    }
  });
})();
