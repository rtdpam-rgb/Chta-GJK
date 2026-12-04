/* Chta GJK — reusable prompt templates and quick prompts. */
(() => {
  const KEY = 'chta-gjk-prompt-templates-v1';
  const input = document.querySelector('#promptInput');
  const trigger = document.querySelector('#quickPromptsOpen');
  if (!input || !trigger) return;

  const builtins = [
    {id:'write',title:'Polish my writing',category:'Writing',prompt:'Act as an expert editor. Improve the text below for clarity, flow, grammar and impact while preserving my meaning and voice. Explain any important changes.\n\n[Paste text here]'},
    {id:'summarize',title:'Summarize clearly',category:'Work',prompt:'Summarize the material below. Start with a one-paragraph overview, then list the key points, decisions, action items and any uncertainties.\n\n[Paste material here]'},
    {id:'learn',title:'Teach me a topic',category:'Learning',prompt:'Teach me [topic] from the ground up. Use plain language, a practical analogy, a worked example, and finish with five questions to check my understanding.'},
    {id:'brainstorm',title:'Brainstorm ideas',category:'Creative',prompt:'Help me brainstorm ideas for [goal]. Give me a diverse set of options, including practical, unusual and ambitious ideas. Briefly explain the upside and trade-off of each.'},
    {id:'plan',title:'Build an action plan',category:'Planning',prompt:'Turn this goal into a realistic action plan: [goal]. Break it into milestones, concrete tasks, estimated effort, dependencies and a simple way to track progress.'},
    {id:'debug',title:'Debug with me',category:'Development',prompt:'Help me debug this issue. First identify likely causes, then suggest the smallest diagnostic steps. Do not assume missing details; ask for them when needed.\n\nProblem / error:\n[Paste details]\n\nRelevant code:\n[Paste code]'},
    {id:'compare',title:'Compare options',category:'Decision',prompt:'Compare these options for [decision]. Use criteria that matter, show trade-offs in a compact table, call out unknowns, and give a reasoned recommendation based on the priorities I provide.\n\nOptions: [List options]\nPriorities: [List priorities]'},
    {id:'email',title:'Draft a professional email',category:'Writing',prompt:'Draft a concise, professional email about [subject]. Audience: [recipient]. Desired outcome: [outcome]. Use a clear subject line and a friendly, direct tone.'}
  ];

  function readCustom() {
    try { const value = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(value) ? value.filter(x => x && typeof x.title === 'string' && typeof x.prompt === 'string') : []; }
    catch { return []; }
  }
  function saveCustom(items) { localStorage.setItem(KEY, JSON.stringify(items.slice(-100))); }
  const style = document.createElement('style');
  style.textContent = `
    .prompt-library{position:fixed;z-index:120;inset:0;background:#030611b8;backdrop-filter:blur(8px);display:grid;place-items:center;padding:18px}
    .prompt-library[hidden]{display:none}.prompt-library-card{width:min(760px,100%);max-height:min(780px,90dvh);overflow:auto;background:var(--panel,#10162b);border:1px solid var(--line,rgba(174,190,255,.11));border-radius:18px;box-shadow:var(--shadow,0 18px 60px #02040c80);padding:20px}
    .prompt-library-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.prompt-library-head h2{font:700 20px Manrope,sans-serif;margin:3px 0 16px}.prompt-library-head small{color:var(--muted,#929bb8);letter-spacing:1.4px;font-size:10px}
    .prompt-library-close,.prompt-library button{font:inherit;cursor:pointer}.prompt-library-close{border:0;background:transparent;color:var(--muted,#929bb8);font-size:24px}
    .prompt-library-tools{display:flex;gap:8px;margin-bottom:14px}.prompt-library-tools input,.prompt-library-form input,.prompt-library-form textarea{min-width:0;flex:1;background:#080e20;border:1px solid var(--line);border-radius:10px;padding:10px;color:var(--text);font:inherit}
    .prompt-library-tools select{background:#080e20;color:var(--text);border:1px solid var(--line);border-radius:10px;padding:8px}
    .prompt-library-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.prompt-template{border:1px solid var(--line);border-radius:12px;padding:13px;background:#ffffff05;min-width:0}.prompt-template h3{font-size:13px;margin:0 0 5px}.prompt-template small{color:var(--muted);font-size:10px}.prompt-template p{font-size:11px;line-height:1.5;color:var(--muted);max-height:54px;overflow:hidden;white-space:pre-wrap;margin:8px 0 12px}.prompt-template-actions{display:flex;gap:7px}.prompt-template-actions button,.prompt-library-form button{border:1px solid var(--line);background:#8872ff20;border-radius:8px;padding:7px 10px;font-size:11px}.prompt-template-actions .remove{background:transparent;color:#f49b9b}
    .prompt-library-form{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px;padding-top:15px;border-top:1px solid var(--line)}.prompt-library-form input,.prompt-library-form textarea{width:100%}.prompt-library-form textarea{grid-column:1/-1;min-height:88px;resize:vertical}.prompt-library-form button{justify-self:start}.prompt-library-empty{color:var(--muted);font-size:12px;padding:20px;text-align:center}
    @media(max-width:560px){.prompt-library-grid{grid-template-columns:1fr}.prompt-library-card{padding:15px}.prompt-library-tools{flex-wrap:wrap}.prompt-library-tools input{flex-basis:100%}}
  `;
  document.head.append(style);
  const modal = document.createElement('section');
  modal.className = 'prompt-library';
  modal.hidden = true;
  modal.setAttribute('role','dialog');
  modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-label','Prompt templates');
  modal.innerHTML = `<div class="prompt-library-card"><div class="prompt-library-head"><div><small>YOUR PROMPT TOOLKIT</small><h2>Templates & quick prompts</h2></div><button class="prompt-library-close" type="button" aria-label="Close">×</button></div><div class="prompt-library-tools"><input type="search" placeholder="Find a template…" aria-label="Search templates"><select aria-label="Filter category"><option value="">All categories</option></select></div><div class="prompt-library-grid"></div><form class="prompt-library-form"><input name="title" maxlength="60" placeholder="Template name" aria-label="Template name" required><input name="category" maxlength="30" placeholder="Category (e.g. Work)" aria-label="Category"><textarea name="prompt" maxlength="5000" placeholder="Write your reusable prompt…" aria-label="Prompt text" required></textarea><button type="submit">＋ Save custom template</button></form></div>`;
  document.body.append(modal);
  const grid = modal.querySelector('.prompt-library-grid');
  const search = modal.querySelector('input[type="search"]');
  const category = modal.querySelector('select');
  const customForm = modal.querySelector('form');
  function allTemplates() { return [...builtins, ...readCustom()]; }
  function refreshCategories() {
    const current = category.value;
    const values = [...new Set(allTemplates().map(item => item.category || 'Custom'))].sort();
    category.innerHTML = '<option value="">All categories</option>' + values.map(value => '<option></option>').join('');
    [...category.options].forEach((option,index) => { if(index) option.textContent = values[index-1], option.value = values[index-1]; });
    category.value = values.includes(current) ? current : '';
  }
  function render() {
    const query = search.value.trim().toLowerCase();
    const selectedCategory = category.value;
    const items = allTemplates().filter(item => (!selectedCategory || (item.category || 'Custom') === selectedCategory) && (!query || (item.title+' '+item.category+' '+item.prompt).toLowerCase().includes(query)));
    grid.innerHTML = '';
    if (!items.length) { grid.innerHTML = '<div class="prompt-library-empty">No matching templates. Add your own below.</div>'; return; }
    items.forEach(item => {
      const card = document.createElement('article');
      card.className = 'prompt-template';
      const title = document.createElement('h3'); title.textContent = item.title;
      const tag = document.createElement('small'); tag.textContent = item.category || 'Custom';
      const preview = document.createElement('p'); preview.textContent = item.prompt;
      const actions = document.createElement('div'); actions.className = 'prompt-template-actions';
      const use = document.createElement('button'); use.type='button'; use.textContent='Use prompt'; use.addEventListener('click',()=>{input.value = input.value.trim() ? input.value.replace(/\s+$/,'')+'\n\n'+item.prompt : item.prompt; input.dispatchEvent(new Event('input',{bubbles:true})); input.focus(); close();});
      actions.append(use);
      if (item.custom) { const remove = document.createElement('button'); remove.type='button'; remove.className='remove'; remove.textContent='Delete'; remove.addEventListener('click',()=>{saveCustom(readCustom().filter(entry=>entry.id!==item.id));refreshCategories();render();}); actions.append(remove); }
      card.append(title,tag,preview,actions); grid.append(card);
    });
  }
  function open() { refreshCategories(); render(); modal.hidden=false; search.focus(); }
  function close() { modal.hidden=true; trigger.focus(); }
  trigger.addEventListener('click',open);
  modal.querySelector('.prompt-library-close').addEventListener('click',close);
  modal.addEventListener('click',event=>{if(event.target===modal)close();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!modal.hidden)close();});
  search.addEventListener('input',render); category.addEventListener('change',render);
  customForm.addEventListener('submit',event=>{
    event.preventDefault();
    const data=new FormData(customForm), title=String(data.get('title')||'').trim(), prompt=String(data.get('prompt')||'').trim();
    if(!title||!prompt)return;
    const items=readCustom(); items.push({id:globalThis.crypto?.randomUUID?.()||'custom-'+Date.now(),title,category:String(data.get('category')||'Custom').trim()||'Custom',prompt,custom:true});
    try { saveCustom(items); customForm.reset(); refreshCategories(); render(); }
    catch { window.alert('Could not save this template. Browser storage may be full.'); }
  });
  refreshCategories();
})();