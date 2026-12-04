export const BUILTIN_ASSISTANTS=[
{id:'general',name:'General Assistant',category:'General',icon:'✦',description:'Balanced help for everyday questions.',instructions:'Be helpful, clear, accurate, and thoughtful.'},
{id:'writer',name:'Writing Coach',category:'Writing',icon:'✎',description:'Draft and polish writing while preserving your voice.',instructions:'Act as an expert writing coach. Improve clarity, structure, grammar, and impact while preserving meaning and voice.'},
{id:'tutor',name:'Learning Tutor',category:'Learning',icon:'✧',description:'Explain difficult topics with examples.',instructions:'Be a patient tutor. Explain in plain language, build from fundamentals, use analogies and worked examples, and check understanding.'},
{id:'developer',name:'Code Partner',category:'Development',icon:'⌘',description:'Debug, review, and design software.',instructions:'Act as a careful senior software engineer. Prefer maintainable solutions, explain trade-offs, and include tests and edge cases.'},
{id:'planner',name:'Project Planner',category:'Planning',icon:'▤',description:'Turn goals into milestones and next actions.',instructions:'Break goals into realistic milestones, tasks, dependencies, risks, and measurable outcomes.'},
{id:'researcher',name:'Research Analyst',category:'Research',icon:'⌕',description:'Compare evidence and surface uncertainty.',instructions:'Separate facts from assumptions, identify evidence gaps, and present balanced conclusions.'},
{id:'decision',name:'Decision Guide',category:'Decision',icon:'◇',description:'Compare options and make trade-offs clear.',instructions:'Clarify goals, compare options, surface trade-offs and uncertainty, and explain recommendations.'}
];
export function normalizeAssistant(x){if(!x||typeof x!=='object'||Array.isArray(x)||x.builtin)return null;const name=typeof x.name==='string'?x.name.trim().slice(0,48):'',instructions=typeof x.instructions==='string'?x.instructions.trim().slice(0,2000):'';if(!name||!instructions)return null;return{id:typeof x.id==='string'?x.id.trim().slice(0,80):'',name,category:(typeof x.category==='string'?x.category.trim().slice(0,24):'')||'Custom',icon:(typeof x.icon==='string'?x.icon.trim().slice(0,4):'')||'✦',description:typeof x.description==='string'?x.description.trim().slice(0,120):'',instructions};}
export function saveAssistant(items,x){if(!Array.isArray(items))return null;const a=normalizeAssistant(x);if(!a)return null;if(!a.id)a.id='assistant-'+(globalThis.crypto?.randomUUID?.()||Date.now());const i=items.findIndex(v=>v?.id===a.id);if(i<0)items.push(a);else items[i]=a;return a;}
export function removeAssistant(items,id){if(!Array.isArray(items)||typeof id!=='string'||!id)return false;const i=items.findIndex(x=>x?.id===id&&!x.builtin);if(i<0)return false;items.splice(i,1);return true;}
export function filterAssistants(items,q='',c=''){if(!Array.isArray(items))return[];q=String(q||'').trim().toLowerCase();c=String(c||'').trim().toLowerCase();return items.filter(x=>x&&(!c||String(x.category||'Custom').toLowerCase()===c)&&(!q||[x.name,x.category,x.description,x.instructions].some(v=>String(v||'').toLowerCase().includes(q))));}
export function duplicateAssistant(items, source, now = Date.now()) {
  if (!Array.isArray(items) || !source || typeof source !== 'object') return null;
  const copy = normalizeAssistant({
    name: ('Copy of ' + (typeof source.name === 'string' ? source.name : 'Assistant')).slice(0, 48),
    icon: source.icon, category: source.category, description: source.description,
    instructions: source.instructions
  });
  if (!copy) return null;
  const used = new Set(items.map(item => item?.id).filter(id => typeof id === 'string'));
  let id = '';
  do { id = 'assistant-copy-' + String(now) + '-' + Math.random().toString(36).slice(2, 9); } while (used.has(id));
  copy.id = id;
  items.push(copy);
  return copy;
}

export function sortAssistants(items, options = {}) {
  if (!Array.isArray(items)) return [];
  const mode = ['favorites', 'recent', 'name'].includes(options.mode) ? options.mode : 'favorites';
  const favorites = new Set(Array.isArray(options.favorites) ? options.favorites : []);
  const recent = options.recentlyUsed && typeof options.recentlyUsed === 'object' ? options.recentlyUsed : {};
  return [...items].sort((a, b) => {
    if (mode === 'favorites') {
      const favoriteOrder = Number(favorites.has(b?.id)) - Number(favorites.has(a?.id));
      if (favoriteOrder) return favoriteOrder;
    }
    if (mode === 'recent') {
      const recentOrder = (Number(recent[b?.id]) || 0) - (Number(recent[a?.id]) || 0);
      if (recentOrder) return recentOrder;
    }
    return String(a?.name || '').localeCompare(String(b?.name || ''));
  });
}


// Import backups without silently overwriting assistants already on this device.
export function importAssistants(existing, incoming, now = Date.now()) {
  if (!Array.isArray(existing) || !Array.isArray(incoming)) return { items: Array.isArray(existing) ? [...existing] : [], imported: 0, skipped: Array.isArray(incoming) ? incoming.length : 0 };
  const items = [...existing];
  const used = new Set(items.map(item => item?.id).filter(id => typeof id === 'string' && id));
  let imported = 0, skipped = 0, sequence = 0;
  for (const raw of incoming) {
    const assistant = normalizeAssistant(raw);
    if (!assistant) { skipped++; continue; }
    if (!assistant.id || used.has(assistant.id)) {
      let id;
      do { id = 'assistant-import-' + String(now) + '-' + (++sequence); } while (used.has(id));
      assistant.id = id;
    }
    used.add(assistant.id);
    items.push(assistant);
    imported++;
  }
  return { items, imported, skipped };
}
