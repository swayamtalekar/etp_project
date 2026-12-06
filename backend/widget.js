/**
 * ECHOSENSE Embeddable Customer Intelligence Widget (v1.0)
 * Usage:
 *   <script src="https://your-host/api/widget.js" data-business-key="es_live_..."></script>
 *
 * Renders an isolated Shadow DOM chat widget that routes visitor conversations
 * to the configured ECHOSENSE business account and receives live human staff replies.
 */
(function () {
  if (window.__ECHOSENSE_WIDGET_LOADED__) return;
  window.__ECHOSENSE_WIDGET_LOADED__ = true;

  var scriptEl =
    document.currentScript ||
    document.querySelector('script[data-business-key]');
  if (!scriptEl) {
    console.warn('[ECHOSENSE] Missing script element with data-business-key.');
    return;
  }

  var businessKey = scriptEl.getAttribute('data-business-key') || '';
  var channel = scriptEl.getAttribute('data-channel') || 'standalone_html';
  var autoOpen = scriptEl.getAttribute('data-auto-open') === 'true';
  var scriptSrc = scriptEl.getAttribute('src') || '';
  var apiOrigin = '';
  try {
    if (scriptSrc.startsWith('http://') || scriptSrc.startsWith('https://')) {
      apiOrigin = new URL(scriptSrc).origin;
    }
  } catch (e) {
    apiOrigin = '';
  }

  var storageKey = 'echosense_session_' + businessKey;
  var sessionId = '';
  try {
    sessionId = localStorage.getItem(storageKey) || '';
  } catch (e) {}
  if (!sessionId) {
    sessionId = 'web_' + Math.random().toString(36).slice(2, 11) + '_' + Date.now().toString(36);
    try {
      localStorage.setItem(storageKey, sessionId);
    } catch (e) {}
  }

  var host = document.createElement('div');
  host.id = 'echosense-widget-root';
  document.body.appendChild(host);
  var shadow = host.attachShadow({ mode: 'open' });

  var state = {
    open: autoOpen,
    sending: false,
    ticketCode: '',
    lastAnalysis: null,
    messages: [],
    config: {
      business_name: 'Support',
      bot_name: 'Support Assistant',
      bot_subtitle: 'Usually replies in seconds',
      bot_greeting: 'Hi! How can we help you today?',
      accent_color: '#173B34',
      widget_position: 'bottom-right',
      placeholder_text: 'Describe your question or issue...',
    },
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(iso) {
    if (!iso) return '';
    try {
      var d = new Date(iso);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  function render() {
    var cfg = state.config;
    var accent = cfg.accent_color || '#173B34';
    var isLeft = cfg.widget_position === 'bottom-left';
    var sideRule = isLeft ? 'left: 22px;' : 'right: 22px;';

    var msgsHtml = state.messages
      .map(function (m) {
        var isCust = m.sender === 'customer';
        var isStaff = m.sender === 'staff';
        var meta = isCust
          ? 'You'
          : isStaff
          ? escapeHtml(m.sender_name || 'Support Staff') + ' · Human Agent'
          : escapeHtml(m.sender_name || cfg.bot_name);
        return (
          '<div class="es-msg-row ' +
          (isCust ? 'es-cust' : 'es-in') +
          '">' +
          '<div class="es-msg-meta">' +
          meta +
          (m.created_at ? ' · ' + formatTime(m.created_at) : '') +
          '</div>' +
          '<div class="es-bubble ' +
          (isCust ? 'es-b-cust' : isStaff ? 'es-b-staff' : 'es-b-bot') +
          '">' +
          escapeHtml(m.content) +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    var ticketBanner = state.ticketCode
      ? '<div class="es-ticket-bar"><span>Ticket <strong>' +
        escapeHtml(state.ticketCode) +
        '</strong> synced to ' +
        escapeHtml(cfg.business_name) +
        '</span><button class="es-new-btn" id="es-reset" title="Start a new chat">New chat</button></div>'
      : '';

    shadow.innerHTML =
      '<style>' +
      ':host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }' +
      '.es-launcher { position: fixed; bottom: 22px; ' +
      sideRule +
      ' z-index: 2147483000; display: inline-flex; align-items: center; gap: 10px; padding: 12px 18px; border-radius: 999px; background: ' +
      accent +
      '; color: #fff; border: 1px solid rgba(255,255,255,0.14); cursor: pointer; box-shadow: 0 10px 28px rgba(15,23,26,0.22); font-size: 14px; font-weight: 600; transition: transform 0.15s ease, box-shadow 0.15s ease; }' +
      '.es-launcher:hover { transform: translateY(-2px); box-shadow: 0 14px 32px rgba(15,23,26,0.28); }' +
      '.es-panel { position: fixed; bottom: 82px; ' +
      sideRule +
      ' z-index: 2147483000; width: 372px; max-width: calc(100vw - 28px); height: 520px; max-height: calc(100vh - 110px); background: #FBFBF9; border: 1px solid #DFDCD3; border-radius: 14px; box-shadow: 0 20px 50px rgba(15,23,26,0.18); display: flex; flex-direction: column; overflow: hidden; }' +
      '.es-head { background: ' +
      accent +
      '; color: #fff; padding: 15px 16px; display: flex; align-items: center; justify-content: space-between; }' +
      '.es-head-title { font-size: 14.5px; font-weight: 600; letter-spacing: -0.01em; }' +
      '.es-head-sub { font-size: 12px; opacity: 0.82; margin-top: 2px; }' +
      '.es-close { background: rgba(255,255,255,0.14); border: none; color: #fff; width: 28px; height: 28px; border-radius: 7px; cursor: pointer; font-size: 16px; line-height: 1; }' +
      '.es-close:hover { background: rgba(255,255,255,0.24); }' +
      '.es-ticket-bar { background: #EFECE6; border-bottom: 1px solid #E2DFD7; padding: 7px 14px; font-size: 11.5px; color: #3D4247; display: flex; justify-content: space-between; align-items: center; }' +
      '.es-new-btn { background: #fff; border: 1px solid #D4D0C7; border-radius: 5px; font-size: 11px; padding: 2px 8px; cursor: pointer; color: #1F2428; }' +
      '.es-body { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 11px; }' +
      '.es-msg-row { display: flex; flex-direction: column; max-width: 86%; }' +
      '.es-cust { align-self: flex-end; align-items: flex-end; }' +
      '.es-in { align-self: flex-start; align-items: flex-start; }' +
      '.es-msg-meta { font-size: 10.5px; color: #6E7378; margin-bottom: 3px; padding: 0 2px; }' +
      '.es-bubble { padding: 9px 12px; border-radius: 11px; font-size: 13px; line-height: 1.48; white-space: pre-wrap; word-break: break-word; }' +
      '.es-b-cust { background: ' +
      accent +
      '; color: #fff; border-bottom-right-radius: 3px; }' +
      '.es-b-bot { background: #fff; color: #1A1D20; border: 1px solid #E2DFD7; border-bottom-left-radius: 3px; }' +
      '.es-b-staff { background: #ECF5F0; color: #123326; border: 1px solid #B7DEC8; border-bottom-left-radius: 3px; }' +
      '.es-presets { padding: 6px 14px 4px; display: flex; gap: 6px; flex-wrap: wrap; border-top: 1px solid #ECE9E2; background: #F7F6F2; }' +
      '.es-chip { font-size: 11px; background: #fff; border: 1px solid #D9D6CD; color: #2D3237; padding: 4px 8px; border-radius: 6px; cursor: pointer; text-align: left; }' +
      '.es-chip:hover { border-color: ' +
      accent +
      '; }' +
      '.es-form { display: flex; gap: 8px; padding: 10px 12px; background: #fff; border-top: 1px solid #E2DFD7; }' +
      '.es-input { flex: 1; border: 1px solid #D6D3CB; border-radius: 8px; padding: 9px 11px; font-size: 13px; outline: none; font-family: inherit; color: #15171A; }' +
      '.es-input:focus { border-color: ' +
      accent +
      '; }' +
      '.es-send { background: ' +
      accent +
      '; color: #fff; border: none; border-radius: 8px; padding: 0 14px; font-size: 13px; font-weight: 600; cursor: pointer; }' +
      '.es-send:disabled { opacity: 0.55; cursor: not-allowed; }' +
      '.es-foot { text-align: center; font-size: 10.5px; color: #7C8186; padding: 5px 10px 7px; background: #fff; border-top: 1px solid #F1EFEA; }' +
      '</style>' +
      (state.open
        ? '<div class="es-panel" role="dialog" aria-label="Customer support chat">' +
          '<div class="es-head">' +
          '<div><div class="es-head-title">' +
          escapeHtml(cfg.bot_name) +
          '</div><div class="es-head-sub">' +
          escapeHtml(cfg.bot_subtitle) +
          '</div></div>' +
          '<button class="es-close" id="es-close" aria-label="Close chat">×</button>' +
          '</div>' +
          ticketBanner +
          '<div class="es-body" id="es-body">' +
          msgsHtml +
          '</div>' +
          (!state.ticketCode
            ? '<div class="es-presets">' +
              '<button class="es-chip" data-sample="My order was supposed to arrive three days ago. I have contacted support twice and nobody has helped me.">Try delayed order example</button>' +
              '<button class="es-chip" data-sample="The ceramic vase in order #KR-5104 arrived cracked with very little padding.">Damaged item</button>' +
              '</div>'
            : '') +
          '<form class="es-form" id="es-form">' +
          '<input class="es-input" id="es-input" type="text" placeholder="' +
          escapeHtml(cfg.placeholder_text) +
          '" ' +
          (state.sending ? 'disabled' : '') +
          ' autocomplete="off" />' +
          '<button class="es-send" type="submit" ' +
          (state.sending ? 'disabled' : '') +
          '>' +
          (state.sending ? '...' : 'Send') +
          '</button>' +
          '</form>' +
          '<div class="es-foot">Powered by <strong>ECHOSENSE</strong> · AI-assisted human support</div>' +
          '</div>'
        : '') +
      '<button class="es-launcher" id="es-toggle" aria-label="Open support chat">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' +
      '<span>' +
      (state.open ? 'Close help' : escapeHtml(cfg.bot_name)) +
      '</span>' +
      '</button>';

    var toggleBtn = shadow.getElementById('es-toggle');
    if (toggleBtn) {
      toggleBtn.onclick = function () {
        state.open = !state.open;
        render();
        scrollBottom();
      };
    }

    var closeBtn = shadow.getElementById('es-close');
    if (closeBtn) {
      closeBtn.onclick = function () {
        state.open = false;
        render();
      };
    }

    var resetBtn = shadow.getElementById('es-reset');
    if (resetBtn) {
      resetBtn.onclick = function () {
        sessionId = 'web_' + Math.random().toString(36).slice(2, 11) + '_' + Date.now().toString(36);
        try {
          localStorage.setItem(storageKey, sessionId);
        } catch (e) {}
        state.ticketCode = '';
        state.messages = [
          {
            sender: 'bot',
            sender_name: state.config.bot_name,
            content: state.config.bot_greeting,
            created_at: new Date().toISOString(),
          },
        ];
        render();
      };
    }

    var chips = shadow.querySelectorAll('.es-chip');
    chips.forEach(function (chip) {
      chip.onclick = function () {
        var txt = chip.getAttribute('data-sample');
        if (txt) sendMessage(txt);
      };
    });

    var form = shadow.getElementById('es-form');
    if (form) {
      form.onsubmit = function (e) {
        e.preventDefault();
        var inp = shadow.getElementById('es-input');
        var val = (inp && inp.value ? inp.value : '').trim();
        if (!val || state.sending) return;
        sendMessage(val);
      };
    }

    scrollBottom();
  }

  function scrollBottom() {
    var b = shadow.getElementById('es-body');
    if (b) b.scrollTop = b.scrollHeight;
  }

  function sendMessage(text) {
    state.sending = true;
    state.messages.push({
      sender: 'customer',
      sender_name: 'Website Visitor',
      content: text,
      created_at: new Date().toISOString(),
    });
    render();

    fetch(apiOrigin + '/api/widget/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        business_key: businessKey,
        session_id: sessionId,
        message: text,
        customer_name: 'Storefront Visitor',
        channel: channel,
      }),
    })
      .then(function (r) {
        return r.json().then(function (data) {
          return { ok: r.ok, data: data };
        });
      })
      .then(function (res) {
        state.sending = false;
        if (!res.ok) {
          state.messages.push({
            sender: 'bot',
            sender_name: state.config.bot_name,
            content:
              (res.data && res.data.detail) ||
              'Unable to deliver message. Please check the widget embed key.',
            created_at: new Date().toISOString(),
          });
          render();
          return;
        }
        var data = res.data;
        if (data && data.conversation) {
          state.ticketCode = data.conversation.ticket_code || '';
        }
        if (data && Array.isArray(data.messages)) {
          state.messages = data.messages;
        }
        render();
        var inp = shadow.getElementById('es-input');
        if (inp) inp.focus();
      })
      .catch(function () {
        state.sending = false;
        state.messages.push({
          sender: 'bot',
          sender_name: state.config.bot_name,
          content: 'Connection hiccup — please try sending your message again.',
          created_at: new Date().toISOString(),
        });
        render();
      });
  }

  function pollSession() {
    if (!state.ticketCode) return;
    fetch(apiOrigin + '/api/widget/session/' + encodeURIComponent(sessionId) + '?key=' + encodeURIComponent(businessKey))
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.messages)) return;
        if (data.messages.length !== state.messages.length) {
          state.messages = data.messages;
          render();
        }
      })
      .catch(function () {});
  }

  function init() {
    fetch(apiOrigin + '/api/widget/config?key=' + encodeURIComponent(businessKey))
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (cfg) {
        if (cfg) state.config = Object.assign(state.config, cfg);
        return fetch(
          apiOrigin + '/api/widget/session/' + encodeURIComponent(sessionId) + '?key=' + encodeURIComponent(businessKey)
        );
      })
      .then(function (r) {
        return r && r.ok ? r.json() : null;
      })
      .then(function (sess) {
        if (sess && sess.conversation && Array.isArray(sess.messages) && sess.messages.length > 0) {
          state.ticketCode = sess.conversation.ticket_code;
          state.messages = sess.messages;
        } else {
          state.messages = [
            {
              sender: 'bot',
              sender_name: state.config.bot_name,
              content: state.config.bot_greeting,
              created_at: new Date().toISOString(),
            },
          ];
        }
        render();
      })
      .catch(function () {
        state.messages = [
          {
            sender: 'bot',
            sender_name: state.config.bot_name,
            content: state.config.bot_greeting,
            created_at: new Date().toISOString(),
          },
        ];
        render();
      });

    setInterval(pollSession, 3000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
