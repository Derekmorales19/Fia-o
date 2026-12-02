(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    const A = window.FiaoApp; if (!A) return;
    const $ = id => document.getElementById(id);
    const val = id => $(id)?.value?.trim() || '';
    let ctx, ledger, selectedClientId = null, activeFilter = 'all', paymentClientId = null;
    let pendingCreditRequestId = null, pendingPaymentRequestId = null, pendingNewClientId = null;
    const activeClients = () => (ledger?.clients || []).filter(c => !c.archived);
    const clientById = id => ledger.clients.find(c => c.id === id);
    async function refresh() { ledger = await A.loadLedger(ctx.sb, ctx.profile); renderAll(); }
    function renderAll() { renderStats(); renderCustomers(); renderSelects(); renderCredits(); renderHistory(); renderActivity(); renderSelected(); }
    function renderStats() {
      const paymentsToday = ledger.payments.filter(p => String(p.created_at).slice(0,10) === ledger.today).reduce((s,p) => s + Number(p.amount), 0);
      $('statOutstandingDebt').textContent = A.money(ledger.totalDebt);
      $('statPaymentsToday').textContent = A.money(paymentsToday);
      $('statCustomersWithDebt').textContent = activeClients().filter(c => c.currentDebt > 0).length;
      $('statOverdueCredits').textContent = ledger.creditRows.filter(e => e.status === 'overdue').length;
    }
    function renderCustomers() {
      const host = $('customerSelectList'); if (!host) return;
      const term = val('customerSearchInput').toLocaleLowerCase();
      const list = activeClients().filter(c => `${c.name} ${c.phone || ''}`.toLocaleLowerCase().includes(term));
      host.innerHTML = list.length ? list.map(c => `<button type="button" class="customer-select-item ${selectedClientId === c.id ? 'active' : ''}" data-client-id="${A.esc(c.id)}"><span>${A.esc(c.name)}</span><small>${A.money(c.currentDebt)}</small></button>`).join('') : '<p class="empty-selection-msg">No hay clientes registrados.</p>';
    }
    function renderSelects() {
      const options = activeClients().map(c => `<option value="${A.esc(c.id)}">${A.esc(c.name)} · saldo ${A.money(c.currentDebt)}</option>`).join('');
      ['creditCustSelect','saleCustomerSelect'].forEach(id => { const el=$(id); if (!el) return; const previous=el.value; el.innerHTML='<option value="">-- Selecciona un cliente --</option>'+options; if (previous && activeClients().some(c=>c.id===previous)) el.value=previous; });
      if ($('creditCustSelect')) updateCreditPreview();
    }
    function statusLabel(status) { return ({pending:'Pendiente',partial:'Abonado',paid:'Pagado',overdue:'Vencido'})[status] || status; }
    function renderCredits() {
      const body = $('creditsTableBody'); if (!body) return;
      const rows = ledger.creditRows.filter(r => activeFilter === 'all' || r.status === activeFilter).slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
      body.innerHTML = rows.length ? rows.map(e => { const c=clientById(e.client_id); return `<tr><td>${A.esc(c?.name || 'Cliente')}</td><td>${A.esc(e.description || 'Fiado')}</td><td>${A.money(e.amount)}</td><td>${A.money(e.balance)}</td><td>${A.dateLabel(e.due_date)}</td><td>${statusLabel(e.status)}</td><td>${e.balance>0?`<button class="table-action-btn" data-pay-client="${A.esc(e.client_id)}">Registrar pago</button>`:'—'}</td></tr>`; }).join('') : '<tr><td colspan="7" class="text-center">No hay fiados para este filtro.</td></tr>';
    }
    function renderHistory() {
      const body=$('debtHistoryBody'); if (!body) return;
      const c=selectedClientId && clientById(selectedClientId);
      if (!c) { body.innerHTML='<tr><td colspan="6" class="text-center">Selecciona un cliente para ver su historial.</td></tr>'; return; }
      const rows=c.credits.slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
      body.innerHTML=rows.length?rows.map(e=>`<tr><td>${A.dateLabel(e.created_at)}</td><td>${A.esc(e.description||'Fiado')}</td><td>${A.money(e.amount)}</td><td>${A.money(e.paidAmount)}</td><td>${A.money(e.balance)}</td><td>${statusLabel(e.status)}</td></tr>`).join(''):'<tr><td colspan="6">Sin historial de fiados.</td></tr>';
    }
    function renderActivity() {
      const host=$('recentActivityList'); if(!host)return;
      const rows=ledger.entries.slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,8);
      host.innerHTML=rows.length?rows.map(e=>{const c=clientById(e.client_id);return `<div class="activity-item"><strong>${e.kind==='pago'?'Pago recibido':'Fiado registrado'}</strong><span>${A.esc(c?.name||'Cliente')} · ${A.money(e.amount)}</span><small>${A.dateLabel(e.created_at)}</small></div>`;}).join(''):'<p class="empty-selection-msg">Todavía no hay actividad.</p>';
    }
    function renderSelected() {
      const c=selectedClientId&&clientById(selectedClientId), host=$('selectedCustomerDetails');
      if (!host) return;
      if (!c) { host.innerHTML='<div class="empty-selection-msg">Selecciona un cliente para ver límites y deuda.</div>'; return; }
      const available=c.creditLimit>0?Math.max(0,c.creditLimit-c.currentDebt):null;
      host.innerHTML=`<div class="selected-customer-panel"><h4>${A.esc(c.name)}</h4><div class="customer-credit-stats"><span>Deuda: <b>${A.money(c.currentDebt)}</b></span><span>Límite: <b>${c.creditLimit?A.money(c.creditLimit):'Sin límite'}</b></span><span>Disponible: <b>${available===null?'Sin límite':A.money(available)}</b></span></div><button type="button" class="btn-secondary-fiao" data-pay-client="${A.esc(c.id)}" ${c.currentDebt<=0?'disabled':''}>Registrar pago</button></div>`;
      if ($('autoBlockToggle')) $('autoBlockToggle').checked=c.auto_block!==false;
    }
    function updateCreditPreview() {
      const c=clientById(val('creditCustSelect')); const host=$('creditPreviewBox');
      if (!host) return;
      host.textContent=c?`Límite: ${c.creditLimit?A.money(c.creditLimit):'Sin límite'} | Deuda: ${A.money(c.currentDebt)} | Disponible: ${c.creditLimit?A.money(Math.max(0,c.creditLimit-c.currentDebt)):'Sin límite'}`:'Selecciona un cliente';
    }
    function openPayment(clientId) {
      const c=clientById(clientId); if(!c)return;
      if(c.currentDebt<=0) throw new Error('Este cliente no tiene saldo pendiente.');
      paymentClientId=c.id; pendingPaymentRequestId=null;
      $('payCreditId').value=c.id; $('payCustName').value=c.name; $('payItemDesc').value='Aplicación FIFO: fiados más antiguos primero';
      $('payPendingBalance').value=A.money(c.currentDebt); $('payAmount').value=''; $('payAmount').max=c.currentDebt.toFixed(2);
      A.openModal('registerPaymentModal');
    }
    function dateToIso(date) { return date ? `${date}T12:00:00-05:00` : new Date().toISOString(); }
    try {
      ctx=await A.startPrivatePage(); if(!ctx)return;
      await refresh();
      // Initialize date range to today in Panama.
      if($('credDate')) $('credDate').value=ledger.today;
      if($('credDueDate')) { const d=new Date(`${ledger.today}T12:00:00-05:00`); d.setDate(d.getDate()+Number(ctx.profile.default_due_days||15)); $('credDueDate').value=d.toLocaleDateString('en-CA',{timeZone:'America/Panama'}); }
      $('customerSearchInput')?.addEventListener('input',renderCustomers);
      $('customerSelectList')?.addEventListener('click',e=>{const b=e.target.closest('[data-client-id]');if(!b)return;selectedClientId=b.dataset.clientId;renderCustomers();renderHistory();renderSelected();});
      $('selectedCustomerDetails')?.addEventListener('click',e=>{const b=e.target.closest('[data-pay-client]');if(b)try{openPayment(b.dataset.payClient)}catch(err){A.showError(err)}});
      $('creditsTableBody')?.addEventListener('click',e=>{const b=e.target.closest('[data-pay-client]');if(b)try{openPayment(b.dataset.payClient)}catch(err){A.showError(err)}});
      document.querySelectorAll('.filter-tabs [data-filter]').forEach(b=>b.addEventListener('click',()=>{activeFilter=b.dataset.filter;document.querySelectorAll('.filter-tabs [data-filter]').forEach(x=>x.classList.toggle('active',x===b));renderCredits();}));
      $('autoBlockToggle')?.addEventListener('change',async e=>{const c=selectedClientId&&clientById(selectedClientId);if(!c){e.target.checked=true;A.notify('Selecciona primero un cliente.');return;}try{const {error}=await ctx.sb.from('clients').update({auto_block:e.target.checked}).eq('id',c.id);A.fail(error);await refresh();}catch(err){e.target.checked=!e.target.checked;A.showError(err)}});
      $('creditCustSelect')?.addEventListener('change',updateCreditPreview);
      ['credQty','credUnitPrice'].forEach(id=>$(id)?.addEventListener('input',()=>{const total=Math.round(Number(val('credQty'))*Number(val('credUnitPrice'))*100)/100;$('credTotalAmount').value=A.money(total)}));
      $('openNewCreditModal')?.addEventListener('click',()=>{pendingCreditRequestId=null;if(!$('creditCustSelect').options.length)renderSelects();A.openModal('newCreditModal')});
      $('closeCreditModal')?.addEventListener('click',()=>A.closeModal('newCreditModal'));
      $('newCreditForm')?.addEventListener('submit',async e=>{e.preventDefault();const btn=e.currentTarget.querySelector('[type="submit"]');btn.disabled=true;try{const clientId=val('creditCustSelect');const qty=Number(val('credQty')), price=Number(val('credUnitPrice'));const amount=Math.round(qty*price*100)/100;if(!clientId||!val('credItemDesc')||qty<=0||price<=0||amount<=0)throw new Error('Completa cliente, descripción, cantidad y precio válidos.');const requestId=pendingCreditRequestId||(pendingCreditRequestId=A.uid());const {error}=await ctx.sb.rpc('register_fiado',{p_client_id:clientId,p_amount:amount,p_description:`${val('credItemDesc')} (x${qty})`,p_due_date:val('credDueDate'),p_request_id:requestId,p_occurred_at:dateToIso(val('credDate'))});A.fail(error);pendingCreditRequestId=null;A.closeModal('newCreditModal');e.currentTarget.reset();await refresh();A.notify('Fiado registrado correctamente.','success');}catch(err){A.showError(err)}finally{btn.disabled=false}});
      ['creditCustSelect','credItemDesc','credQty','credUnitPrice','credDate','credDueDate'].forEach(id=>$(id)?.addEventListener(['creditCustSelect','credDate','credDueDate'].includes(id)?'change':'input',()=>{pendingCreditRequestId=null;}));
      $('openAddCustomerModal')?.addEventListener('click',()=>{pendingNewClientId=null;A.openModal('addCustomerModal')});
      $('closeCustomerModal')?.addEventListener('click',()=>A.closeModal('addCustomerModal'));
      $('addCustomerForm')?.addEventListener('submit',async e=>{e.preventDefault();const btn=e.currentTarget.querySelector('[type="submit"]');btn.disabled=true;try{const payload=A.clientPayload({name:val('custFullName'),phone:val('custPhone'),email:val('custEmail'),notes:val('custNotes'),credit_limit:val('custLimit'),auto_block:true});if(!payload.name||!payload.phone)throw new Error('Nombre y teléfono son obligatorios.');const id=pendingNewClientId||(pendingNewClientId=A.uid());const {error}=await ctx.sb.from('clients').upsert({...payload,id},{onConflict:'id'});A.fail(error);pendingNewClientId=null;A.closeModal('addCustomerModal');e.currentTarget.reset();await refresh();A.notify('Cliente creado.','success')}catch(err){A.showError(err)}finally{btn.disabled=false}});
      ['custFullName','custPhone','custEmail','custNotes','custLimit'].forEach(id=>$(id)?.addEventListener('input',()=>{pendingNewClientId=null;}));
      $('closePaymentModal')?.addEventListener('click',()=>A.closeModal('registerPaymentModal'));
      $('markFullPaidBtn')?.addEventListener('click',()=>{const c=clientById(paymentClientId);if(c)$('payAmount').value=c.currentDebt.toFixed(2);});
      $('registerPaymentForm')?.addEventListener('submit',async e=>{e.preventDefault();const btn=e.currentTarget.querySelector('[type="submit"]');btn.disabled=true;try{const c=clientById(paymentClientId),amount=Math.round(Number(val('payAmount'))*100)/100;if(!c||!amount||amount<=0)throw new Error('Introduce un monto válido.');if(amount>c.currentDebt+0.0001)throw new Error('El pago no puede superar el saldo pendiente del cliente.');const requestId=pendingPaymentRequestId||(pendingPaymentRequestId=A.uid());const {error}=await ctx.sb.rpc('register_payment_fifo',{p_client_id:c.id,p_amount:amount,p_description:'Pago recibido (aplicación FIFO)',p_request_id:requestId,p_occurred_at:new Date().toISOString()});A.fail(error);pendingPaymentRequestId=null;A.closeModal('registerPaymentModal');await refresh();A.notify('Pago aplicado a los fiados más antiguos primero.','success');}catch(err){A.showError(err)}finally{btn.disabled=false}});
      $('payAmount')?.addEventListener('input',()=>{pendingPaymentRequestId=null;});
      $('viewAllActivityBtn')?.addEventListener('click',()=>{activeFilter='all';document.querySelector('[data-filter="all"]')?.click();document.querySelector('.credits-main-list-card')?.scrollIntoView({behavior:'smooth'});});
      document.querySelectorAll('.modal-backdrop').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('active')}));
    } catch(err) { A.showError(err); }
  });
})();
