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

  const CSS = `/* Restaurant Voice Bot Widget - Waiter/Assistant Style */

.rbw-root,
:root {
  --rbw-primary: #ff5722;
  --rbw-primary-light: rgba(255, 87, 34, 0.12);
  --rbw-panel-width: 340px;
  --rbw-panel-max-height: 440px;
  --rbw-radius: 16px;
  --rbw-radius-sm: 12px;
  --rbw-shadow: 0 8px 32px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.08);
  --rbw-shadow-hover: 0 12px 40px rgba(0, 0, 0, 0.16);
  --rbw-font: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
}

/* Floating button - gentle entrance + hover */
.rbw-btn {
  position: fixed;
  bottom: 24px;
  right: 24px;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--rbw-primary) 0%, #e64a19 100%);
  border: none;
  cursor: pointer;
  box-shadow: var(--rbw-shadow);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.25s ease;
  animation: rbw-btn-enter 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.2s both;
}

.rbw-btn:hover {
  transform: scale(1.08) translateY(-2px);
  box-shadow: var(--rbw-shadow-hover);
}

.rbw-btn:active {
  transform: scale(0.96);
}

@keyframes rbw-btn-enter {
  from {
    opacity: 0;
    transform: scale(0.5) translateY(20px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.rbw-btn svg {
  width: 28px;
  height: 28px;
  fill: white;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.2));
}

/* Listening - assistant is ready animation */
.rbw-btn.rbw-listening {
  animation: rbw-listening-pulse 1s ease-in-out infinite;
}

.rbw-btn.rbw-listening::before {
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  border: 2px solid var(--rbw-primary);
  animation: rbw-listening-ring 1.5s ease-out infinite;
  opacity: 0.5;
}

.rbw-btn.rbw-listening::after {
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  border: 2px solid var(--rbw-primary);
  animation: rbw-listening-ring 1.5s ease-out 0.5s infinite;
  opacity: 0.5;
}

@keyframes rbw-listening-pulse {
  0%, 100% { transform: scale(1); box-shadow: var(--rbw-shadow); }
  50% { transform: scale(1.05); box-shadow: 0 0 0 8px var(--rbw-primary-light); }
}

@keyframes rbw-listening-ring {
  0% { transform: scale(0.9); opacity: 0.6; }
  100% { transform: scale(1.5); opacity: 0; }
}

/* Panel - card-style assistant window */
.rbw-panel {
  position: fixed;
  bottom: 96px;
  right: 24px;
  width: var(--rbw-panel-width);
  max-width: calc(100vw - 48px);
  max-height: var(--rbw-panel-max-height);
  background: #fff;
  border-radius: var(--rbw-radius);
  box-shadow: var(--rbw-shadow);
  display: flex;
  flex-direction: column;
  z-index: 9998;
  font-family: var(--rbw-font);
  overflow: hidden;
  animation: rbw-panel-enter 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  border: 1px solid rgba(0, 0, 0, 0.06);
}

@keyframes rbw-panel-enter {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* Full screen mode */
.rbw-panel.rbw-panel-fullscreen {
  inset: 0;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  border-radius: 0;
}

.rbw-panel-fullscreen .rbw-messages {
  max-height: none;
  flex: 1;
  min-height: 200px;
}

.rbw-fullscreen {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: white;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.rbw-fullscreen:hover {
  background: rgba(255, 255, 255, 0.35);
}

.rbw-fullscreen svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}

/* Voice selector */
.rbw-voice-dropdown-wrap {
  position: relative;
  flex-shrink: 0;
}

.rbw-voice-dropdown-wrap.rbw-hidden {
  display: none !important;
}

.rbw-voice-btn {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: white;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  transition: all 0.2s ease;
}

.rbw-voice-btn:hover {
  background: rgba(255, 255, 255, 0.35);
}

.rbw-voice-btn svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}

/* New conversation button */
.rbw-new-chat {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: white;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.rbw-new-chat:hover {
  background: rgba(255, 255, 255, 0.35);
}

.rbw-new-chat svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}

.rbw-voice-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 8px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  padding: 8px 0;
  max-height: 240px;
  overflow-y: auto;
  z-index: 10000;
  min-width: 180px;
}

.rbw-voice-opt {
  display: block;
  width: 100%;
  padding: 10px 16px;
  border: none;
  background: none;
  text-align: left;
  font-size: 13px;
  cursor: pointer;
  color: #333;
  font-family: inherit;
  transition: background 0.15s ease;
}

.rbw-voice-opt:hover {
  background: #f5f5f5;
}

.rbw-voice-opt.rbw-voice-selected {
  background: var(--rbw-primary-light);
  color: var(--rbw-primary);
  font-weight: 600;
}

.rbw-voice-empty {
  padding: 12px 16px;
  font-size: 13px;
  color: #888;
}

/* Header - assistant badge style */
.rbw-header {
  padding: 18px 20px;
  background: linear-gradient(135deg, var(--rbw-primary) 0%, #e64a19 100%);
  color: white;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.rbw-header-content {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.rbw-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.rbw-avatar svg {
  width: 24px;
  height: 24px;
  fill: white;
  opacity: 0.95;
}

.rbw-header-title {
  flex: 1;
  min-width: 0;
}

.rbw-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.rbw-header-subtitle {
  margin: 2px 0 0;
  font-size: 11px;
  opacity: 0.9;
  font-weight: 400;
}

.rbw-close {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: white;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  line-height: 1;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.rbw-close:hover {
  background: rgba(255, 255, 255, 0.35);
  transform: rotate(90deg);
}

/* Messages - chat bubbles with assistant style */
.rbw-messages {
  flex: 1;
  overflow-y: auto;
  padding: 20px 16px;
  min-height: 220px;
  max-height: 300px;
  background: linear-gradient(180deg, #fafafa 0%, #fff 100%);
  scroll-behavior: smooth;
}

.rbw-message {
  margin-bottom: 16px;
  display: flex;
  align-items: flex-end;
  gap: 10px;
}

.rbw-message-user {
  flex-direction: row-reverse;
}

.rbw-message-bot {
  animation: rbw-msg-bot-in 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.rbw-message-user {
  animation: rbw-msg-user-in 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes rbw-msg-bot-in {
  from {
    opacity: 0;
    transform: translateX(-16px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}

@keyframes rbw-msg-user-in {
  from {
    opacity: 0;
    transform: translateX(16px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}

.rbw-message-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--rbw-primary-light);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.rbw-message-user .rbw-message-avatar {
  display: none;
}

.rbw-message-avatar svg {
  width: 14px;
  height: 14px;
  fill: var(--rbw-primary);
}

.rbw-message-user .rbw-bubble {
  background: linear-gradient(135deg, var(--rbw-primary) 0%, #e64a19 100%);
  color: white;
  margin-left: 0;
  margin-right: 0;
  border-bottom-right-radius: 6px;
}

.rbw-message-bot .rbw-bubble {
  background: white;
  color: #333;
  border: 1px solid rgba(0, 0, 0, 0.08);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  border-bottom-left-radius: 6px;
}

.rbw-bubble {
  max-width: 80%;
  padding: 12px 16px;
  border-radius: 18px;
  font-size: 14px;
  line-height: 1.5;
  transition: transform 0.2s ease;
}

.rbw-bubble:hover {
  transform: translateY(-1px);
}

/* Loading - assistant is thinking (brain animation) */
.rbw-loading {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: white;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 18px;
  border-bottom-left-radius: 6px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  max-width: 220px;
}

.rbw-loading.rbw-thinking .rbw-brain-wrap {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: rbw-brain-pulse 1.5s ease-in-out infinite;
}

.rbw-loading.rbw-thinking .rbw-brain-wrap svg {
  width: 28px;
  height: 28px;
  fill: var(--rbw-primary);
}

@keyframes rbw-brain-pulse {
  0%, 100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.15);
    opacity: 0.85;
  }
}

.rbw-loading-text {
  font-size: 13px;
  color: #666;
  font-weight: 500;
}

/* Input area - refined */
.rbw-input-area {
  padding: 16px;
  background: white;
  border-top: 1px solid rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rbw-input-row {
  display: flex;
  gap: 10px;
  align-items: center;
}

/* Listening indicator - sound wave animation */
.rbw-listening-indicator {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  background: var(--rbw-primary-light);
  border-radius: 12px;
  border: 1px solid rgba(255, 87, 34, 0.2);
}

.rbw-listening-waves {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 20px;
}

.rbw-listening-waves span {
  width: 4px;
  height: 12px;
  border-radius: 2px;
  background: var(--rbw-primary);
  transform-origin: center bottom;
  animation: rbw-wave-bounce 1s ease-in-out infinite;
}

.rbw-listening-waves span:nth-child(1) { animation-delay: 0s; }
.rbw-listening-waves span:nth-child(2) { animation-delay: 0.1s; }
.rbw-listening-waves span:nth-child(3) { animation-delay: 0.2s; }
.rbw-listening-waves span:nth-child(4) { animation-delay: 0.3s; }
.rbw-listening-waves span:nth-child(5) { animation-delay: 0.4s; }

@keyframes rbw-wave-bounce {
  0%, 100% { transform: scaleY(0.5); opacity: 0.6; }
  50% { transform: scaleY(1); opacity: 1; }
}

.rbw-listening-text {
  font-size: 13px;
  color: var(--rbw-primary);
  font-weight: 500;
}

.rbw-mic-btn.rbw-listening {
  animation: rbw-mic-pulse 1s ease-in-out infinite;
  box-shadow: 0 0 0 4px var(--rbw-primary-light);
}

@keyframes rbw-mic-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}

/* Retry listening button */
.rbw-retry-bubble {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.rbw-retry-btn {
  background: var(--rbw-primary);
  color: white;
  border: none;
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.rbw-retry-btn:hover {
  background: #e64a19;
  transform: scale(1.05);
}

.rbw-input {
  flex: 1;
  padding: 12px 18px;
  border: 2px solid #e8e8e8;
  border-radius: 24px;
  font-size: 14px;
  font-family: inherit;
  outline: none;
  transition: all 0.25s ease;
  background: #f8f8f8;
}

.rbw-input:focus {
  border-color: var(--rbw-primary);
  background: white;
  box-shadow: 0 0 0 4px var(--rbw-primary-light);
}

.rbw-input::placeholder {
  color: #999;
}

.rbw-mic-btn {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--rbw-primary) 0%, #e64a19 100%);
  border: none;
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.rbw-mic-btn:hover {
  transform: scale(1.08);
  box-shadow: 0 4px 12px rgba(255, 87, 34, 0.4);
}

.rbw-mic-btn:active {
  transform: scale(0.95);
}

.rbw-mic-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.rbw-mic-btn.rbw-hidden,
.rbw-btn.rbw-hidden {
  display: none !important;
}

.rbw-mic-btn svg {
  width: 22px;
  height: 22px;
  fill: currentColor;
}

/* Mobile */
@media (max-width: 380px) {
  .rbw-panel {
    right: 12px;
    left: 12px;
    width: auto;
    max-width: none;
    bottom: 88px;
  }

  .rbw-btn {
    right: 16px;
    bottom: 16px;
  }
}
`;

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
