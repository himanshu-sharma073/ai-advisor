/**
 * Restaurant Voice Bot Widget
 * Embeddable conversational widget with voice + text input.
 * Continuous interaction mode: sends history, auto-listens after replies.
 * Config: window.RestaurantBotConfig = { apiUrl, primaryColor, restaurantName, continuousVoice, fullScreen, defaultVoice }
 */
(function () {
  'use strict';

  const CONFIG = window.RestaurantBotConfig || {};
  const API_URL = (CONFIG.apiUrl || 'http://localhost:3000').replace(/\/$/, '');
  const PRIMARY = CONFIG.primaryColor || '#ff5722';
  const RESTAURANT = CONFIG.restaurantName || 'Frisco Basecamp Restaurant & Bar';
  const ASSISTANT_LABEL = CONFIG.assistantLabel || 'AI Menu Advisor';
  const CONTINUOUS_VOICE = CONFIG.continuousVoice !== false;
  const FULL_SCREEN_DEFAULT = !!CONFIG.fullScreen;
  const VOICE_STORAGE_KEY = 'rbw-voice';

  const CSS = `/* INJECT_CSS */`;

  const hasSpeechRecognition =
    'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;

  function injectStyles() {
    const style = document.createElement('style');
    style.id = 'rbw-styles';
    style.textContent = CSS.replace(/--rbw-primary:\s*#ff5722/g, `--rbw-primary: ${PRIMARY}`);
    document.head.appendChild(style);
  }

  function createElement(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'className') el.className = v;
      else if (k === 'textContent') el.textContent = v;
      else if (k === 'innerHTML') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v != null) el.setAttribute(k, v);
    });
    children.forEach((c) => {
      if (typeof c === 'string') el.appendChild(document.createTextNode(c));
      else if (c) el.appendChild(c);
    });
    return el;
  }

  const micIconSvg = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z"/></svg>`;
  const assistantIconSvg = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>`;
  const closeIconSvg = '×';
  const fullscreenIconSvg = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>`;
  const exitFullscreenIconSvg = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>`;
  const brainIconSvg = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>`;
  const voiceIconSvg = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>`;
  const refreshIconSvg = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>`;

  function init() {
    injectStyles();

    const welcome = "Hi! I'm your Frisco Basecamp AI menu advisor. What are you in the mood for?";
    let panelOpen = false;
    let isFullScreen = FULL_SCREEN_DEFAULT;
    let recognition = null;
    let isListening = false;
    let conversationHistory = [];
    let welcomeSpoken = false;

    const messagesEl = createElement('div', { className: 'rbw-messages' });
    const inputEl = createElement('input', {
      type: 'text',
      className: 'rbw-input',
      placeholder: 'Ask what to eat, e.g. "What do you recommend?"',
    });
    const micBtn = createElement('button', {
      type: 'button',
      className: 'rbw-mic-btn' + (hasSpeechRecognition ? '' : ' rbw-hidden'),
      title: hasSpeechRecognition ? 'Voice input' : 'Voice not supported - use text',
      innerHTML: micIconSvg,
    });

    const fullscreenBtn = createElement('button', {
      type: 'button',
      className: 'rbw-fullscreen',
      'aria-label': 'Toggle full screen',
      title: 'Toggle full screen',
      innerHTML: isFullScreen ? exitFullscreenIconSvg : fullscreenIconSvg,
    });

    const hasSpeechSynthesis = !!window.speechSynthesis;
    const voiceBtn = createElement('button', {
      type: 'button',
      className: 'rbw-voice-btn' + (hasSpeechSynthesis ? '' : ' rbw-hidden'),
      'aria-label': 'Choose voice',
      title: 'Choose voice',
      innerHTML: voiceIconSvg,
    });

    const voiceDropdown = createElement('div', { className: 'rbw-voice-dropdown', style: { display: 'none' } });
    const voiceDropdownWrap = createElement('div', { className: 'rbw-voice-dropdown-wrap' + (hasSpeechSynthesis ? '' : ' rbw-hidden') }, [voiceBtn, voiceDropdown]);

    const newChatBtn = createElement('button', {
      type: 'button',
      className: 'rbw-new-chat',
      'aria-label': 'Start new conversation',
      title: 'Start new conversation',
      innerHTML: refreshIconSvg,
    });

    function getVoices() {
      const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
      const en = voices.filter((v) => v.lang.startsWith('en'));
      return (en.length ? en : voices).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

    function getStoredVoice() {
      try {
        return localStorage.getItem(VOICE_STORAGE_KEY) || CONFIG.defaultVoice || null;
      } catch (e) {
        return CONFIG.defaultVoice || null;
      }
    }

    function setStoredVoice(voiceUri) {
      try {
        if (voiceUri) localStorage.setItem(VOICE_STORAGE_KEY, voiceUri);
        else localStorage.removeItem(VOICE_STORAGE_KEY);
      } catch (e) {}
    }

    function getSelectedVoice() {
      const stored = getStoredVoice();
      const voices = getVoices();
      if (stored && voices.length) {
        const match = voices.find((v) => v.voiceURI === stored || v.name === stored);
        if (match) return match;
      }
      return voices.find((v) => v.default) || voices[0] || null;
    }

    function renderVoiceDropdown() {
      voiceDropdown.innerHTML = '';
      const voices = getVoices();
      if (!voices.length) {
        voiceDropdown.appendChild(createElement('div', { className: 'rbw-voice-empty', textContent: 'No voices available' }));
        return;
      }
      const current = getSelectedVoice();
      voices.forEach((v) => {
        const opt = createElement('button', {
          type: 'button',
          className: 'rbw-voice-opt' + (current && v.voiceURI === current.voiceURI ? ' rbw-voice-selected' : ''),
          textContent: v.name || v.lang,
        });
        opt.onclick = () => {
          setStoredVoice(v.voiceURI);
          renderVoiceDropdown();
          voiceDropdown.style.display = 'none';
        };
        voiceDropdown.appendChild(opt);
      });
    }

    voiceBtn.onclick = (e) => {
      e.stopPropagation();
      const open = voiceDropdown.style.display === 'block';
      voiceDropdown.style.display = open ? 'none' : 'block';
      if (!open) renderVoiceDropdown();
    };
    document.addEventListener('click', () => { voiceDropdown.style.display = 'none'; });
    voiceDropdown.addEventListener('click', (e) => e.stopPropagation());

    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = () => {
        if (voiceDropdown.style.display === 'block') renderVoiceDropdown();
      };
      if (getVoices().length === 0) {
        setTimeout(renderVoiceDropdown, 100);
      }
    }

    const panel = createElement('div', {
      className: 'rbw-panel' + (isFullScreen ? ' rbw-panel-fullscreen' : ''),
      style: { display: 'none' },
    }, [
      createElement('div', { className: 'rbw-header' }, [
        createElement('div', { className: 'rbw-header-content' }, [
          createElement('div', { className: 'rbw-avatar', innerHTML: assistantIconSvg }),
          createElement('div', { className: 'rbw-header-title' }, [
            createElement('h3', { textContent: RESTAURANT }),
            createElement('p', { className: 'rbw-header-subtitle', textContent: ASSISTANT_LABEL }),
          ]),
        ]),
        fullscreenBtn,
        voiceDropdownWrap,
        newChatBtn,
        createElement('button', {
          type: 'button',
          className: 'rbw-close',
          textContent: closeIconSvg,
          onclick: togglePanel,
        }),
      ]),
      messagesEl,
      createElement('div', { className: 'rbw-input-area' }, [
        createElement('div', { className: 'rbw-listening-indicator', style: { display: 'none' } }, [
          createElement('div', { className: 'rbw-listening-waves' }, [
            createElement('span'),
            createElement('span'),
            createElement('span'),
            createElement('span'),
            createElement('span'),
          ]),
          createElement('span', { className: 'rbw-listening-text', textContent: 'Listening... Speak now' }),
        ]),
        createElement('div', { className: 'rbw-input-row' }, [inputEl, micBtn]),
      ]),
    ]);

    const listeningIndicator = panel.querySelector('.rbw-listening-indicator');

    const floatBtn = createElement('button', {
      type: 'button',
      className: 'rbw-btn',
      'aria-label': 'Open chat',
      innerHTML: micIconSvg,
      onclick: togglePanel,
    });

    document.body.appendChild(panel);
    document.body.appendChild(floatBtn);

    function startListening() {
      if (!hasSpeechRecognition || !recognition || isListening || !panelOpen) return;
      try {
        recognition.start();
        setListening(true);
      } catch (e) {}
    }

    function stopListening() {
      if (recognition && isListening) {
        try {
          recognition.abort();
        } catch (e) {}
      }
      setListening(false);
    }

    if (hasSpeechRecognition) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        if (transcript.trim()) {
          inputEl.value = transcript;
          sendMessage(transcript.trim());
        }
        setListening(false);
      };

      recognition.onerror = (e) => {
        if (e.error !== 'aborted') {
          addRetryListeningMessage();
        }
        setListening(false);
      };

      recognition.onend = () => setListening(false);

      micBtn.onclick = () => {
        if (isListening) {
          stopListening();
        } else {
          startListening();
        }
      };
    }

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const text = inputEl.value.trim();
        if (text) {
          sendMessage(text);
          inputEl.value = '';
        }
      }
    });

    function setListening(listening) {
      isListening = listening;
      floatBtn.classList.toggle('rbw-listening', listening);
      micBtn.classList.toggle('rbw-listening', listening);
      if (listeningIndicator) listeningIndicator.style.display = listening ? 'flex' : 'none';
    }

    function speak(text, onEnd) {
      if (!window.speechSynthesis || !text) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      u.pitch = 1;
      const voice = getSelectedVoice();
      if (voice) u.voice = voice;
      u.onend = onEnd;
      window.speechSynthesis.speak(u);
    }

    function speakWelcomeThenListen() {
      if (!window.speechSynthesis || !hasSpeechRecognition) return;
      const welcome = "Hi! I'm your Frisco Basecamp AI menu advisor. What are you in the mood for?";
      speak(welcome, () => {
        if (CONTINUOUS_VOICE && panelOpen) setTimeout(startListening, 400);
      });
    }

    function toggleFullScreen() {
      isFullScreen = !isFullScreen;
      panel.classList.toggle('rbw-panel-fullscreen', isFullScreen);
      floatBtn.classList.toggle('rbw-hidden', isFullScreen && panelOpen);
      fullscreenBtn.innerHTML = isFullScreen ? exitFullscreenIconSvg : fullscreenIconSvg;
      fullscreenBtn.title = isFullScreen ? 'Exit full screen' : 'Full screen';
      fullscreenBtn.setAttribute('aria-label', fullscreenBtn.title);
    }

    fullscreenBtn.onclick = toggleFullScreen;

    function startNewConversation() {
      window.speechSynthesis && window.speechSynthesis.cancel();
      stopListening();
      conversationHistory = [];
      welcomeSpoken = false;
      messagesEl.innerHTML = '';
      addMessage('bot', welcome);
      conversationHistory.push({ role: 'bot', text: welcome });
      voiceDropdown.style.display = 'none';
      if (CONTINUOUS_VOICE && hasSpeechRecognition && panelOpen) {
        welcomeSpoken = true;
        speakWelcomeThenListen();
      }
    }

    newChatBtn.onclick = startNewConversation;

    function togglePanel() {
      panelOpen = !panelOpen;
      panel.style.display = panelOpen ? 'flex' : 'none';
      floatBtn.classList.toggle('rbw-hidden', isFullScreen && panelOpen);
      if (panelOpen) {
        inputEl.focus();
        if (CONTINUOUS_VOICE && hasSpeechRecognition) {
          if (!welcomeSpoken) {
            welcomeSpoken = true;
            speakWelcomeThenListen();
          } else {
            setTimeout(startListening, 300);
          }
        }
      } else {
        stopListening();
        floatBtn.classList.remove('rbw-hidden');
      }
    }

    function addRetryListeningMessage() {
      const avatar = createElement('div', { className: 'rbw-message-avatar', innerHTML: assistantIconSvg });
      const retryBtn = createElement('button', {
        type: 'button',
        className: 'rbw-retry-btn',
        textContent: 'Try again',
      });
      retryBtn.onclick = () => startListening();
      const bubble = createElement('div', { className: 'rbw-bubble rbw-retry-bubble' }, [
        createElement('span', { textContent: 'Could not hear you. Please try typing instead. ' }),
        retryBtn,
      ]);
      const msg = createElement('div', { className: 'rbw-message rbw-message-bot' }, [avatar, bubble]);
      messagesEl.appendChild(msg);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function addMessage(role, text, isLoader = false) {
      const avatar = role === 'bot' ? createElement('div', { className: 'rbw-message-avatar', innerHTML: assistantIconSvg }) : createElement('div', { className: 'rbw-message-avatar' });
      const bubble = isLoader
        ? createElement('div', { className: 'rbw-loading rbw-thinking' }, [
            createElement('div', { className: 'rbw-brain-wrap', innerHTML: brainIconSvg }),
            createElement('span', { className: 'rbw-loading-text', textContent: 'Thinking...' }),
          ])
        : createElement('div', { className: 'rbw-bubble', textContent: text });

      const msg = createElement('div', {
        className: 'rbw-message rbw-message-' + role,
        'data-loader': isLoader ? 'true' : undefined,
      }, role === 'bot' ? [avatar, bubble] : [avatar, bubble]);

      messagesEl.appendChild(msg);
      messagesEl.scrollTop = messagesEl.scrollHeight;
      return msg;
    }

    function removeLoader() {
      const loader = messagesEl.querySelector('[data-loader="true"]');
      if (loader) loader.remove();
    }

    async function sendMessage(text) {
      addMessage('user', text);
      conversationHistory.push({ role: 'user', text });

      const loaderMsg = addMessage('bot', '', true);

      try {
        const res = await fetch(API_URL + '/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: conversationHistory.slice(0, -1),
          }),
        });

        const data = await res.json().catch(() => ({}));
        const reply = data.reply || "Sorry, I couldn't reach the server. Please try again.";

        if (!res.ok) throw new Error(reply);

        removeLoader();
        addMessage('bot', reply);
        conversationHistory.push({ role: 'bot', text: reply });

        if (window.speechSynthesis) {
          speak(reply, () => {
            if (CONTINUOUS_VOICE && hasSpeechRecognition && panelOpen) {
              setTimeout(startListening, 400);
            }
          });
        } else if (CONTINUOUS_VOICE && hasSpeechRecognition && panelOpen) {
          setTimeout(startListening, 400);
        }
      } catch (err) {
        removeLoader();
        addMessage('bot', "Sorry, I couldn't reach the server. Please try again.");
      }

      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    addMessage('bot', welcome);
    conversationHistory.push({ role: 'bot', text: welcome });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
