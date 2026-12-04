import { appendTranscript } from './speech-utils.mjs';
(() => {
  const button = document.querySelector('#voiceOpen');
  const modal = document.querySelector('#voiceModal');
  const status = document.querySelector('#voiceStatus');
  const action = document.querySelector('#endVoice');
  const language = document.querySelector('#voiceLanguage');
  const input = document.querySelector('#promptInput');
  if (!button || !modal || !status || !action || !language || !input) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let listening = false;
  let finalTranscript = '';

  function setStatus(message) { status.textContent = message; }
  function setListening(active) {
    listening = active;
    modal.classList.toggle('is-listening', active);
    button.classList.toggle('is-listening', active);
    button.setAttribute('aria-pressed', String(active));
    action.textContent = active ? 'Stop dictation' : 'Start dictation';
  }
  function stop() {
    if (recognition && listening) recognition.stop();
    setListening(false);
  }
  function start() {
    if (!SpeechRecognition) {
      setStatus('Voice typing is not supported in this browser. Try a recent version of Chrome or use your keyboard.');
      action.disabled = true;
      return;
    }
    try {
      recognition = new SpeechRecognition();
      recognition.lang = language.value;
      recognition.continuous = true;
      recognition.interimResults = true;
      finalTranscript = '';
      recognition.onstart = () => { setListening(true); setStatus('Listening… Speak clearly. Your words will appear in the message box.'); };
      recognition.onresult = event => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const text = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) finalTranscript += text + ' ';
          else interim += text;
        }
        const combined = (finalTranscript + interim).replace(/\\s+/g, ' ').trim();
        if (combined) {
          const base = input.dataset.voiceBase ?? input.value;
          input.value = appendTranscript(base, combined);
          input.style.height = 'auto';
          input.style.height = Math.min(input.scrollHeight, 150) + 'px';
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      };
      recognition.onerror = event => {
        const messages = {
          'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser settings.',
          'service-not-allowed': 'The browser speech service is unavailable or blocked.',
          'no-speech': 'No speech was detected. Try speaking a little louder.',
          'audio-capture': 'No microphone was found. Check your device audio input.'
        };
        setStatus(messages[event.error] || 'Voice recognition stopped: ' + event.error);
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
        if (finalTranscript.trim()) setStatus('Dictation added to your message. Review it, then press Send when ready.');
        else if (status.textContent.startsWith('Listening')) setStatus('Voice recognition ended. You can start again.');
      };
      input.dataset.voiceBase = input.value;
      recognition.start();
    } catch (error) {
      setListening(false);
      setStatus(error.name === 'NotAllowedError' ? 'Microphone permission was denied.' : 'Could not start voice recognition. Please try again.');
    }
  }
  function open() {
    if (typeof window.openModal === 'function') window.openModal('voiceModal');
    else { modal.classList.remove('hidden'); document.querySelector('#overlay')?.classList.remove('hidden'); }
    action.disabled = false;
    setStatus(SpeechRecognition ? 'Choose a language, then start dictation. Text will not be sent automatically.' : 'Voice typing is not supported in this browser.');
    action.disabled = !SpeechRecognition;
    if (listening) stop();
    else if (!SpeechRecognition) action.textContent = 'Unavailable';
  }
  button.addEventListener('click', open);
  action.addEventListener('click', () => listening ? stop() : start());
  language.addEventListener('change', () => {
    if (listening) {
      stop();
      setStatus('Language changed. Start dictation again.');
    }
  });
  document.querySelector('#closeVoice')?.addEventListener('click', stop);
  window.ChtaGJKVoice = { toggle: open, stop, get listening() { return listening; } };
})();
