/* Chta GJK v1.20 — printable conversation export (Save as PDF via browser). */
(() => {
  'use strict';
  const button=document.querySelector('#exportPdf');
  if(!button)return;
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  button.addEventListener('click',()=>{
    const rows=[...document.querySelectorAll('#messages .message')];
    if(!rows.length){const toast=document.querySelector('#toast');if(toast){toast.textContent='There is no conversation to export yet.';toast.classList.remove('hidden');setTimeout(()=>toast.classList.add('hidden'),2400);}return;}
    const title=document.querySelector('.history-item.selected .history-title')?.textContent?.trim()||'Chta GJK Conversation';
    const body=rows.map(row=>{
      const who=row.classList.contains('user')?'You':'Chta GJK';
      const text=row.querySelector('.bubble')?.innerText||'';
      return '<article><h2>'+who+'</h2><p>'+escapeHtml(text).replace(/\n/g,'<br>')+'</p></article>';
    }).join('');
    const page='<!doctype html><html><head><meta charset="utf-8"><title>'+escapeHtml(title)+'</title><style>body{font:14px/1.65 system-ui,sans-serif;color:#202536;max-width:850px;margin:40px auto;padding:0 24px}header{border-bottom:2px solid #ddd;margin-bottom:28px;padding-bottom:14px}h1{font-size:24px}article{break-inside:avoid;border-bottom:1px solid #e5e7eb;padding:12px 0}h2{font-size:12px;color:#5d63a8;margin:0 0 5px}p{white-space:normal;overflow-wrap:anywhere;margin:0}@media print{body{margin:18mm auto;padding:0}button{display:none}}</style></head><body><header><h1>'+escapeHtml(title)+'</h1><small>Exported from Chta GJK · '+new Date().toLocaleString()+'</small></header>'+body+'<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),250));<\/script></body></html>';
    const popup=window.open('','_blank');
    if(!popup){const toast=document.querySelector('#toast');if(toast){toast.textContent='Allow pop-ups to export this conversation as PDF.';toast.classList.remove('hidden');setTimeout(()=>toast.classList.add('hidden'),2800);}return;}
    popup.document.open();popup.document.write(page);popup.document.close();
  });
})();
