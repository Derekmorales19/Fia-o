(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    const A=window.FiaoApp; if(!A)return;
    const $=id=>document.getElementById(id), val=id=>$ (id)?.value?.trim()||'';
    let ctx, products=[], ledger, selectedCategory='All', view='grid', cart=[], imageUrl=null, selectedFile=null, pendingSaleRequestId=null, pendingNewProductId=null;
    const activeProducts=()=>products.filter(p=>!p.archived);
    const getProduct=id=>products.find(p=>p.id===id);
    const getClient=id=>ledger?.clients.find(c=>c.id===id);
    const qtyFmt=v=>Number(v).toLocaleString('es-PA',{maximumFractionDigits:2});
    async function refresh(){[products,ledger]=await Promise.all([A.loadProducts(ctx.sb),A.loadLedger(ctx.sb, ctx.profile)]);renderInventory();renderSaleOptions();renderMovements();}
    function stockStatus(p){return Number(p.stock)<=0?'outofstock':Number(p.stock)<=Number(p.min_stock)?'lowstock':'instock';}
    function renderInventory(){
      const rows=activeProducts();
      $('statTotalProducts').textContent=rows.length;
      $('statLowStock').textContent=rows.filter(p=>stockStatus(p)==='lowstock').length;
      $('statOutOfStock').textContent=rows.filter(p=>stockStatus(p)==='outofstock').length;
      $('statInventoryValue').textContent=A.money(rows.reduce((s,p)=>s+Number(p.stock)*Number(p.price),0));
      const search=val('inventorySearch').toLocaleLowerCase(), status=val('statusFilter')||'all', sort=val('sortSelect')||'name';
      let list=rows.filter(p=>`${p.name} ${p.sku||''} ${p.category||''}`.toLocaleLowerCase().includes(search)&& (selectedCategory==='All'||p.category===selectedCategory) && (status==='all'||stockStatus(p)===status));
      list.sort((a,b)=>sort==='price-asc'?a.price-b.price:sort==='price-desc'?b.price-a.price:sort==='stock'?a.stock-b.stock:a.name.localeCompare(b.name,'es'));
      $('productsGrid').innerHTML=list.length?list.map(p=>{
        const st=stockStatus(p),label=st==='outofstock'?'Sin stock':st==='lowstock'?'Stock bajo':'Disponible';
        return `<article class="product-card-modern"><div class="prod-card-img-wrap">${p.image_url?`<img src="${A.esc(p.image_url)}" alt="${A.esc(p.name)}">`:'<div class="prod-card-placeholder"><i class="fa-solid fa-box-open"></i></div>'}<span class="prod-badge-status ${st}">${label}</span></div><div class="prod-card-body"><span class="prod-card-cat">${A.esc(p.category||'Sin categoría')}</span><h3 class="prod-card-title">${A.esc(p.name)}</h3><div class="prod-card-price">${A.money(p.price)}</div><div class="prod-card-stock-row"><span>Stock: <strong>${qtyFmt(p.stock)} ${A.esc(p.unit)}</strong></span><span>Min: ${qtyFmt(p.min_stock)}</span></div><div class="prod-card-actions"><button class="prod-action-btn view-btn" data-id="${A.esc(p.id)}">Ver</button><button class="prod-action-btn edit-btn" data-id="${A.esc(p.id)}">Editar</button><button class="prod-action-btn delete delete-btn" data-id="${A.esc(p.id)}">Archivar</button></div></div></article>`;
      }).join(''):'<div class="empty-state">No hay productos para mostrar.</div>';
      $('inventoryTableBody').innerHTML=list.length?list.map(p=>`<tr><td>${p.image_url?`<img src="${A.esc(p.image_url)}" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:8px">`:'—'}</td><td><strong>${A.esc(p.name)}</strong><br><small>${A.esc(p.sku||'')}</small></td><td>${A.esc(p.category||'—')}</td><td>${A.money(p.price)}</td><td>${qtyFmt(p.stock)}</td><td>${A.esc(p.unit)}</td><td>${stockStatus(p)==='outofstock'?'Sin stock':stockStatus(p)==='lowstock'?'Stock bajo':'Disponible'}</td><td><button class="table-action-btn view-btn" data-id="${A.esc(p.id)}">Ver</button> <button class="table-action-btn edit-btn" data-id="${A.esc(p.id)}">Editar</button> <button class="table-action-btn delete-btn" data-id="${A.esc(p.id)}">Archivar</button></td></tr>`).join(''):'<tr><td colspan="8">Sin productos.</td></tr>';
    }
    function renderSaleOptions(){
      const options=activeProducts().filter(p=>p.stock>0).map(p=>`<option value="${A.esc(p.id)}">${A.esc(p.name)} · ${A.money(p.price)} · Stock ${qtyFmt(p.stock)}</option>`).join('');
      $('saleProductSelect').innerHTML='<option value="">-- Elige un producto --</option>'+options;
      const customers=ledger.clients.filter(c=>!c.archived).map(c=>`<option value="${A.esc(c.id)}">${A.esc(c.name)} · saldo ${A.money(c.currentDebt)}</option>`).join('');
      $('saleCustomerSelect').innerHTML='<option value="">-- Elige un cliente --</option>'+customers;
      renderCart();renderSaleCustomer();
    }
    function renderCart(){
      const host=$('cartItemsContainer');
      if(!cart.length){host.innerHTML='<div style="font-size:12px;color:var(--subtext);text-align:center;padding:15px;">El carrito está vacío.</div>';}
      else host.innerHTML=cart.map((item,i)=>`<div class="cart-item-row"><span><strong>${A.esc(item.name)}</strong><small> x${qtyFmt(item.quantity)} · ${A.money(item.unit_price)} c/u</small></span><strong>${A.money(item.quantity*item.unit_price)}</strong><button type="button" class="table-action-btn" data-remove-cart="${i}" aria-label="Quitar">×</button></div>`).join('');
      $('cartTotalDisplay').textContent=A.money(cart.reduce((s,i)=>s+i.quantity*i.unit_price,0));
    }
    function renderSaleCustomer(){
      const c=getClient(val('saleCustomerSelect'));
      const host=$('saleCustomerDetails'); if(!c){host.innerHTML='<div class="empty-selection-msg">Selecciona un cliente para verificar su límite de crédito.</div>';return;}
      const available=c.creditLimit>0?c.creditLimit-c.currentDebt:null;
      const total=cart.reduce((s,i)=>s+i.quantity*i.unit_price,0);
      host.innerHTML=`<div><strong>${A.esc(c.name)}</strong><p>Deuda actual: ${A.money(c.currentDebt)}<br>Límite: ${c.creditLimit?A.money(c.creditLimit):'Sin límite'}<br>Disponible: ${available===null?'Sin límite':A.money(Math.max(0,available))}<br>Total de esta venta: ${A.money(total)}</p></div>`;
    }
    async function renderMovements(){
      const body=$('movementsTableBody'); if(!body)return;
      const {data,error}=await ctx.sb.from('stock_movements').select('*').order('created_at',{ascending:false}).limit(250);A.fail(error);
      body.innerHTML=data?.length?data.map(m=>`<tr><td>${new Date(m.created_at).toLocaleString('es-PA',{timeZone:'America/Panama'})}</td><td>${A.esc(m.product_name)}</td><td>${A.esc(m.movement_type)}</td><td>${qtyFmt(m.quantity)}</td><td>${qtyFmt(m.previous_stock)}</td><td>${qtyFmt(m.new_stock)}</td><td>${A.esc(m.reference||'—')}</td></tr>`).join(''):'<tr><td colspan="7">No hay movimientos de inventario registrados.</td></tr>';
    }
    function openProduct(p=null){
      pendingNewProductId=null;
      $('productForm').reset();$('editProductId').value=p?.id||'';$('prodName').value=p?.name||'';$('prodCategory').value=p?.category||'Other';$('prodSku').value=p?.sku||'';$('prodPrice').value=p?.price??'';$('prodStock').value=p?.stock??0;$('prodUnit').value=p?.unit||'Unit';$('prodMinStock').value=p?.min_stock??0;$('prodDesc').value=p?.description||'';
      imageUrl=p?.image_url||null;selectedFile=null;$('prodImageFile').value='';$('imgPreviewBox').innerHTML=imageUrl?`<img src="${A.esc(imageUrl)}" alt="Vista previa">`:'<i class="fa-solid fa-image"></i>';$('productModalTitle').textContent=p?'Editar producto':'Agregar producto';A.openModal('productModal');
    }
    function productDetails(p){$('detailsModalContent').innerHTML=`${p.image_url?`<img src="${A.esc(p.image_url)}" alt="${A.esc(p.name)}" style="width:100%;max-height:180px;object-fit:contain">`:'<i class="fa-solid fa-box-open fa-3x"></i>'}<h2>${A.esc(p.name)}</h2><p>${A.esc(p.description||'Sin descripción')}</p><p>${A.money(p.price)} · Stock ${qtyFmt(p.stock)} ${A.esc(p.unit)}</p><p>Código: ${A.esc(p.sku||'—')}</p>`;A.openModal('productDetailsModal');}
    function setView(next){view=next;$('productsGrid').style.display=next==='grid'?'grid':'none';$('productsTableContainer').style.display=next==='list'?'block':'none';$('gridViewBtn').classList.toggle('active',next==='grid');$('listViewBtn').classList.toggle('active',next==='list');}
    try{
      ctx=await A.startPrivatePage();if(!ctx)return;await refresh();
      document.querySelectorAll('.tab-btn[data-tab]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.tab-btn[data-tab]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.tab-content').forEach(x=>x.classList.toggle('active',x.id===`tab-${b.dataset.tab}`));}));
      $('openAddProductModal')?.addEventListener('click',()=>openProduct());$('closeProductModal')?.addEventListener('click',()=>A.closeModal('productModal'));$('closeDetailsModal')?.addEventListener('click',()=>A.closeModal('productDetailsModal'));
      $('selectImgBtn')?.addEventListener('click',()=>$('prodImageFile').click());
      $('prodImageFile')?.addEventListener('change',e=>{pendingNewProductId=null;const f=e.target.files?.[0];if(!f)return;if(!f.type.startsWith('image/')){A.notify('Selecciona un archivo de imagen.');return;}if(f.size>5*1024*1024){A.notify('La imagen no puede superar 5 MB.');e.target.value='';return;}selectedFile=f;const url=URL.createObjectURL(f);$('imgPreviewBox').innerHTML=`<img src="${url}" alt="Vista previa">`;});
      $('removeImgBtn')?.addEventListener('click',()=>{pendingNewProductId=null;imageUrl=null;selectedFile=null;$('prodImageFile').value='';$('imgPreviewBox').innerHTML='<i class="fa-solid fa-image"></i>';});
      ['prodName','prodCategory','prodSku','prodPrice','prodStock','prodUnit','prodMinStock','prodDesc'].forEach(id=>$(id)?.addEventListener('input',()=>{pendingNewProductId=null;}));
      $('productForm')?.addEventListener('submit',async e=>{e.preventDefault();const btn=e.currentTarget.querySelector('[type="submit"]');btn.disabled=true;try{
        const id=val('editProductId'),price=Number(val('prodPrice')),stock=Number(val('prodStock')),min=Number(val('prodMinStock'));
        if(!val('prodName')||!Number.isFinite(price)||price<=0||!Number.isFinite(stock)||stock<0||!Number.isFinite(min)||min<0)throw new Error('Comprueba nombre, precio y existencias.');
        let newImage=imageUrl;if(selectedFile)newImage=await A.uploadImage(selectedFile,ctx.user.id,'products');
        const payload=A.productPayload({name:val('prodName'),category:val('prodCategory'),sku:val('prodSku'),price,stock,unit:val('prodUnit')||'Unit',min_stock:min,description:val('prodDesc'),image_url:newImage});
        let q=id?ctx.sb.from('products').update(payload).eq('id',id):ctx.sb.from('products').upsert({...payload,id:pendingNewProductId||(pendingNewProductId=A.uid())},{onConflict:'id'});const {error}=await q;A.fail(error);pendingNewProductId=null;A.closeModal('productModal');await refresh();A.notify(id?'Producto actualizado.':'Producto creado.','success');
      }catch(err){A.showError(err)}finally{btn.disabled=false}});
      ['inventorySearch','statusFilter','sortSelect'].forEach(id=>$(id)?.addEventListener(id==='inventorySearch'?'input':'change',renderInventory));
      $('categoriesPillsContainer')?.addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(!b)return;selectedCategory=b.dataset.category;document.querySelectorAll('.cat-pill').forEach(x=>x.classList.toggle('active',x===b));renderInventory();});
      $('gridViewBtn')?.addEventListener('click',()=>setView('grid'));$('listViewBtn')?.addEventListener('click',()=>setView('list'));
      $('productsGrid')?.addEventListener('click',productAction);$('inventoryTableBody')?.addEventListener('click',productAction);
      async function productAction(e){const b=e.target.closest('[data-id]');if(!b)return;const p=getProduct(b.dataset.id);if(!p)return;try{if(b.classList.contains('view-btn'))productDetails(p);else if(b.classList.contains('edit-btn'))openProduct(p);else if(b.classList.contains('delete-btn')){if(!confirm(`¿Archivar ${p.name}? Se conservarán las líneas de ventas anteriores.`))return;const {error}=await ctx.sb.from('products').update({archived:true}).eq('id',p.id);A.fail(error);await refresh();A.notify('Producto archivado.','success')}}catch(err){A.showError(err)}}
      $('modeInventoryBtn')?.addEventListener('click',()=>{ $('formModeInventory').style.display='block';$('formModeManual').style.display='none';$('modeInventoryBtn').classList.add('active');$('modeManualBtn').classList.remove('active');});
      $('modeManualBtn')?.addEventListener('click',()=>{ $('formModeInventory').style.display='none';$('formModeManual').style.display='block';$('modeManualBtn').classList.add('active');$('modeInventoryBtn').classList.remove('active');});
      $('addTocartInvBtn')?.addEventListener('click',()=>{const p=getProduct(val('saleProductSelect')),q=Number(val('saleQty'));if(!p||q<=0||!Number.isFinite(q))return A.notify('Selecciona un producto y cantidad válida.');const existing=cart.find(i=>i.product_id===p.id);const requested=q+(existing?.quantity||0);if(requested>p.stock)return A.notify(`Existencias insuficientes. Disponible: ${qtyFmt(p.stock)}.`);pendingSaleRequestId=null;if(existing)existing.quantity=requested;else cart.push({product_id:p.id,name:p.name,quantity:q,unit_price:Number(p.price)});renderCart();renderSaleCustomer();});
      $('addTocartManualBtn')?.addEventListener('click',()=>{const name=val('manualProdName'),quantity=Number(val('manualProdQty')),unit_price=Math.round(Number(val('manualProdPrice'))*100)/100;if(!name||quantity<=0||unit_price<0||!Number.isFinite(unit_price))return A.notify('Completa el artículo manual, la cantidad y el precio.');pendingSaleRequestId=null;cart.push({name,quantity,unit_price,manual:true});renderCart();renderSaleCustomer();$('manualProdName').value='';$('manualProdQty').value='1';$('manualProdPrice').value='';});
      $('cartItemsContainer')?.addEventListener('click',e=>{const b=e.target.closest('[data-remove-cart]');if(!b)return;pendingSaleRequestId=null;cart.splice(Number(b.dataset.removeCart),1);renderCart();renderSaleCustomer();});
      $('saleCustomerSelect')?.addEventListener('change',()=>{pendingSaleRequestId=null;renderSaleCustomer();});
      $('confirmFiadoSaleBtn')?.addEventListener('click',async()=>{const clientId=val('saleCustomerSelect');if(!clientId||!cart.length)return A.notify('Selecciona un cliente y agrega al menos un producto.');const btn=$('confirmFiadoSaleBtn');btn.disabled=true;try{const {error}=await ctx.sb.rpc('register_fiado_sale_mixed',{p_client_id:clientId,p_items:cart.filter(x=>!x.manual).map(x=>({product_id:x.product_id,quantity:x.quantity})),p_manual_items:cart.filter(x=>x.manual).map(x=>({name:x.name,quantity:x.quantity,unit_price:x.unit_price})),p_due_date:null,p_note:null,p_request_id:(pendingSaleRequestId||(pendingSaleRequestId=A.uid())),p_occurred_at:new Date().toISOString()});A.fail(error);pendingSaleRequestId=null;cart=[];renderCart();await refresh();document.querySelector('[data-tab="inventory"]')?.click();A.notify('Venta fiada registrada e inventario actualizado en una sola operación.','success');}catch(err){A.showError(err)}finally{btn.disabled=false}});
      document.querySelectorAll('.modal-backdrop').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('active')}));
      setView('grid');
    }catch(err){A.showError(err)}
  });
})();
