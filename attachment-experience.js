/* Chta GJK v1.8 — attachment interaction layer.
   Local file previews only: files are not uploaded or sent to an AI service. */
(() => {
  'use strict';
  const input=document.querySelector('#fileInput');
  const tray=document.querySelector('#attachmentTray');
  const composer=document.querySelector('.composer');
  const picker=document.querySelector('#cameraPick');
  if(!input||!tray||!composer)return;
  let selected=[];let objectUrls=[];
  const formatSize=bytes=>bytes<1024?bytes+' B':bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(1)+' MB';
  const render=()=>{
    objectUrls.forEach(url=>URL.revokeObjectURL(url));objectUrls=[];
    tray.replaceChildren();
    tray.classList.toggle('hidden',selected.length===0);
    selected.forEach((file,index)=>{
      const chip=document.createElement('div');chip.className='attachment-chip gjk-file-chip';
      if(file.type.startsWith('image/')){
        const image=document.createElement('img');image.className='gjk-file-thumb';image.alt='';image.src=URL.createObjectURL(file);objectUrls.push(image.src);chip.append(image);
      } else {
        const symbol=document.createElement('span');symbol.className='file-symbol';symbol.textContent='▤';chip.append(symbol);
      }
      const details=document.createElement('span');details.className='gjk-file-details';
      const name=document.createElement('span');name.className='file-name';name.textContent=file.name;name.title=file.name;
      const size=document.createElement('small');size.textContent=formatSize(file.size);
      details.append(name,size);
      const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove '+file.name);
      remove.addEventListener('click',()=>{selected.splice(index,1);render();});
      chip.append(details,remove);tray.append(chip);
    });
  };
  const addFiles=files=>{
    const incoming=[...files].filter(file=>file instanceof File);
    const remaining=Math.max(0,8-selected.length);
    if(incoming.length>remaining)window.alert('You can preview up to 8 files at a time.');
    const accepted=incoming.slice(0,remaining);
    const maxBytes=20*1024*1024;
    accepted.forEach(file=>{
      if(file.size>maxBytes){window.alert(file.name+' is larger than 20 MB and was skipped.');return;}
      if(!selected.some(item=>item.name===file.name&&item.size===file.size&&item.lastModified===file.lastModified))selected.push(file);
    });
    render();
    if(accepted.length)window.dispatchEvent(new CustomEvent('chta-gjk:attachments-changed',{detail:{count:selected.length}}));
  };
  input.addEventListener('change',event=>{
    event.stopImmediatePropagation();addFiles(input.files);input.value='';
  },true);
  picker?.addEventListener('click',()=>{input.accept='image/*';input.setAttribute('capture','environment');},true);
  document.querySelectorAll('#attachMenu [data-file]:not(#cameraPick)').forEach(button=>button.addEventListener('click',()=>input.removeAttribute('capture'),true));
  ['dragenter','dragover'].forEach(type=>composer.addEventListener(type,event=>{
    event.preventDefault();composer.classList.add('gjk-drag-active');
  }));
  ['dragleave','drop'].forEach(type=>composer.addEventListener(type,event=>{
    event.preventDefault();
    if(type==='drop')addFiles(event.dataTransfer?.files||[]);
    composer.classList.remove('gjk-drag-active');
  }));
  document.addEventListener('paste',event=>{
    const images=[...(event.clipboardData?.items||[])].filter(item=>item.type.startsWith('image/')).map(item=>item.getAsFile()).filter(Boolean);
    if(images.length){addFiles(images.map((file,index)=>new File([file],'pasted-image-'+(selected.length+index+1)+'.png',{type:file.type||'image/png'})));const toast=document.querySelector('#toast');if(toast){toast.textContent='Pasted image added to local preview';toast.classList.remove('hidden');setTimeout(()=>toast.classList.add('hidden'),2200);}}
  });
  window.ChtaGJKAttachments={get count(){return selected.length;},clear(){selected=[];render();},list(){return selected.map(file=>({name:file.name,type:file.type,size:file.size}));}};
})();
