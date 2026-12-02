(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    const A=window.FiaoApp;if(!A)return;const $=id=>document.getElementById(id),val=id=>$ (id)?.value?.trim()||'';
    let ctx,avatarUrl=null,selectedPhoto=null;
    function initials(name){const v=A.getInitials(name);$('largeInitials').textContent=v;$('userInitials').textContent=v;}
    function applyAvatar(url){avatarUrl=url||null;const img=$('profileImagePreview');img.src=avatarUrl||'';img.style.display=avatarUrl?'block':'none';$('largeInitials').style.display=avatarUrl?'none':'block';$('removePhotoBtn').style.display=avatarUrl?'inline-block':'none';if(avatarUrl)$('userInitials').innerHTML=`<img src="${A.esc(avatarUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;else initials(val('profFullName')||ctx.profile.full_name||ctx.user.email);}
    try{
      ctx=await A.startPrivatePage();if(!ctx)return;
      const {data:profile,error}=await ctx.sb.from('profiles').select('*').eq('id',ctx.user.id).single();A.fail(error);ctx.profile=profile;
      const name=profile.full_name||ctx.user.user_metadata?.full_name||'';
      $('profFullName').value=name;$('profEmail').value=ctx.user.email||'';$('profPhone').value=profile.phone||'';$('profStoreName').value=profile.store_name||'';$('profStoreCode').value=profile.store_code||'No asignado';$('profileDisplayName').textContent=name||'Usuario';$('profileStoreNameText').textContent=profile.store_name||'Negocio sin nombre';
      applyAvatar(profile.avatar_url);
      const ledger=await A.loadLedger(ctx.sb, ctx.profile);const counts=document.querySelectorAll('.profile-quick-stats .p-stat-item .p-num');if(counts[0])counts[0].textContent=ledger.clients.filter(c=>!c.archived).length;if(counts[1])counts[1].textContent=ledger.creditRows.filter(c=>c.balance>0).length;
      $('profileAvatarContainer')?.addEventListener('click',()=>$('profilePhotoInput').click());$('uploadPhotoBtn')?.addEventListener('click',()=>$('profilePhotoInput').click());
      $('profilePhotoInput')?.addEventListener('change',e=>{const f=e.target.files?.[0];if(!f)return;if(!f.type.startsWith('image/')||f.size>5*1024*1024){A.notify('Selecciona una imagen de hasta 5 MB.');e.target.value='';return;}selectedPhoto=f;const url=URL.createObjectURL(f);$('profileImagePreview').src=url;$('profileImagePreview').style.display='block';$('largeInitials').style.display='none';$('removePhotoBtn').style.display='inline-block';});
      $('removePhotoBtn')?.addEventListener('click',async()=>{try{selectedPhoto=null;applyAvatar(null);await A.setProfile(ctx.sb,ctx.user.id,{avatar_url:null});A.notify('Foto eliminada del perfil.','success')}catch(err){A.showError(err)}});
      $('profFullName')?.addEventListener('input',()=>{if(!avatarUrl)initials(val('profFullName'))});
      $('profileUpdateForm')?.addEventListener('submit',async e=>{e.preventDefault();const btn=$('saveProfileBtn');btn.disabled=true;try{
        const full_name=val('profFullName'),phone=val('profPhone'),store_name=val('profStoreName'),newEmail=val('profEmail').toLowerCase();if(!full_name)throw new Error('El nombre es obligatorio.');if(!newEmail||!/^\S+@\S+\.\S+$/.test(newEmail))throw new Error('Introduce un correo válido.');
        let newAvatar=avatarUrl;if(selectedPhoto)newAvatar=await A.uploadImage(selectedPhoto,ctx.user.id,'profile');
        const {error:updateError}=await ctx.sb.from('profiles').update({full_name,phone,store_name,avatar_url:newAvatar}).eq('id',ctx.user.id);A.fail(updateError);
        const {error:metadataError}=await ctx.sb.auth.updateUser({data:{full_name,store_name,phone}});A.fail(metadataError);
        let emailNotice='';if(newEmail!==ctx.user.email){const {error:emailError}=await ctx.sb.auth.updateUser({email:newEmail});A.fail(emailError);emailNotice=' Supabase enviará un mensaje de confirmación para el nuevo correo.';}
        ctx.profile={...ctx.profile,full_name,phone,store_name,avatar_url:newAvatar};selectedPhoto=null;$('profileDisplayName').textContent=full_name;$('profileStoreNameText').textContent=store_name||'Negocio sin nombre';$('profStoreCode').value=ctx.profile.store_code||'No asignado';applyAvatar(newAvatar);A.notify(`Perfil actualizado.${emailNotice}`,'success');
      }catch(err){A.showError(err)}finally{btn.disabled=false}});
    }catch(err){A.showError(err)}
  });
})();
