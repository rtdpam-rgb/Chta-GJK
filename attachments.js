import { ATTACHMENT_LIMITS, validateTextAttachment, buildAttachmentContext, normalizeAttachmentText } from './attachment-utils.mjs';
import { DOCUMENT_ATTACHMENT_LIMITS, validateDocumentAttachment, extractDocumentText } from './document-utils.mjs';
/* Local text and document extraction. Selected files stay in this browser. */
(() => {
  const input = document.querySelector('#fileInput');
  const tray = document.querySelector('#attachmentTray');
  if (!input || !tray) return;
  let files = [];
  let pdfParserPromise;
  let docxParserPromise;
  const getDocumentParsers = file => {
    if (/\.pdf$/i.test(file?.name || '')) {
      return pdfParserPromise ||= import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs')
        .then(pdfjs => {
          pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
          return {
            async pdf(buffer) {
              const pdfDocument = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
              try {
                const pages = [];
                for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber++) {
                  const page = await pdfDocument.getPage(pageNumber);
                  const content = await page.getTextContent();
                  pages.push(content.items.map(item => item.str || '').join(' '));
                }
                return pages.join('\n\n');
              } finally {
                await pdfDocument.destroy();
              }
            }
          };
        }).catch(error => { pdfParserPromise = null; throw error; });
    }
    return docxParserPromise ||= import('https://esm.sh/mammoth@1.9.0?bundle')
      .then(module => {
        const mammoth = module.default || module;
        return { async docx(buffer) { return (await mammoth.extractRawText({ arrayBuffer: buffer })).value; } };
      }).catch(error => { docxParserPromise = null; throw error; });
  };
  const isDocument = file => /\.(pdf|docx)$/i.test(file?.name || '');
  const isImage = file => /^image\/(jpeg|png|webp|gif)$/i.test(file?.type || '');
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
      remove.addEventListener('click', () => { const [removed] = files.splice(index, 1); render(); window.dispatchEvent(new CustomEvent('chta:attachment-removed', {detail:{name:removed.name,size:removed.size}})); });
      chip.append(label, remove);
      tray.append(chip);
    });
    const note = document.createElement('small');
    note.className = 'file-context-note';
    note.textContent = files.some(isImage) ? 'Images are sent securely to your configured AI provider with your prompt. JPG, PNG, WEBP and GIF · up to 4 images.' : 'File contents are extracted in this browser and added to your prompt; files are not uploaded or stored.';
    tray.append(note);
  };
  const addFiles = selected => {
    let added = 0;
    let rejected = 0;
    for (const file of selected) {
      if (files.some(item => item.name === file.name && item.size === file.size)) continue;
      const documentCount = files.filter(isDocument).length;
      const imageCount = files.filter(isImage).length;
      const imageBytes = files.filter(isImage).reduce((total, item) => total + item.size, 0);
      let validation;
      if (isImage(file)) {
        if (imageCount >= 4) { notify('You can attach up to 4 images at once'); break; }
        if (file.size > 5 * 1024 * 1024) { notify(file.name + ' is over the 5 MB image limit'); continue; }
        if (imageBytes + file.size > 8 * 1024 * 1024) { notify('Combined image size must be 8 MB or smaller'); continue; }
        validation = 'ok';
      } else {
        validation = isDocument(file) ? validateDocumentAttachment(file, documentCount) : validateTextAttachment(file, files.length);
      }
      if (files.length >= ATTACHMENT_LIMITS.maxFiles) { notify('You can attach up to ' + ATTACHMENT_LIMITS.maxFiles + ' files at once'); break; }
      if (validation === 'unsupported') { rejected++; continue; }
      if (validation === 'too-large') { notify(file.name + (isDocument(file) ? ' is over the 5 MB document limit' : ' is over the 2 MB text-file limit')); continue; }
      if (validation === 'too-many') { notify('You can attach up to ' + DOCUMENT_ATTACHMENT_LIMITS.maxFiles + ' PDF/DOCX documents'); break; }
      if (validation !== 'ok') continue;
      files.push(file); added++;
    }
    if (added) { render(); window.dispatchEvent(new CustomEvent('chta:attachment-added', {detail:{count:added}})); }
    if (rejected) notify('Some files were skipped. Supported: TXT, MD, MARKDOWN, CSV, JSON, XML, LOG, PDF and DOCX');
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
    hasFile: file => files.some(item => item === file || (item.name === file?.name && item.size === file?.size)),
    async readContext() {
      const entries = [];
      let remaining = ATTACHMENT_LIMITS.maxTextChars;
      for (const file of files) {
        if (remaining <= 0) break;
        if (isImage(file)) continue;
        let content;
        try {
          content = isDocument(file)
            ? await extractDocumentText(file, await getDocumentParsers(file))
            : normalizeAttachmentText(await file.text());
        } catch (error) {
          throw new Error(file.name + ': ' + (error.message || 'Could not extract this file.'));
        }
        content = content.slice(0, remaining);
        entries.push({ name: file.name, content });
        remaining -= content.length;
      }
      return buildAttachmentContext(entries);
    },
    async readImages() {
      const selected = files.filter(isImage);
      return Promise.all(selected.map(file => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve({ name: file.name, dataUrl: reader.result }) : reject(new Error(file.name + ': Could not read image.'));
        reader.onerror = () => reject(new Error(file.name + ': Could not read image.'));
        reader.readAsDataURL(file);
      })));
    },
    clear() { files = []; render(); window.dispatchEvent(new Event('chta:attachments-cleared')); }
  };
})();