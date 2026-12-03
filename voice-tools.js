/* Chta GJK v1.18 — browser-native voice tools.
   Speech recognition and synthesis run on the user's device/browser where supported.
   Recognition may be processed by the browser vendor; no Chta GJK voice backend exists. */
(() => {
  'use strict';
  const $ = (selector, root=document) => root.querySelector(selector);
  const modal = $('#voiceModal');
  const composer = $('#promptInput');
  const micButton = $('#voiceMicStart');
  const stopButton = $('#voiceStop');
  const speakButton = $('#voiceSpeakDraft');
  const status = $('#voiceStatus');
  const transcript = $('#voiceTranscript');
  const languageSelect = $('#voiceLanguage');
  if (!modal || !composer || !micButton || !status || !transcript) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let listening = false;
  let finalTranscript = '';
  let interimTranscript = '';
  let utterance = null;

  function showStatus(message, state='idle') {
    status.textContent = message;
    status.dataset.state = state;
    micButton.setAttribute('aria-pressed', String(listening));
    micButton.textContent = listening ? 'Ⅱ Pause listening' : '🎙 Start speaking';
    stopButton.disabled = !listening && !window.speechSynthesis?.speaking;
  }

  function preferredLanguage() {
    try {
      const profile = JSON.parse(localStorage.getItem('chta-gjk-local-profile-v1') || '{}');
      if (profile.language === 'हिन्दी') return 'hi-IN';
      if (profile.language === 'English') return 'en-US';
    } catch (_) {}
    return navigator.language || 'en-US';
  }

  function selectedLanguage() {
    return languageSelect?.value || preferredLanguage();
  }

  function renderTranscript() {
    transcript.textContent = [finalTranscript, interimTranscript].filter(Boolean).join(' ');
  }

  function stopRecognition() {
    if (recognition && listening) {
      try { recognition.stop(); } catch (_) {}
    }
    listening = false;
    micButton.setAttribute('aria-pressed', 'false');
    micButton.textContent = '🎙 Start speaking';
  }

  function startRecognition() {
    if (!SpeechRecognition) {
      showStatus('Speech recognition is not supported in this browser. Try a recent Chrome or Edge browser.', 'error');
      return;
    }
    if (listening) {
      stopRecognition();
      showStatus('Listening paused. Your captured words are kept below.');
      return;
    }
    finalTranscript = '';
    interimTranscript = '';
    renderTranscript();
    const instance = new SpeechRecognition();
    recognition = instance;
    instance.lang = selectedLanguage();
    instance.continuous = true;
    instance.interimResults = true;
    instance.onstart = () => {
      listening = true;
      showStatus('Listening… speak clearly. Select Stop when finished.', 'active');
    };
    instance.onresult = event => {
      interimTranscript = '';
      for (let i=event.resultIndex; i<event.results.length; i++) {
        const phrase = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) finalTranscript += phrase;
        else interimTranscript += phrase;
      }
      renderTranscript();
    };
    instance.onerror = event => {
      listening = false;
      const messages = {
        'not-allowed':'Microphone permission was blocked. Allow microphone access in your browser settings.',
        'service-not-allowed':'Speech service is unavailable or blocked by browser settings.',
        'no-speech':'No speech was detected. Try again in a quieter place.',
        'audio-capture':'No microphone was found. Check your device input settings.',
        'network':'The browser speech service needs a network connection.'
      };
      showStatus(messages[event.error] || ('Speech recognition error: '+event.error), 'error');
    };
    instance.onend = () => {
      listening = false;
      micButton.setAttribute('aria-pressed', 'false');
      micButton.textContent = '🎙 Start speaking';
      if (status.dataset.state !== 'error') showStatus('Recording stopped. Review the transcript, then add it to your message.');
    };
    try {
      instance.start();
    } catch (error) {
      showStatus('Could not start the microphone. Please try again.', 'error');
    }
  }

  function stopAll() {
    stopRecognition();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    utterance = null;
    showStatus('Voice tools stopped.');
  }

  micButton.addEventListener('click', startRecognition);
  stopButton.addEventListener('click', stopAll);

  $('#voiceInsertTranscript')?.addEventListener('click', () => {
    stopRecognition();
    const words = [finalTranscript, interimTranscript].filter(Boolean).join(' ').trim();
    if (!words) {
      showStatus('There is no transcript to insert yet.', 'error');
      return;
    }
    const separator = composer.value.trim() ? ' ' : '';
    composer.value += separator + words;
    composer.dispatchEvent(new Event('input', {bubbles:true}));
    composer.focus();
    finalTranscript = '';
    interimTranscript = '';
    renderTranscript();
    showStatus('Transcript added to your message. Review it before sending.', 'success');
    modal.classList.add('hidden');
    const overlay = $('#overlay');
    if (overlay && !$('#sidebar')?.classList.contains('open')) overlay.classList.add('hidden');
  });

  speakButton?.addEventListener('click', () => {
    const text = composer.value.trim();
    if (!text) {
      showStatus('Type a message first, then you can hear a spoken preview.', 'error');
      return;
    }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      showStatus('Speech playback is not supported in this browser.', 'error');
      return;
    }
    window.speechSynthesis.cancel();
    utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = selectedLanguage();
    utterance.onstart = () => showStatus('Reading your draft aloud…', 'active');
    utterance.onend = () => showStatus('Spoken preview finished.');
    utterance.onerror = () => showStatus('Speech playback could not be completed.', 'error');
    window.speechSynthesis.speak(utterance);
  });

  languageSelect?.addEventListener('change', () => {
    showStatus('Voice language set to '+languageSelect.options[languageSelect.selectedIndex].text+'.');
  });

  modal.querySelectorAll('.modal-close, #endVoice').forEach(button => {
    button.addEventListener('click', stopAll);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !modal.classList.contains('hidden')) stopAll();
  });
  modal.addEventListener('transitionend', () => {
    if (modal.classList.contains('hidden')) stopAll();
  });

  if (!SpeechRecognition) {
    micButton.disabled = true;
    showStatus('Speech recognition is unavailable in this browser. Spoken playback may still work.', 'error');
  } else {
    showStatus('Ready. Microphone access is requested only when you start speaking.');
  }
})();
