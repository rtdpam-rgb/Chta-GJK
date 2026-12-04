/* Chta GJK v0.8 — richer tables and image previews */
(() => {
  const $ = (s) => document.querySelector(s);
  const messages = $('#messages');
  const fileInput = $('#fileInput');
  const composer = $('.composer');
  if (!messages || !fileInput || !composer) return;

  const escapeHTML = (value) => String(value).replace(/[&<>"]/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
  }[ch]));

  // Extend the existing safe Markdown renderer with GitHub-style tables.
  const baseRenderer = window.renderRichText;
  if (typeof baseRenderer === 'function') {
    window.renderRichText = function(source) {
      const blocks = [];
      const lines = String(source).replace(/\r\n/g, '\n').split('\n');
      const output = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const next = lines[i + 1] || '';
        const isRow = value => /^\s*\|.*\|\s*$/.test(value);
        const isDivider = value => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(value);
        if (isRow(line) && isDivider(next)) {
          const cells = value => value.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(x => x.trim());
          const headers = cells(line);
          i += 2;
          const rows = [];
          while (i < lines.length && isRow(lines[i])) rows.push(cells(lines[i++]));
          i--;
          const head = headers.map(x => '<th>' + escapeHTML(x) + '</th>').join('');
          const body = rows.map(row => '<tr>' + headers.map((_, index) =>
            '<td>' + escapeHTML(row[index] || '') + '</td>').join('') + '</tr>').join('');
          const token = '@@GJK_TABLE_' + blocks.length + '@@';
          blocks.push('<div class="table-scroll"><table class="markdown-table"><thead><tr>' +
            head + '</tr></thead><tbody>' + body + '</tbody></table></div>');
          output.push(token);
        } else output.push(line);
      }
      let rendered = baseRenderer(output.join('\n'));
      blocks.forEach((html, index) => {
        rendered = rendered.replace('<p>@@GJK_TABLE_' + index + '@@</p>', html)
          .replace('@@GJK_TABLE_' + index + '@@', html);
      });
      return rendered;
    };
  }

  // A lightweight image gallery for selected local images (never uploads them).
  const gallery = document.createElement('div');
  gallery.className = 'image-preview-modal hidden';
  gallery.innerHTML = '<button class="image-preview-close" aria-label="Close image preview">×</button><img alt="Selected image preview"><div class="image-preview-caption"></div>';
  document.body.append(gallery);
  const previewImage = gallery.querySelector('img');
  const caption = gallery.querySelector('.image-preview-caption');
  const closeGallery = () => gallery.classList.add('hidden');
  gallery.addEventListener('click', e => { if (e.target === gallery || e.target.closest('.image-preview-close')) closeGallery(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeGallery(); });

  const previewTray = document.createElement('div');
  previewTray.className = 'image-preview-tray hidden';
  previewTray.setAttribute('aria-label', 'Selected image previews');
  const tray = $('#attachmentTray');
  if (tray) tray.insertAdjacentElement('afterend', previewTray);

  document.addEventListener('change', event => {
    if (event.target !== fileInput) return;
    const selected = Array.from(event.target.files || []).filter(file => file.type.startsWith('image/'));
    if (!selected.length) return;
    previewTray.classList.remove('hidden');
    selected.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        // A user may remove an attachment while its thumbnail is still decoding.
        if (!window.ChtaGJKAttachments?.hasFile(file)) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'image-preview-thumb';
        button.title = file.name;
        button.dataset.fileName = file.name;
        button.dataset.fileSize = String(file.size);
        const image = document.createElement('img');
        image.src = reader.result;
        image.alt = file.name;
        button.append(image);
        button.addEventListener('click', () => {
          previewImage.src = reader.result;
          previewImage.alt = file.name;
          caption.textContent = file.name + ' · Local preview only';
          gallery.classList.remove('hidden');
        });
        previewTray.append(button);
      };
      reader.readAsDataURL(file);
    });
  }, true);

  window.addEventListener('chta:attachment-removed', event => {
    const {name, size} = event.detail || {};
    const thumb = Array.from(previewTray.querySelectorAll('.image-preview-thumb')).find(item =>
      item.dataset.fileName === name && item.dataset.fileSize === String(size));
    if (thumb) thumb.remove();
    if (!previewTray.querySelector('.image-preview-thumb')) previewTray.classList.add('hidden');
  });
  window.addEventListener('chta:attachments-cleared', () => {
    previewTray.querySelectorAll('img').forEach(img => { img.removeAttribute('src'); });
    previewTray.replaceChildren();
    previewTray.classList.add('hidden');
    previewImage.removeAttribute('src');
    caption.textContent = '';
    closeGallery();
  });

  // Make image preview controls keyboard-accessible.
  previewTray.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeGallery();
  });
})();
