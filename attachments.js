import { ATTACHMENT_LIMITS, validateTextAttachment, buildAttachmentContext } from './attachment-utils.mjs';
/* Chta GJK v2.5 — local text-file context for chat prompts. No binary uploads. */
(() => {
  const input = document.querySelector('#fileInput');
  const tray = document.querySelector('#attachmentTray');
  if (!input || !tray) return;
  let files = [];
  const extension = name => (name.split('.').pop() || '').toLowerCase();
  const notify = message => {
    const toast = document.querySelector('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.add('hidden'), 2800);
  };
  const render = () => {
    tray.replaceChildren();
    if (!files.length) { tray.classList.add('hidden'); return; }
    tray.classList.remove('hidden');
    files.forEach((file, index) => {
      const chip = document.createElement('span');
      chip.className = 'file-context-chip';
      const label = document.createElement('span');
      label.textContent = file.name + ' · ' + Math.max(1, Math.round(file.size / 1024)) + ' KB';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Remove ' + file.name);
      remove.addEventListener('click', () => { files.splice(index, 1); render(); });
      chip.append(label, remove);
      tray.append(chip);
    });
    const note = document.createElement('small');
    note.className = 'file-context-note';
    note.textContent = 'Text files are added to your prompt locally; files are not uploaded or stored.';
    tray.append(note);
  };
  const addFiles = selected => {
    let added = 0;
    let rejected = 0;
    for (const file of selected) {
      const validation = validateTextAttachment(file, files.length);
      if (validation === 'unsupported') { rejected++; continue; }
      if (validation === 'too-large') { notify(file.name + ' is over the 2 MB limit'); continue; }
      if (validation === 'too-many') { notify('You can attach up to ' + ATTACHMENT_LIMITS.maxFiles + ' text files'); break; }
      if (validation !== 'ok') continue;
      if (files.some(item => item.name === file.name && item.size === file.size)) continue;
      if (files.length >= MAX_FILES) { notify('You can attach up to 10 text files'); break; }
      files.push(file); added++;
    }
    if (added) render();
    if (rejected) notify('Some files were skipped. Supported: TXT, MD, CSV, JSON, XML and LOG');
  };
  input.addEventListener('change', () => {
    addFiles(Array.from(input.files || []));
    input.value = '';
  });

  const composer = document.querySelector('.composer');
  if (composer) {
    let dragDepth = 0;
    composer.addEventListener('dragenter', event => {
      if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return;
      event.preventDefault();
      dragDepth++;
      composer.classList.add('is-file-drop-target');
    });
    composer.addEventListener('dragover', event => {
      if (event.dataTransfer?.types?.includes('Files')) event.preventDefault();
    });
    composer.addEventListener('dragleave', event => {
      if (!event.dataTransfer?.types?.includes('Files')) return;
      event.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) composer.classList.remove('is-file-drop-target');
    });
    composer.addEventListener('drop', event => {
      if (!event.dataTransfer?.files?.length) return;
      event.preventDefault();
      dragDepth = 0;
      composer.classList.remove('is-file-drop-target');
      addFiles(Array.from(event.dataTransfer.files));
    });
  }
  window.ChtaGJKAttachments = {
    hasFiles: () => files.length > 0,
    async readContext() {
      const entries = [];
      let remaining = ATTACHMENT_LIMITS.maxTextChars;
      for (const file of files) {
        if (remaining <= 0) break;
        const content = (await file.text()).slice(0, remaining);
        entries.push({ name: file.name, content });
        remaining -= content.length;
      }
      return buildAttachmentContext(entries);
    },
    clear() { files = []; render(); }
  };
})();