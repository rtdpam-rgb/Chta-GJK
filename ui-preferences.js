/* Chta GJK local UI preferences — stored only in this browser. */
(() => {
  'use strict';
  const KEY='cgjk-ui-preferences-v1';
  const defaults={theme:'dark',accent:'violet',language:'auto'};
  let prefs={...defaults};
  try{prefs={...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
  const root=document.documentElement;
  const palettes={
    violet:{accent:'#8872ff',soft:'#8872ff2b',glow:'#8872ff55',cyan:'#35d8e8'},
    blue:{accent:'#5798ff',soft:'#5798ff2b',glow:'#5798ff55',cyan:'#55c9f2'},
    emerald:{accent:'#22b88a',soft:'#22b88a2b',glow:'#22b88a55',cyan:'#68d9b5'},
    rose:{accent:'#e879a5',soft:'#e879a52b',glow:'#e879a555',cyan:'#f2a1bf'}
  };
  function save(){try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}}
  function apply(){
    const theme=prefs.theme||'dark';
    const light=theme==='light'||(theme==='system'&&matchMedia('(prefers-color-scheme: light)').matches);
    document.body.classList.toggle('light',light);
    const p=palettes[prefs.accent]||palettes.violet;
    root.style.setProperty('--accent',p.accent);
    root.style.setProperty('--accent-soft',p.soft);
    root.style.setProperty('--accent-glow',p.glow);
    root.style.setProperty('--accent-cyan',p.cyan);
    root.dataset.accent=prefs.accent||'violet';
    root.lang=prefs.language==='hi'?'hi':prefs.language==='en'?'en':'en';
    const themeSelect=document.getElementById('themeSelect');
    const accentSelect=document.getElementById('accentSelect');
    const languageSelect=document.getElementById('languageSelect');
    if(themeSelect)themeSelect.value=theme;
    if(accentSelect)accentSelect.value=prefs.accent;
    if(languageSelect)languageSelect.value=prefs.language;
  }
  document.addEventListener('change',event=>{
    const el=event.target;
    if(el.id==='themeSelect'&&['dark','light','system'].includes(el.value)){prefs.theme=el.value;save();apply();}
    if(el.id==='accentSelect'&&palettes[el.value]){prefs.accent=el.value;save();apply();}
    if(el.id==='languageSelect'&&['auto','en','hi'].includes(el.value)){prefs.language=el.value;save();apply();window.toast?.('Language preference saved');}
  });
  const observer=new MutationObserver(apply);
  const settings=document.getElementById('settingsContent');
  if(settings)observer.observe(settings,{childList:true,subtree:true});
  document.getElementById('themeToggle')?.addEventListener('click',()=>{
    prefs.theme=document.body.classList.contains('light')?'light':'dark';save();apply();
  });
  apply();
  window.ChtaGJKPreferences={get:()=>({...prefs}),reset:()=>{prefs={...defaults};save();apply();}};
})();
