(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    const A=window.FiaoApp;if(!A)return;
    const $=id=>document.getElementById(id), val=id=>$(id)?.value||'';
    let ctx,ledger,barChart=null,doughnut=null,filtered={credits:[],payments:[],transactions:[]};
    function dateOnly(v){return String(v||'').slice(0,10)}
    function within(date){const d=dateOnly(date),s=val('filterStartDate'),e=val('filterEndDate');return (!s||d>=s)&&(!e||d<=e)}
    function customer(id){return ledger.clients.find(c=>c.id===id)}
    function refreshFilters(){const el=$('filterCustomerSelect'),prev=el.value;el.innerHTML='<option value="all">Todos los clientes</option>'+ledger.clients.filter(c=>!c.archived).map(c=>`<option value="${A.esc(c.id)}">${A.esc(c.name)}</option>`).join('');if([...el.options].some(o=>o.value===prev))el.value=prev;}
    function quickRange(range){const today=ledger.today;const now=new Date(`${today}T12:00:00-05:00`);let start=today,end=today;
      if(range==='week'){const day=(now.getDay()+6)%7;now.setDate(now.getDate()-day);start=now.toLocaleDateString('en-CA',{timeZone:'America/Panama'});}
      else if(range==='month'){start=`${today.slice(0,7)}-01`;}
      else if(range==='lastmonth'){const d=new Date(`${today.slice(0,7)}-01T12:00:00-05:00`);d.setMonth(d.getMonth()-1);start=d.toLocaleDateString('en-CA',{timeZone:'America/Panama'});d.setMonth(d.getMonth()+1);d.setDate(0);end=d.toLocaleDateString('en-CA',{timeZone:'America/Panama'});}
      $('filterStartDate').value=start;$('filterEndDate').value=end;
      document.querySelectorAll('.quick-range-btn').forEach(b=>b.classList.toggle('active',b.dataset.range===range));applyFilters();
    }
    function applyFilters(){
      const selected=val('filterCustomerSelect')||'all',status=val('filterStatusSelect')||'all',search=val('transactionSearchInput').toLocaleLowerCase();
      const creditMap=new Map(ledger.creditRows.map(c=>[c.id,c]));
      const credits=ledger.creditRows.filter(e=>within(e.created_at)&&(selected==='all'||e.client_id===selected)&&(status==='all'||e.status===status));
      const payments=ledger.payments.filter(e=>within(e.created_at)&&(selected==='all'||e.client_id===selected));
      const transactions=[...credits.map(e=>({...e,reportStatus:e.status,reportType:'Fiado'})),...payments.map(e=>({...e,reportStatus:'paid',reportType:'Pago'}))].filter(e=>{
        const c=customer(e.client_id);return `${c?.name||''} ${e.description||''} ${e.reportType}`.toLocaleLowerCase().includes(search);
      }).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
      filtered={credits,payments,transactions};renderMetrics();renderCharts();renderTransactions();renderTopCustomers();
    }
    function renderMetrics(){const sum=a=>a.reduce((s,x)=>s+A.cents(x.amount),0)/100;const issued=sum(filtered.credits),received=sum(filtered.payments),outstanding=filtered.credits.reduce((s,x)=>s+A.cents(x.balance),0)/100,overdue=filtered.credits.filter(x=>x.status==='overdue').reduce((s,x)=>s+A.cents(x.balance),0)/100,clients=new Set(filtered.transactions.map(x=>x.client_id));
      $('statTotalIssued').textContent=A.money(issued);$('statPaymentsReceived').textContent=A.money(received);$('statOutstandingBalance').textContent=A.money(outstanding);$('statOverdueBalance').textContent=A.money(overdue);$('statTotalCustomers').textContent=clients.size;$('statAvgCredit').textContent=A.money(filtered.credits.length?issued/filtered.credits.length:0);
    }
    function renderCharts(){
      const map=new Map();filtered.credits.forEach(e=>{const d=dateOnly(e.created_at);map.set(d,map.get(d)||{credit:0,payment:0});map.get(d).credit+=Number(e.amount)});filtered.payments.forEach(e=>{const d=dateOnly(e.created_at);map.set(d,map.get(d)||{credit:0,payment:0});map.get(d).payment+=Number(e.amount)});const labels=[...map.keys()].sort();
      if(window.Chart&&$('activityBarChart')){barChart?.destroy();barChart=new Chart($('activityBarChart'),{type:'bar',data:{labels,datasets:[{label:'Fiados',data:labels.map(d=>map.get(d).credit)},{label:'Pagos',data:labels.map(d=>map.get(d).payment)}]},options:{responsive:true,maintainAspectRatio:false,scales:{y:{beginAtZero:true}}}});}
      const counts=['pending','partial','paid','overdue'].map(s=>filtered.credits.filter(e=>e.status===s).length);
      if(window.Chart&&$('statusDoughnutChart')){doughnut?.destroy();doughnut=new Chart($('statusDoughnutChart'),{type:'doughnut',data:{labels:['Pendiente','Abonado','Pagado','Vencido'],datasets:[{data:counts}]},options:{responsive:true,maintainAspectRatio:false}});}
    }
    function renderTransactions(){const body=$('transactionsTableBody');body.innerHTML=filtered.transactions.length?filtered.transactions.slice(0,500).map(e=>{const c=customer(e.client_id);return `<tr><td>${A.esc(c?.name||'Cliente')}</td><td>${e.reportType}</td><td>${A.esc(e.description||'—')}</td><td>${A.money(e.amount)}</td><td>${A.dateLabel(e.created_at)}</td><td>${e.reportType==='Pago'?'Recibido':({pending:'Pendiente',partial:'Abonado',paid:'Pagado',overdue:'Vencido'})[e.reportStatus]}</td></tr>`}).join(''):'<tr><td colspan="6">No hay transacciones para los filtros seleccionados.</td></tr>';}
    function renderTopCustomers(){const rows=ledger.clients.filter(c=>!c.archived&&(val('filterCustomerSelect')==='all'||c.id===val('filterCustomerSelect'))).sort((a,b)=>b.currentDebt-a.currentDebt).slice(0,10);$('topCustomersTableBody').innerHTML=rows.length?rows.map(c=>{const utilization=c.creditLimit?Math.min(100,c.currentDebt/c.creditLimit*100):null;return `<tr><td>${A.esc(c.name)}</td><td>${A.money(c.currentDebt)}</td><td>${c.creditLimit?A.money(c.creditLimit):'Sin límite'}</td><td>${utilization===null?'—':`${utilization.toFixed(0)}%`}</td><td>${c.overdue>0?'Vencido':c.currentDebt>0?'Pendiente':'Al día'}</td><td><a href="owner-clients.html">Ver cliente</a></td></tr>`}).join(''):'<tr><td colspan="6">No hay clientes.</td></tr>';}
    function exportRows(){return filtered.transactions.map(e=>({Cliente:customer(e.client_id)?.name||'',Tipo:e.reportType,Descripcion:e.description||'',Monto:Number(e.amount),Fecha:dateOnly(e.created_at),Estado:e.reportStatus}));}
    try{
      ctx=await A.startPrivatePage();if(!ctx)return;ledger=await A.loadLedger(ctx.sb, ctx.profile);refreshFilters();
      $('applyFiltersBtn')?.addEventListener('click',applyFilters);$('resetFiltersBtn')?.addEventListener('click',()=>{ $('filterCustomerSelect').value='all';$('filterStatusSelect').value='all';$('transactionSearchInput').value='';quickRange('month');});
      $('filterCustomerSelect')?.addEventListener('change',applyFilters);$('filterStatusSelect')?.addEventListener('change',applyFilters);$('transactionSearchInput')?.addEventListener('input',applyFilters);
      document.querySelectorAll('.quick-range-btn').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.range==='custom'){document.querySelectorAll('.quick-range-btn').forEach(x=>x.classList.toggle('active',x===b));return;}quickRange(b.dataset.range)}));
      $('exportExcelBtn')?.addEventListener('click',()=>{try{if(!window.XLSX)throw new Error('No se pudo cargar SheetJS.');const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(exportRows()),'Transacciones');XLSX.writeFile(wb,'fiao-reportes.xlsx');}catch(e){A.showError(e)}});
      $('exportPdfBtn')?.addEventListener('click',()=>{try{const JsPDF=window.jspdf?.jsPDF;if(!JsPDF)throw new Error('No se pudo cargar jsPDF.');const doc=new JsPDF();doc.setFontSize(16);doc.text("FIA'O - Reporte de créditos y pagos",14,18);doc.setFontSize(9);doc.text(`Período: ${val('filterStartDate')||'Inicio'} a ${val('filterEndDate')||'Hoy'}`,14,26);doc.text(`Créditos: ${A.money(filtered.credits.reduce((s,x)=>s+Number(x.amount),0))} | Pagos: ${A.money(filtered.payments.reduce((s,x)=>s+Number(x.amount),0))}`,14,33);let y=43;exportRows().slice(0,35).forEach(r=>{const line=`${r.Fecha} | ${r.Cliente} | ${r.Tipo} | ${A.money(r.Monto)} | ${r.Estado}`;doc.text(line.slice(0,110),14,y);y+=6;if(y>280){doc.addPage();y=18}});doc.save('fiao-reportes.pdf')}catch(e){A.showError(e)}});
      quickRange('month');
    }catch(err){A.showError(err)}
  });
})();
