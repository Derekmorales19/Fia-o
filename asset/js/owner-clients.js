(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    const A = window.FiaoApp;
    if (!A) return;
    let ctx, ledger, selectedReminder = null, reminderChannel = 'whatsapp', pendingNewClientId = null;
    const $ = id => document.getElementById(id);
    const value = id => $(id)?.value?.trim() || '';
    const setText = (id, text) => { if ($(id)) $(id).textContent = text; };
    const clientsGrid = $('clientsGridContainer');
    const activeClients = () => (ledger?.clients || []).filter(c => !c.archived);
    const byId = id => ledger?.clients.find(c => c.id === id);

    async function refresh() {
      ledger = await A.loadLedger(ctx.sb, ctx.profile);
      renderStats(); renderClients();
    }
    function renderStats() {
      const rows = activeClients();
      setText('statTotalClients', rows.length);
      setText('statActiveCredits', rows.filter(c => c.currentDebt > 0).length);
      setText('statOutstandingDebt', A.money(rows.reduce((s, c) => s + c.currentDebt, 0)));
      setText('statAtLimit', rows.filter(c => c.creditLimit > 0 && c.currentDebt >= c.creditLimit).length);
    }
    function renderClients() {
      if (!clientsGrid) return;
      const search = value('clientSearch').toLocaleLowerCase();
      const filter = value('clientFilterStatus') || 'all';
      const sort = value('clientSortSelect') || 'name';
      let rows = activeClients().filter(c => {
        const term = `${c.name} ${c.phone || ''} ${c.email || ''}`.toLocaleLowerCase();
        const okSearch = term.includes(search);
        const near = c.creditLimit > 0 && c.currentDebt / c.creditLimit >= 0.8;
        const okFilter = filter === 'all' || (filter === 'nodebt' && c.currentDebt <= 0) || (filter === 'debt' && c.currentDebt > 0) || (filter === 'nearlimit' && near) || (filter === 'overdue' && c.overdue > 0);
        return okSearch && okFilter;
      });
      rows.sort((a, b) => sort === 'debt-desc' ? b.currentDebt - a.currentDebt : sort === 'debt-asc' ? a.currentDebt - b.currentDebt : a.name.localeCompare(b.name, 'es'));
      if (!rows.length) {
        clientsGrid.innerHTML = '<div class="empty-state">No clients match the filters. Add a client or change your search.</div>';
        return;
      }
      clientsGrid.innerHTML = rows.map(c => {
        const limit = c.creditLimit > 0 ? c.creditLimit : 0;
        const usage = limit ? Math.min(100, c.currentDebt / limit * 100) : 0;
        return `<article class="client-card" data-client-card="${A.esc(c.id)}">
          <div class="client-card-header"><div><h3>${A.esc(c.name)}</h3><small>${A.esc(c.phone || 'No phone')} · ${A.esc(c.email || 'No email')}</small></div><span class="status-badge ${c.overdue > 0 ? 'status-overdue' : c.currentDebt > 0 ? 'status-pending' : 'status-paid'}">${c.overdue > 0 ? 'Overdue' : c.currentDebt > 0 ? 'Has balance' : 'Up to date'}</span></div>
          <div class="client-card-stats"><div><small>Outstanding balance</small><strong>${A.money(c.currentDebt)}</strong></div><div><small>Limit</small><strong>${limit ? A.money(limit) : 'No limit'}</strong></div></div>
          ${limit ? `<div class="progress-bar"><span style="width:${usage.toFixed(1)}%"></span></div>` : ''}
          <div class="client-card-actions"><button class="table-action-btn" data-action="details" data-id="${A.esc(c.id)}">View history</button><button class="table-action-btn" data-action="edit" data-id="${A.esc(c.id)}">Edit</button><button class="table-action-btn" data-action="remind" data-id="${A.esc(c.id)}">Remind</button><button class="table-action-btn" data-action="archive" data-id="${A.esc(c.id)}">Archive</button></div>
        </article>`;
      }).join('');
    }
    function openEdit(client = null) {
      pendingNewClientId = null;
      $('clientForm')?.reset();
      $('editClientId').value = client?.id || '';
      $('clientName').value = client?.name || '';
      $('clientPhone').value = client?.phone || '';
      $('clientEmail').value = client?.email || '';
      $('clientLimit').value = client?.creditLimit ?? '';
      $('clientAutoBlock').checked = client?.auto_block !== false;
      $('clientNotes').value = client?.notes || '';
      setText('clientModalTitle', client ? 'Edit client' : 'Add client');
      A.openModal('clientModal');
    }
    function details(c) {
      const history = c.credits.slice().sort((a,b) => String(b.created_at).localeCompare(String(a.created_at)));
      const paymentRows = (ledger.payments || []).filter(p => p.client_id === c.id).sort((a,b) => String(b.created_at).localeCompare(String(a.created_at)));
      $('clientDetailsContent').innerHTML = `<h2>${A.esc(c.name)}</h2><p>${A.esc(c.phone || 'No phone')} · ${A.esc(c.email || 'No email')}</p>
        <div class="client-detail-summary"><strong>Current debt: ${A.money(c.currentDebt)}</strong><span>Overdue: ${A.money(c.overdue)}</span><span>Limit: ${c.creditLimit ? A.money(c.creditLimit) : 'Sin límite'}</span></div>
        <h3>Credits</h3><div class="table-responsive"><table class="fiao-table"><thead><tr><th>Date</th><th>Detail</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead><tbody>${history.length ? history.map(e => `<tr><td>${A.dateLabel(e.created_at)}</td><td>${A.esc(e.description || 'Credit')}</td><td>${A.money(e.amount)}</td><td>${A.money(e.paidAmount)}</td><td>${A.money(e.balance)}</td><td>${A.esc(e.status)}</td></tr>`).join('') : '<tr><td colspan="6">No credits recorded.</td></tr>'}</tbody></table></div>
        <h3>Payments</h3><div class="table-responsive"><table class="fiao-table"><thead><tr><th>Date</th><th>Detail</th><th>Amount</th></tr></thead><tbody>${paymentRows.length ? paymentRows.map(p => `<tr><td>${A.dateLabel(p.created_at)}</td><td>${A.esc(p.description || 'Payment')}</td><td>${A.money(p.amount)}</td></tr>`).join('') : '<tr><td colspan="3">No payments recorded.</td></tr>'}</tbody></table></div>`;
      A.openModal('clientDetailsModal');
    }
    function reminder(c) {
      selectedReminder = c;
      reminderChannel = 'whatsapp';
      const body = `Hi ${c.name}, this is a reminder that you have an outstanding balance of ${A.money(c.currentDebt)} at ${ctx.profile.store_name || 'our store'}. Thank you.`;
      $('reminderMessageText').value = body;
      $('reminderContactInfo').textContent = `WhatsApp: ${c.phone || 'Not registered'} · Email: ${c.email || 'No registrado'}`;
      $('channelWhatsAppBtn')?.classList.add('active'); $('channelEmailBtn')?.classList.remove('active');
      A.openModal('reminderModal');
    }
    async function saveReminder() {
      if (!selectedReminder) return;
      const msg = value('reminderMessageText');
      if (!msg) throw new Error('Write the reminder message.');
      const channel = reminderChannel;
      const dest = channel === 'whatsapp' ? String(selectedReminder.phone || '').replace(/\D/g, '') : selectedReminder.email;
      if (!dest) throw new Error(channel === 'whatsapp' ? 'This client has no phone on file.' : 'This client has no email on file.');
      const popup = window.open('about:blank', '_blank');
      try {
        const { error } = await ctx.sb.from('reminders').insert({ client_id: selectedReminder.id, channel, message: msg });
        A.fail(error);
        A.closeModal('reminderModal');
        const url = channel === 'whatsapp' ? `https://wa.me/${dest}?text=${encodeURIComponent(msg)}` : `mailto:${encodeURIComponent(selectedReminder.email)}?subject=${encodeURIComponent('Payment reminder')}&body=${encodeURIComponent(msg)}`;
        if (popup) { popup.opener = null; popup.location.href = url; }
        else window.location.assign(url);
        A.notify('Reminder logged. Your app was opened to send it.', 'success');
      } catch (error) {
        popup?.close();
        throw error;
      }
    }

    try {
      ctx = await A.startPrivatePage(); if (!ctx) return;
      await refresh();
      $('openAddClientModal')?.addEventListener('click', () => openEdit());
      $('closeClientModal')?.addEventListener('click', () => A.closeModal('clientModal'));
      $('closeDetailsModal')?.addEventListener('click', () => A.closeModal('clientDetailsModal'));
      $('closeReminderModal')?.addEventListener('click', () => A.closeModal('reminderModal'));
      $('cancelReminderBtn')?.addEventListener('click', () => A.closeModal('reminderModal'));
      ['clientSearch','clientFilterStatus','clientSortSelect'].forEach(id => $(id)?.addEventListener(id === 'clientSearch' ? 'input' : 'change', renderClients));
      clientsGrid?.addEventListener('click', async e => {
        const b = e.target.closest('[data-action]'); if (!b) return;
        const c = byId(b.dataset.id); if (!c) return;
        try {
          if (b.dataset.action === 'details') details(c);
          if (b.dataset.action === 'edit') openEdit(c);
          if (b.dataset.action === 'remind') reminder(c);
          if (b.dataset.action === 'archive') {
            if (!confirm(`Archive ${c.name}? Their financial history will be kept.`)) return;
            const { error } = await ctx.sb.from('clients').update({ archived: true }).eq('id', c.id);
            A.fail(error); await refresh(); A.notify('Client archived; history was kept.', 'success');
          }
        } catch (err) { A.showError(err); }
      });
      ['clientName','clientPhone','clientEmail','clientLimit','clientNotes','clientAutoBlock'].forEach(id => $(id)?.addEventListener('input', () => { pendingNewClientId = null; }));
      $('clientForm')?.addEventListener('submit', async e => {
        e.preventDefault();
        const btn = e.currentTarget.querySelector('[type="submit"]'); btn.disabled = true;
        try {
          const id = value('editClientId');
          const payload = A.clientPayload({ name:value('clientName'), phone:value('clientPhone'), email:value('clientEmail'), notes:value('clientNotes'), credit_limit:value('clientLimit'), auto_block:$('clientAutoBlock').checked });
          if (!payload.name || !payload.phone) throw new Error('Name and phone are required.');
          const query = id ? ctx.sb.from('clients').update(payload).eq('id', id) : ctx.sb.from('clients').upsert({ ...payload, id: pendingNewClientId || (pendingNewClientId = A.uid()) }, { onConflict: 'id' });
          const { error } = await query; A.fail(error);
          pendingNewClientId = null;
          A.closeModal('clientModal'); await refresh(); A.notify(id ? 'Client updated.' : 'Client created.', 'success');
        } catch (err) { A.showError(err); } finally { btn.disabled = false; }
      });
      $('channelWhatsAppBtn')?.addEventListener('click', () => { reminderChannel='whatsapp'; $('channelWhatsAppBtn').classList.add('active'); $('channelEmailBtn').classList.remove('active'); });
      $('channelEmailBtn')?.addEventListener('click', () => { reminderChannel='email'; $('channelEmailBtn').classList.add('active'); $('channelWhatsAppBtn').classList.remove('active'); });
      $('confirmSendReminderBtn')?.addEventListener('click', async () => { try { await saveReminder(); } catch (err) { A.showError(err); } });
      document.querySelectorAll('.modal-backdrop').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.classList.remove('active'); }));
    } catch (err) { A.showError(err); }
  });
})();
