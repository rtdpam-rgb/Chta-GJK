(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const openButton = $('#imageStudioOpen');
  const modal = $('#imageStudioModal');
  const prompt = $('#imageStudioPrompt');
  const file = $('#imageStudioFile');
  const generate = $('#imageStudioGenerate');
  const status = $('#imageStudioStatus');
  const result = $('#imageStudioResult');
  const history = $('#imageStudioHistory');
  const caption = $('#imageStudioCaption');
  if (!openButton || !modal) return;

  const show = () => { modal.classList.remove('hidden'); $('#overlay')?.classList.remove('hidden'); prompt?.focus(); };
  const hide = () => { modal.classList.add('hidden'); if (!document.querySelector('.modal:not(.hidden),.search-modal:not(.hidden)')) $('#overlay')?.classList.add('hidden'); };
  openButton.addEventListener('click', show);
  modal.querySelector('.modal-close')?.addEventListener('click', hide);
  $('#overlay')?.addEventListener('click', hide);

  async function refreshHistory() {
    if (!history) return;
    try {
      const response = await fetch('/api/images');
      if (!response.ok) throw new Error('Could not load image history.');
      const data = await response.json();
      history.replaceChildren();
      (data.images || []).forEach(item => {
        const link = document.createElement('a');
        link.href = item.image_url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.className = 'image-history-item';
        const img = document.createElement('img');
        img.src = item.image_url;
        img.alt = item.prompt;
        const label = document.createElement('span');
        label.textContent = item.prompt;
        link.append(img, label);
        history.append(link);
      });
    } catch (_) { history.textContent = 'Image history will appear after the first successful generation.'; }
  }

  async function submit(edit) {
    const text = prompt.value.trim();
    if (!text) { status.textContent = 'Please describe the image or edit first.'; prompt.focus(); return; }
    const selected = file.files?.[0];
    if (edit && !selected) { status.textContent = 'Choose a PNG, JPEG, or WEBP image to edit.'; file.focus(); return; }

    const body = edit ? new FormData() : JSON.stringify({ prompt: text });
    if (edit) { body.append('prompt', text); body.append('image', selected); }
    generate.disabled = true;
    status.textContent = edit ? 'Uploading securely and editing…' : 'Generating your image…';
    result.replaceChildren();
    caption.textContent = '';
    try {
      const response = await fetch(edit ? '/api/images/edit' : '/api/images/generate', {
        method: 'POST',
        headers: edit ? {} : { 'Content-Type': 'application/json' },
        body
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Request failed (HTTP ${response.status}).`);
      const img = document.createElement('img');
      img.src = data.image_url;
      img.alt = data.caption || 'AI-generated image';
      img.className = 'image-studio-output';
      const download = document.createElement('a');
      download.href = data.image_url;
      download.download = `chta-gjk-${data.id}.png`;
      download.className = 'image-download';
      download.textContent = 'Download PNG';
      result.append(img, download);
      caption.textContent = data.caption || '';
      status.textContent = 'Image created and saved to your image history.';
      await refreshHistory();
    } catch (error) {
      status.textContent = `Error: ${error.message}`;
    } finally {
      generate.disabled = false;
    }
  }

  $('#imageStudioGenerate')?.addEventListener('click', () => submit(false));
  $('#imageStudioEdit')?.addEventListener('click', () => submit(true));
  refreshHistory();
})();
