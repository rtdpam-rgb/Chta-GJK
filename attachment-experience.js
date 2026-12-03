/* Chta GJK v1.20 — validated local attachment previews.
   Files remain in this browser tab and are not uploaded or sent to an AI service. */
(() => {
  'use strict';
  const input=document.querySelector('#fileInput');
  const tray=document.querySelector('#attachmentTray');
  const composer=document.querySelector('.composer');
  const picker=document.querySelector('#cameraPick');
  if(!input||!tray||!composer)return;
  const MAX_FILES=8,MAX_FILE_BYTES=20*1024*1024,MAX_TOTAL_BYTES=40*1024*1024;
  let selected=[],objectUrls=[];
  const toast=message=>{
    const el=document.querySelector('#toast');if(!el)return;
    el.textContent=message;el.classList.remove('hidden');
    clearTimeout(el._gjkTimer);el._gjkTimer=setTimeout(()=>el.classList.add('hidden'),2800);
  };
  const formatSize=bytes=>bytes<1024?bytes+' B':bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(1)+' MB';
  const iconFor=file=>file.type==='application/pdf'?'PDF':file.type.startsWith('image/')?'IMG':file.type.includes('word')||/\.docx?$/i.test(file.name)?'DOC':file.type.includes('spreadsheet')||/\.csv$/i.test(file.name)?'CSV':'FILE';
  const revokeUrls=()=>{objectUrls.forEach(url=>URL.revokeObjectURL(url));objectUrls=[];};
  let preview=null;
  function closePreview(){if(!preview)return;preview.classList.add('hidden');preview.querySelector('iframe')?.removeAttribute('src');preview.querySelector('img')?.removeAttribute('src');}
  function ensurePreview(){
    if(preview)return preview;
    preview=document.createElement('section');preview.className='gjk-file-preview hidden';preview.setAttribute('role','dialog');preview.setAttribute('aria-modal','true');preview.setAttribute('aria-labelledby','gjkPreviewTitle');
    preview.innerHTML='<div class="gjk-file-preview-card"><header><strong id="gjkPreviewTitle">File preview</strong><button type="button" aria-label="Close preview">×</button></header><div class="gjk-file-preview-content"></div><footer><span class="gjk-preview-meta"></span><button type="button" class="gjk-preview-close">Close</button></footer></div>';
    document.body.append(preview);
    preview.querySelector('header button').addEventListener('click',closePreview);
    preview.querySelector('.gjk-preview-close').addEventListener('click',closePreview);
    preview.addEventListener('click',event=>{if(event.target===preview)closePreview();});
    document.addEventListener('keydown',event=>{if(event.key==='Escape')closePreview();});
    return preview;
  }
  function openPreview(file){
    const box=ensurePreview(),content=box.querySelector('.gjk-file-preview-content');
    content.replaceChildren();
    const title=box.querySelector('#gjkPreviewTitle');title.textContent=file.name;
    box.querySelector('.gjk-preview-meta').textContent=formatSize(file.size)+' · '+(file.type||'Unknown file type');
    const url=URL.createObjectURL(file);objectUrls.push(url);
    if(file.type.startsWith('image/')){const image=document.createElement('img');image.alt=file.name;image.src=url;content.append(image);}
    else if(file.type==='application/pdf'){const frame=document.createElement('iframe');frame.title='PDF preview: '+file.name;frame.src=url;content.append(frame);}
    else {const info=document.createElement('div');info.className='gjk-preview-file-info';info.textContent='Preview is not available for this file type. The file is selected locally: '+file.name;content.append(info);}
    box.classList.remove('hidden');
  }
  function render(){
    revokeUrls();tray.replaceChildren();tray.classList.toggle('hidden',selected.length===0);
    if(!selected.length)return;
    const summary=document.createElement('div');summary.className='gjk-attachment-summary';summary.textContent=selected.length+' file'+(selected.length===1?'':'s')+' · '+formatSize(selected.reduce((sum,file)=>sum+file.size,0));
    const clear=document.createElement('button');clear.type='button';clear.className='gjk-clear-files';clear.textContent='Remove all';clear.addEventListener('click',()=>{selected=[];render();toast('All attachments removed.');});
    tray.append(summary,clear);
    selected.forEach((file,index)=>{
      const chip=document.createElement('div');chip.className='attachment-chip gjk-file-chip';
      if(file.type.startsWith('image/')){const image=document.createElement('img');image.className='gjk-file-thumb';image.alt='';image.src=URL.createObjectURL(file);objectUrls.push(image.src);chip.append(image);}
      else {const symbol=document.createElement('span');symbol.className='file-symbol';symbol.textContent=iconFor(file);chip.append(symbol);}
      const details=document.createElement('span');details.className='gjk-file-details';
      const name=document.createElement('button');name.type='button';name.className='gjk-file-open';name.textContent=file.name;name.title='Preview '+file.name;name.addEventListener('click',()=>openPreview(file));
      const size=document.createElement('small');size.textContent=formatSize(file.size);
      details.append(name,size);
      const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove '+file.name);remove.addEventListener('click',()=>{selected.splice(index,1);render();});
      chip.append(details,remove);tray.append(chip);
    });
  }
  function addFiles(fileList){
    const incoming=[...fileList].filter(file=>file instanceof File);
    let added=0;
    for(const file of incoming){
      if(selected.length>=MAX_FILES){toast('Maximum '+MAX_FILES+' attachments per message.');break;}
      if(file.size>MAX_FILE_BYTES){toast(file.name+' exceeds the 20 MB per-file limit.');continue;}
      if(selected.reduce((sum,item)=>sum+item.size,0)+file.size>MAX_TOTAL_BYTES){toast('Total attachment size cannot exceed 40 MB.');continue;}
      if(selected.some(item=>item.name===file.name&&item.size===file.size&&item.lastModified===file.lastModified)){toast(file.name+' is already attached.');continue;}
      selected.push(file);added++;
    }
    render();
    if(added)window.dispatchEvent(new CustomEvent('chta-gjk:attachments-changed',{detail:{count:selected.length,added}}));
    if(added)toast(added+' file'+(added===1?'':'s')+' added to local preview.');
  }
  input.addEventListener('change',event=>{event.stopImmediatePropagation();addFiles(input.files);input.value='';},true);
  picker?.addEventListener('click',()=>{input.accept='image/*';input.setAttribute('capture','environment');},true);
  document.querySelectorAll('#attachMenu [data-file]:not(#cameraPick)').forEach(button=>button.addEventListener('click',()=>input.removeAttribute('capture'),true));
  ['dragenter','dragover'].forEach(type=>composer.addEventListener(type,event=>{event.preventDefault();composer.classList.add('gjk-drag-active');}));
  ['dragleave','drop'].forEach(type=>composer.addEventListener(type,event=>{event.preventDefault();if(type==='drop')addFiles(event.dataTransfer?.files||[]);composer.classList.remove('gjk-drag-active');}));
  document.addEventListener('paste',event=>{
    const images=[...(event.clipboardData?.items||[])].filter(item=>item.type.startsWith('image/')).map(item=>item.getAsFile()).filter(Boolean);
    if(images.length)addFiles(images.map((file,index)=>new File([file],'pasted-image-'+(selected.length+index+1)+'.png',{type:file.type||'image/png'})));
  });
  window.ChtaGJKAttachments={get count(){return selected.length;},clear(){selected=[];closePreview();render();},list(){return selected.map(file=>({name:file.name,type:file.type,size:file.size}));},preview(index){if(selected[index])openPreview(selected[index]);}};
  window.addEventListener('beforeunload',revokeUrls);
})();
