import { updateLibraryItem, filterLibraryItems, setLibraryCategory } from './workspace-utils.mjs';
(() => {
  'use strict';
  const PROJECTS_KEY = 'chta-gjk-projects-v1';
  const LIBRARY_KEY = 'chta-gjk-library-v1';
  const ACTIVE_PROJECT_KEY = 'chta-gjk-active-project-v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[char]);
  const read = key => {
    try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; }
    catch { return []; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { notify('Storage is full or unavailable in this browser.'); return false; }
  };
  const notify = message => {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.add('hidden'), 2400);
  };
  const activeProject = () => localStorage.getItem(ACTIVE_PROJECT_KEY) || '';
  const setActiveProject = id => {
    if (id) localStorage.setItem(ACTIVE_PROJECT_KEY, id);
    else localStorage.removeItem(ACTIVE_PROJECT_KEY);
  };
  const panel = () => $('#settingsContent');
  let expandedProjectId = '';
  let editingLibraryId = '';
  let currentLibraryScope = '';
  const selectedLibraryIds = new Set();

  function renderProjects() {
    const projects = read(PROJECTS_KEY);
    const active = activeProject();
    panel().innerHTML = `
      <div class="workspace-heading"><div><h3>Projects</h3><p>Keep related conversations and working notes organized around a goal.</p></div><span class="workspace-count">${projects.length} project${projects.length === 1 ? '' : 's'}</span></div>
      <form id="projectCreateForm" class="workspace-form">
        <label>Project name<input name="name" maxlength="60" placeholder="e.g. Website redesign" required></label>
        <label>What are you working on?<textarea name="description" maxlength="240" rows="2" placeholder="Add a short goal or description (optional)"></textarea></label>
        <button class="workspace-primary" type="submit">＋ Create project</button>
      </form>
      <div class="workspace-list" id="projectList">${projects.length ? projects.map(project => `
        <article class="workspace-item ${project.id === active ? 'is-active' : ''}" data-project-id="${esc(project.id)}">
          <div class="workspace-item-icon">▱</div><div class="workspace-item-copy"><strong>${esc(project.name)}</strong><p>${esc(project.description || 'No description yet')}</p><small>${project.id === active ? 'Currently active' : 'Local workspace'} · ${(window.ChtaGJKHistory?.listProjectChats(project.id) || []).length} chats</small></div>
          <div class="workspace-item-actions"><button type="button" data-project-action="open">${project.id === active ? 'Active' : 'Open'}</button><button type="button" data-project-action="view-chats">${expandedProjectId === project.id ? 'Hide chats' : 'View chats'}</button><button type="button" data-project-action="new-chat">＋ New chat</button><button type="button" data-project-action="add-chat">Add current chat</button><button type="button" class="workspace-danger" data-project-action="delete" aria-label="Delete ${esc(project.name)}">×</button></div>
          ${expandedProjectId === project.id ? `<div class="project-chat-list">${(window.ChtaGJKHistory?.listProjectChats(project.id) || []).map(chat => `<button type="button" class="project-chat-link" data-project-chat-id="${esc(chat.id)}">${esc(chat.title || 'New chat')}</button>`).join('') || '<small>No chats in this project yet.</small>'}</div>` : ''}
        </article>`).join('') : '<div class="workspace-empty"><b>Your first project starts here.</b>Create a project to give a larger goal its own organized space.</div>'}</div>
      <p class="workspace-footnote">Projects are saved locally in this browser. Cloud sync and automatic chat grouping are not connected yet.</p>`;
  }

  function renderLibrary(scope = currentLibraryScope) {
    currentLibraryScope = scope;
    const allItems = read(LIBRARY_KEY);
    const items = scope ? allItems.filter(item => (item.category || 'General').toLowerCase() === scope.toLowerCase()) : allItems;
    const editing = items.find(item => item.id === editingLibraryId);
    for (const id of [...selectedLibraryIds]) if (!items.some(item => item.id === id)) selectedLibraryIds.delete(id);
    const categories = [...new Set(['General', 'Work', 'Study', 'Ideas', 'Reference', ...items.map(item => item.category || 'General')])].sort((a, b) => a.localeCompare(b));
    const categoryOptions = () => categories.map(category => `<option value="${esc(category)}">${esc(category)}</option>`).join('');
    const categoryDatalist = `<datalist id="libraryCategoryOptions">${categoryOptions()}</datalist>`;
    panel().innerHTML = `
      <div class="workspace-heading"><div><h3>${scope ? 'Bookmarks' : 'Library'}</h3><p>${scope ? 'Your bookmarked AI responses, collected in one easy-to-search place.' : 'Save useful notes and reference material for quick access.'}</p></div><div class="workspace-item-actions"><span class="workspace-count">${items.length} ${scope ? 'bookmarked' : 'saved'}</span><button type="button" data-library-action="export" ${items.length ? "" : "disabled"}>Export backup</button><button type="button" data-library-action="import">Import backup</button><input id="libraryBackupInput" type="file" accept=".json,application/json" hidden></div></div>
      <div class="workspace-form library-filters"><label>Search Library<input id="librarySearchInput" type="search" placeholder="Search titles and notes..."></label>${scope ? '' : `<label>Filter by category<select id="libraryCategoryFilter"><option value="">All categories</option>${categoryOptions()}</select></label>`}</div>${categoryDatalist}
      ${scope ? '' : `<form id="librarySaveForm" class="workspace-form">
        <label>Title<input name="title" maxlength="80" placeholder="Give this note a title" required></label>
        <label>Category<input name="category" maxlength="40" list="libraryCategoryOptions" value="General" placeholder="e.g. Work or a new category"></label>
        <label>Note or reference<textarea name="body" maxlength="6000" rows="4" placeholder="Paste useful text, links, prompts or research notes..." required></textarea></label>
        <button class="workspace-primary" type="submit">＋ Save to Library</button>
      </form>`}
      ${editing ? `<form id="libraryEditForm" class="workspace-form" data-library-edit-id="${esc(editing.id)}"><label>Edit title<input name="title" maxlength="80" value="${esc(editing.title)}" required></label><label>Category<input name="category" maxlength="40" list="libraryCategoryOptions" value="${esc(editing.category || 'General')}" placeholder="e.g. Work or a new category"></label><label>Edit note or reference<textarea name="body" maxlength="6000" rows="5" required>${esc(editing.body)}</textarea></label><div class="workspace-item-actions"><button class="workspace-primary" type="submit">Save changes</button><button type="button" data-library-action="cancel-edit">Cancel</button></div></form>` : ''}
      <div class="workspace-item-actions library-bulk-actions"><label><input type="checkbox" id="librarySelectAll" aria-label="Select all items"> Select all</label><span id="librarySelectionCount">${selectedLibraryIds.size} selected</span><input id="libraryBulkCategory" maxlength="40" list="libraryCategoryOptions" placeholder="Set category…" aria-label="Category for selected notes" style="width:130px" ${selectedLibraryIds.size ? '' : 'disabled'}><button type="button" data-library-action="set-category" ${selectedLibraryIds.size ? '' : 'disabled'}>Apply category</button><button type="button" data-library-action="export-selected" ${selectedLibraryIds.size ? '' : 'disabled'}>Export selected</button><button type="button" data-library-action="delete-selected" class="workspace-danger" ${selectedLibraryIds.size ? '' : 'disabled'}>Delete selected</button></div>
      <div class="workspace-list" id="libraryList">${items.length ? items.slice().reverse().map(item => `
        <article class="workspace-item library-item" data-library-id="${esc(item.id)}">
          <label class="library-select-control"><input type="checkbox" data-library-select="${esc(item.id)}" ${selectedLibraryIds.has(item.id) ? 'checked' : ''} aria-label="Select ${esc(item.title)}"></label><div class="workspace-item-icon">▤</div><div class="workspace-item-copy"><strong>${esc(item.title)}</strong><p>${esc(item.body)}</p><small>${esc(item.category || 'General')} · Saved ${esc(new Date(item.createdAt).toLocaleDateString())}</small></div>
          <div class="workspace-item-actions"><button type="button" data-library-action="edit">Edit</button><button type="button" data-library-action="copy">Copy</button><button type="button" class="workspace-danger" data-library-action="delete" aria-label="Delete ${esc(item.title)}">×</button></div>
        </article>`).join('') : (scope ? '<div class="workspace-empty"><b>No bookmarks yet.</b>Use the ☆ Bookmark action under an AI response to keep it here.</div>' : '<div class="workspace-empty"><b>Your Library is ready.</b>Save a useful answer, prompt, link or research note here.</div>')}</div>
      <p class="workspace-footnote">${scope ? 'Bookmarks are stored locally in this browser. Remove a bookmark here or use the message action in a chat.' : 'Library notes are stored locally in this browser. Uploaded-file storage and cross-device sync are future steps.'}</p>`;
  }

  function render(tab) {
    if (!panel()) return;
    if (tab === 'projects') renderProjects();
    else if (tab === 'library') renderLibrary('');
    else if (tab === 'saved') renderLibrary('Bookmarks');
    else if (tab === 'gpts' || tab === 'explore') {
      if (window.ChtaGJKAssistants?.render) window.ChtaGJKAssistants.render(panel()); else panel().innerHTML = '<div class="workspace-empty">Loading assistants…</div>';
    }
  }

  document.addEventListener('click', event => {
    const nav = event.target.closest('.settings-nav button');
    if (nav && ['projects','library','saved','gpts'].includes(nav.dataset.tab)) {
      event.preventDefault(); event.stopImmediatePropagation(); render(nav.dataset.tab); return;
    }
    const destination = event.target.closest('[data-panel]');
    if (destination) {
      const target = destination.dataset.panel;
      if (!['projects','library','saved','gpts','explore'].includes(target)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      document.querySelector('#settingsOpen')?.click();
      document.querySelectorAll('.settings-nav button').forEach(button => button.classList.toggle('selected', button.dataset.tab === (target === 'explore' ? 'gpts' : target)));
      render(target === 'explore' ? 'gpts' : target);
    }
  }, true);

  document.addEventListener('submit', event => {
    if (event.target.id === 'projectCreateForm') {
      event.preventDefault();
      const form = event.target, data = new FormData(form);
      const name = String(data.get('name') || '').trim();
      if (!name) return;
      const projects = read(PROJECTS_KEY);
      const project = { id: (globalThis.crypto?.randomUUID?.() || 'project-' + Date.now()), name, description: String(data.get('description') || '').trim(), createdAt: new Date().toISOString() };
      projects.push(project);
      if (write(PROJECTS_KEY, projects)) { setActiveProject(project.id); renderProjects(); notify('Project created and opened.'); }
    }
    if (event.target.id === 'libraryEditForm') {
      event.preventDefault();
      const id = event.target.dataset.libraryEditId, data = new FormData(event.target);
      const title = String(data.get('title') || '').trim(), body = String(data.get('body') || '').trim(), category = String(data.get('category') || 'General').trim();
      if (!title || !body) return;
      const items = read(LIBRARY_KEY);
      const updated = updateLibraryItem(items, id, { title, body, category });
      if (updated && write(LIBRARY_KEY, items)) { editingLibraryId = ''; renderLibrary(); notify('Library note updated.'); }
    }
    if (event.target.id === 'librarySaveForm') {
      event.preventDefault();
      const data = new FormData(event.target);
      const title = String(data.get('title') || '').trim(), body = String(data.get('body') || '').trim(), category = String(data.get('category') || 'General').trim() || 'General';
      if (!title || !body) return;
      const items = read(LIBRARY_KEY);
      items.push({ id: globalThis.crypto?.randomUUID?.() || 'note-' + Date.now(), title, body, category, createdAt: new Date().toISOString() });
      if (write(LIBRARY_KEY, items)) { renderLibrary(); notify('Saved to your Library.'); }
    }
  });

  function applyLibraryFilters() {
    const query = panel().querySelector('#librarySearchInput')?.value || '';
    const category = panel().querySelector('#libraryCategoryFilter')?.value || '';
    const scopedItems = read(LIBRARY_KEY).filter(item => !currentLibraryScope || (item.category || 'General').toLowerCase() === currentLibraryScope.toLowerCase());
    const visibleIds = new Set(filterLibraryItems(scopedItems, query, category).map(item => item.id));
    panel().querySelectorAll('.library-item').forEach(card => { card.hidden = !visibleIds.has(card.dataset.libraryId); });
  }

  document.addEventListener('change', async event => {
    if (event.target.id !== 'libraryBackupInput') return;
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { notify('Backup file is too large (2 MB maximum).'); return; }
    try {
      const backup = JSON.parse(await file.text());
      if (backup?.format !== 'chta-gjk-library' || backup?.version !== 1 || !Array.isArray(backup.items)) {
        notify('This is not a supported Chta GJK Library backup.'); return;
      }
      if (backup.items.length > 5000) { notify('Backup contains too many entries.'); return; }
      const imported = backup.items.filter(item =>
        item && typeof item === 'object' &&
        typeof item.title === 'string' && item.title.trim().length > 0 && item.title.length <= 80 &&
        typeof item.body === 'string' && item.body.trim().length > 0 && item.body.length <= 6000 &&
        (item.category == null || (typeof item.category === 'string' && item.category.length <= 40))
      );
      if (!imported.length) { notify('No valid Library notes found in this backup.'); return; }
      const current = read(LIBRARY_KEY), knownIds = new Set(current.map(item => item.id));
      const knownContent = new Set(current.map(item => item.title.trim() + '\u0000' + item.body.trim()));
      let added = 0;
      for (const source of imported) {
        const signature = source.title.trim() + '\u0000' + source.body.trim();
        if (knownContent.has(signature)) continue;
        const item = {
          id: typeof source.id === 'string' && source.id && !knownIds.has(source.id)
            ? source.id : (globalThis.crypto?.randomUUID?.() || 'note-' + Date.now() + '-' + added),
          title: source.title.trim(), body: source.body.trim(),
          category: (source.category || 'General').trim() || 'General',
          createdAt: typeof source.createdAt === 'string' && !Number.isNaN(Date.parse(source.createdAt))
            ? source.createdAt : new Date().toISOString()
        };
        current.push(item); knownIds.add(item.id); knownContent.add(signature); added++;
      }
      if (!added) { notify('No new notes to import; duplicates were skipped.'); return; }
      if (write(LIBRARY_KEY, current)) { editingLibraryId = ''; renderLibrary(); notify(`Imported ${added} note${added === 1 ? '' : 's'}; duplicates skipped.`); }
    } catch { notify('Could not read this backup file.'); }
  });

  document.addEventListener('input', event => {
    if (event.target.id === 'librarySearchInput') applyLibraryFilters();
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'libraryCategoryFilter') applyLibraryFilters();
    if (event.target.matches('[data-library-select]')) {
      const id = event.target.dataset.librarySelect;
      if (event.target.checked) selectedLibraryIds.add(id); else selectedLibraryIds.delete(id);
      const count = panel().querySelector('#librarySelectionCount');
      const remove = panel().querySelector('[data-library-action="delete-selected"]');
      const exportSelected = panel().querySelector('[data-library-action="export-selected"]');
      const categoryInput = panel().querySelector('#libraryBulkCategory');
      const setCategory = panel().querySelector('[data-library-action="set-category"]');
      if (count) count.textContent = `${selectedLibraryIds.size} selected`;
      if (remove) remove.disabled = selectedLibraryIds.size === 0;
      if (exportSelected) exportSelected.disabled = selectedLibraryIds.size === 0;
      if (categoryInput) categoryInput.disabled = selectedLibraryIds.size === 0;
      if (setCategory) setCategory.disabled = selectedLibraryIds.size === 0;
      const boxes = [...panel().querySelectorAll('[data-library-select]')];
      const all = panel().querySelector('#librarySelectAll');
      if (all) { all.checked = boxes.length > 0 && boxes.every(box => box.checked); all.indeterminate = boxes.some(box => box.checked) && !all.checked; }
    }
    if (event.target.id === 'librarySelectAll') {
      panel().querySelectorAll('[data-library-select]').forEach(box => {
        if (box.closest('.library-item')?.hidden) return;
        box.checked = event.target.checked;
        if (box.checked) selectedLibraryIds.add(box.dataset.librarySelect); else selectedLibraryIds.delete(box.dataset.librarySelect);
      });
      const count = panel().querySelector('#librarySelectionCount');
      const remove = panel().querySelector('[data-library-action="delete-selected"]');
      const exportSelected = panel().querySelector('[data-library-action="export-selected"]');
      const categoryInput = panel().querySelector('#libraryBulkCategory');
      const setCategory = panel().querySelector('[data-library-action="set-category"]');
      if (count) count.textContent = `${selectedLibraryIds.size} selected`;
      if (remove) remove.disabled = selectedLibraryIds.size === 0;
      if (exportSelected) exportSelected.disabled = selectedLibraryIds.size === 0;
      if (categoryInput) categoryInput.disabled = selectedLibraryIds.size === 0;
      if (setCategory) setCategory.disabled = selectedLibraryIds.size === 0;
    }
  });

  document.addEventListener('click', async event => {
    const projectAction = event.target.closest('[data-project-action]');
    if (projectAction) {
      const card = projectAction.closest('[data-project-id]'), id = card?.dataset.projectId;
      if (!id) return;
      const projects = read(PROJECTS_KEY);
      if (projectAction.dataset.projectAction === 'open') { setActiveProject(id); renderProjects(); notify('Project opened. New chats will be added to this project.'); }
      if (projectAction.dataset.projectAction === 'view-chats') { expandedProjectId = expandedProjectId === id ? '' : id; renderProjects(); }
      if (projectAction.dataset.projectAction === 'new-chat') {
        const title = prompt('Name this project chat', 'New project chat');
        if (title === null) return;
        const created = window.ChtaGJKHistory?.createProjectChat(id, title);
        if (created) { setActiveProject(id); notify('New project chat created.'); }
        else notify('Could not create the project chat.');
      }
      if (projectAction.dataset.projectAction === 'add-chat') {
        if (window.ChtaGJKHistory?.assignCurrentProject(id)) { setActiveProject(id); renderProjects(); notify('Current chat added to project.'); }
        else notify('Open a chat first, then add it to this project.');
      }
      if (projectAction.dataset.projectAction === 'delete') {
        if (expandedProjectId === id) expandedProjectId = '';
        const next = projects.filter(project => project.id !== id);
        if (write(PROJECTS_KEY, next)) {
          const unassigned = window.ChtaGJKHistory?.removeProjectAssignments(id) || 0;
          if (activeProject() === id) setActiveProject(next[0]?.id || '');
          renderProjects();
          notify(unassigned ? `Project deleted; ${unassigned} chat${unassigned === 1 ? '' : 's'} kept in history.` : 'Project deleted.');
        }
      }
    }
    const projectChat = event.target.closest('[data-project-chat-id]');
    if (projectChat) {
      const selected = window.ChtaGJKHistory?.selectChat(projectChat.dataset.projectChatId);
      if (selected) notify('Project chat opened.');
    }
    const libraryAction = event.target.closest('[data-library-action]');
    if (libraryAction) {
      if (libraryAction.dataset.libraryAction === 'export-selected') {
        const selected = read(LIBRARY_KEY).filter(item => selectedLibraryIds.has(item.id) &&
          (!currentLibraryScope || (item.category || 'General').toLowerCase() === currentLibraryScope.toLowerCase()));
        if (!selected.length) { notify('Select at least one item in this workspace to export.'); return; }
        const backup = { format: 'chta-gjk-library', version: 1, exportedAt: new Date().toISOString(), items: selected };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = currentLibraryScope ? 'chta-gjk-bookmarks-selected.json' : 'chta-gjk-library-selected.json';
        document.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        notify(`Exported ${selected.length} selected item${selected.length === 1 ? '' : 's'}.`);
        return;
      }
      if (libraryAction.dataset.libraryAction === 'set-category') {
        const category = panel().querySelector('#libraryBulkCategory')?.value || '';
        const items = read(LIBRARY_KEY);
        const count = setLibraryCategory(items, [...selectedLibraryIds], category);
        if (!count) { notify('Select at least one Library item first.'); return; }
        if (write(LIBRARY_KEY, items)) { renderLibrary(); notify(`Updated category for ${count} selected item${count === 1 ? '' : 's'}.`); }
        return;
      }
      if (libraryAction.dataset.libraryAction === 'delete-selected') {
        const ids = new Set(selectedLibraryIds);
        if (!ids.size) return;
        if (!window.confirm(`Delete ${ids.size} selected item${ids.size === 1 ? '' : 's'} from your Library?`)) return;
        const remaining = read(LIBRARY_KEY).filter(item => !ids.has(item.id));
        if (write(LIBRARY_KEY, remaining)) { selectedLibraryIds.clear(); renderLibrary(); notify(`${ids.size} item${ids.size === 1 ? '' : 's'} deleted.`); }
        return;
      }
      if (libraryAction.dataset.libraryAction === 'import') {
        panel().querySelector('#libraryBackupInput')?.click();
        return;
      }
      if (libraryAction.dataset.libraryAction === 'export') {
        const items = read(LIBRARY_KEY).filter(item => !currentLibraryScope || (item.category || 'General').toLowerCase() === currentLibraryScope.toLowerCase());
        if (!items.length) { notify(currentLibraryScope ? 'There are no bookmarks to export.' : 'Your Library is empty.'); return; }
        const backup = { format: 'chta-gjk-library', version: 1, exportedAt: new Date().toISOString(), items };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = 'chta-gjk-library-backup.json';
        document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
        notify('Library backup exported.');
        return;
      }
      if (libraryAction.dataset.libraryAction === 'cancel-edit') { editingLibraryId = ''; renderLibrary(); return; }
      const card = libraryAction.closest('[data-library-id]'), id = card?.dataset.libraryId;
      if (!id) return;
      const items = read(LIBRARY_KEY), item = items.find(entry => entry.id === id);
      if (libraryAction.dataset.libraryAction === 'edit') { editingLibraryId = id; renderLibrary(); panel().querySelector('#libraryEditForm input[name="title"]')?.focus(); }
      if (libraryAction.dataset.libraryAction === 'delete' && write(LIBRARY_KEY, items.filter(entry => entry.id !== id))) { if (editingLibraryId === id) editingLibraryId = ''; renderLibrary(); notify('Library item deleted.'); }
      if (libraryAction.dataset.libraryAction === 'copy' && item) {
        try { await navigator.clipboard.writeText(item.body); notify('Note copied.'); }
        catch { notify('Clipboard access is unavailable.'); }
      }
    }
  });
})();