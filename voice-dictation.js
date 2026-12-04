/* Chta GJK — on-device browser speech dictation for the message composer. */
(() => {
  const button = document.querySelector('#voiceOpen');
  const input = document.querySelector('#promptInput');
  const composer = document.querySelector('.composer-wrap');
  if (!button || !input || !composer) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const status = document.createElement('div');
  status.className = 'voice-dictation-status hidden';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Listening… speak naturally. Select the microphone to stop.';
  composer.insertBefore(status, composer.querySelector('.composer-hint'));

  let recognition = null;
  let listening = false;
  let finalTranscript = '';
  let baseDraft = '';

  const notify = message => {
    const toast = document.querySelector('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.add('hidden'), 2800);
  };
  const language = () => {
    try {
      const profile = JSON.parse(localStorage.getItem('chta-gjk-local-profile-v1') || '{}');
      if (profile.language === 'हिन्दी') return 'hi-IN';
      if (profile.language === 'English') return 'en-IN';
    } catch (_) {}
    return navigator.language || 'en-IN';
  };
  const setListening = value => {
    listening = value;
    button.classList.toggle('is-listening', value);
    button.setAttribute('aria-pressed', String(value));
    button.setAttribute('aria-label', value ? 'Stop voice dictation' : 'Start voice dictation');
    button.title = value ? 'Stop voice dictation' : 'Voice input';
    status.classList.toggle('hidden', !value);
    if (!value) status.textContent = 'Listening… speak naturally. Select the microphone to stop.';
  };
  const stop = () => {
    if (!recognition || !listening) return;
    try { recognition.stop(); } catch (_) { setListening(false); }
  };
  const start = () => {
    if (!SpeechRecognition) {
      notify('Voice typing is not supported in this browser. Try Chrome on Android or desktop.');
      return;
    }
    try {
      recognition = new SpeechRecognition();
      recognition.lang = language();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      finalTranscript = '';
      baseDraft = input.value.trim();
      setListening(true);
      input.focus();
      recognition.onresult = event => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const phrase = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) finalTranscript += phrase;
          else interim += phrase;
        }
        const dictated = finalTranscript.trim();
        const separator = baseDraft && dictated ? ' ' : '';
        input.value = baseDraft + separator + dictated + (interim ? (dictated ? ' ' : (baseDraft ? ' ' : '')) + interim : '');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        status.textContent = interim ? 'Listening: ' + interim : 'Voice captured. Keep speaking or select the microphone to stop.';
      };
      recognition.onerror = event => {
        const messages = {
          'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser settings.',
          'service-not-allowed': 'Speech recognition is blocked by this browser or device.',
          'no-speech': 'No speech detected. Try again and speak closer to the microphone.',
          'network': 'Speech recognition needs a network connection in this browser.'
        };
        if (event.error !== 'aborted') notify(messages[event.error] || 'Voice input stopped: ' + event.error);
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
        recognition = null;
        if (finalTranscript.trim()) notify('Voice text added to your message.');
      };
      recognition.start();
    } catch (error) {
      setListening(false);
      recognition = null;
      notify(error?.name === 'NotAllowedError'
        ? 'Microphone permission was denied. Allow microphone access and try again.'
        : 'Could not start voice input. Please try again.');
    }
  };

  // Capture phase keeps the old voice-preview modal from opening instead.
  button.addEventListener('click', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (listening) stop();
    else start();
  }, true);
  document.querySelector('#newChat')?.addEventListener('click', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });

  const style = document.createElement('style');
  style.textContent = `
    .voice-dictation-status{margin:0 4px 8px;padding:8px 11px;border-radius:9px;background:rgba(136,114,255,.10);color:var(--muted);font-size:11px;line-height:1.4}
    .voice-btn.is-listening{color:#ff858f!important;background:rgba(255,92,112,.14)!important;box-shadow:0 0 0 4px rgba(255,92,112,.09);animation:voice-pulse 1.25s ease-in-out infinite}
    @keyframes voice-pulse{50%{box-shadow:0 0 0 8px rgba(255,92,112,0)}}
    @media(prefers-reduced-motion:reduce){.voice-btn.is-listening{animation:none}}
  `;
  document.head.append(style);
})();
