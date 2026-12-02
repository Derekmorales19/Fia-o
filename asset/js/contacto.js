(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    const A=window.FiaoApp;
    const faqItems=[...document.querySelectorAll('.faq-item')],search=document.getElementById('faqSearchInput'),buttons=[...document.querySelectorAll('.faq-categories-row .filter-btn')];
    let category='all';
    function filterFaq(){const term=(search?.value||'').toLocaleLowerCase();faqItems.forEach(item=>{const okCategory=category==='all'||item.dataset.category===category;const okTerm=item.textContent.toLocaleLowerCase().includes(term);item.style.display=okCategory&&okTerm?'block':'none';});}
    faqItems.forEach(item=>item.querySelector('.faq-question')?.addEventListener('click',()=>{const active=item.classList.contains('active');faqItems.forEach(x=>x.classList.remove('active'));if(!active)item.classList.add('active')}));
    buttons.forEach(b=>b.addEventListener('click',()=>{category=b.dataset.category;buttons.forEach(x=>x.classList.toggle('active',x===b));filterFaq()}));search?.addEventListener('input',filterFaq);
    if(!A)return;
    const form=document.getElementById('supportContactForm');
    form?.addEventListener('submit',async e=>{e.preventDefault();const btn=document.getElementById('sendSupportBtn');btn.disabled=true;const old=btn.textContent;btn.textContent='Enviando…';try{
      const sb=A.client(),name=document.getElementById('suppName').value.trim(),email=document.getElementById('suppEmail').value.trim().toLowerCase(),subject=document.getElementById('suppSubject').value,message=document.getElementById('suppMessage').value.trim();
      if(!name||!email||!subject||message.length<10)throw new Error('Completa los campos; el mensaje debe tener al menos 10 caracteres.');
      const {data:{user}}=await sb.auth.getUser().catch(()=>({data:{user:null}}));
      const {error}=await sb.from('contact_messages').insert({user_id:user?.id||null,name,email,subject,message});A.fail(error);form.reset();A.notify('Mensaje guardado en el sistema de soporte. Esto no envía un correo automáticamente.','success');
    }catch(err){A.showError(err)}finally{btn.disabled=false;btn.textContent=old}});
    // El widget no tiene un servicio de IA asociado; no simula respuestas.
    const toggle=document.getElementById('aiChatToggleBtn'),banner=document.getElementById('openAiChatBannerBtn'),panel=document.getElementById('aiChatWindow'),close=document.getElementById('aiCloseChatBtn'),reset=document.getElementById('aiResetChatBtn'),send=document.getElementById('aiChatSendBtn'),input=document.getElementById('aiChatInput'),messages=document.getElementById('aiChatMessages');
    const showChat=()=>{panel?.classList.add('active');if(messages)messages.innerHTML='<div class="ai-msg bot"><p>El asistente de IA todavía no está conectado a un servicio seguro. Utiliza las preguntas frecuentes o el formulario de soporte.</p></div>';};
    toggle?.addEventListener('click',showChat);banner?.addEventListener('click',showChat);close?.addEventListener('click',()=>panel?.classList.remove('active'));reset?.addEventListener('click',showChat);
    const unavailable=()=>{if(!input?.value.trim())return;messages?.insertAdjacentHTML('beforeend','<div class="ai-msg bot"><p>La atención automática aún no está disponible. Envía tu consulta mediante el formulario de soporte.</p></div>');input.value='';};send?.addEventListener('click',unavailable);input?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();unavailable()}});
    A.initPreferences();
  });
})();
