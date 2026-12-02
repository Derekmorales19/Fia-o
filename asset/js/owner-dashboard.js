document.addEventListener('DOMContentLoaded', async () => {
  const F = window.FiaoApp;
  try {
    const context = await F.startPrivatePage();
    if (!context) return;
    const { sb, profile, chrome } = context;
    const ledger = await F.loadLedger(sb, profile);

    const cards = document.querySelectorAll('.financial-grid .financial-card .card-value');
    const issued = ledger.creditRows.reduce((sum, row) => sum + F.cents(row.amount), 0) / 100;
    const activeClients = ledger.clients.filter(c => !c.archived).length;
    if (cards[0]) cards[0].textContent = F.money(issued);
    if (cards[1]) cards[1].textContent = String(activeClients);
    if (cards[2]) cards[2].textContent = F.money(ledger.totalDebt);

    const labels = document.querySelectorAll('.financial-grid .financial-card .card-trend');
    if (labels[0]) labels[0].textContent = 'Total histórico de fiados';
    if (labels[1]) labels[1].textContent = `${ledger.clients.filter(c => c.currentDebt > 0).length} clientes con saldo`;
    if (labels[2]) labels[2].textContent = `${F.money(ledger.overdueDebt)} vencidos`;

    const welcome = document.getElementById('welcomeHeading');
    if (welcome) {
      const lang = (localStorage.getItem('fia_lang') || 'EN').toUpperCase();
      welcome.innerHTML = `${lang === 'ES' ? '¡Bienvenido de nuevo' : 'Welcome back'}, <span id="userNamePlaceholder">${F.esc(chrome.name)}</span>!`;
    }

    const clientMap = new Map(ledger.clients.map(c => [c.id, c.name]));
    const activityList = document.querySelector('.recent-activity-section .activity-list');
    if (activityList) {
      const recent = [...ledger.entries].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 8);
      activityList.innerHTML = recent.length ? recent.map(entry => {
        const isPayment = entry.kind === 'pago';
        return `<div class="activity-item">
          <div class="activity-icon ${isPayment ? 'payment' : 'credit'}"><i class="fa-solid ${isPayment ? 'fa-arrow-down' : 'fa-arrow-up'}"></i></div>
          <div class="activity-details"><span class="activity-title">${F.esc(clientMap.get(entry.client_id) || 'Cliente')} — ${isPayment ? 'Pago recibido' : 'Fiado registrado'}</span>
          <span class="activity-time">${F.esc(F.dateLabel(entry.created_at))}</span></div>
          <span class="activity-amount ${isPayment ? 'positive' : 'negative'}">${isPayment ? '−' : '+'}${F.money(entry.amount)}</span>
        </div>`;
      }).join('') : '<div class="empty-state" style="padding:24px;text-align:center">Todavía no hay movimientos.</div>';
    }
  } catch (error) {
    F.showError(error);
  }
});
