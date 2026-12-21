/* Preserve existing choice deadlines. A new consent period starts only after a fresh choice. */
(() => {
  'use strict';
  const NAME = 'nsats_analytics_choice';
  const CLOSED = 'nsats_analytics_notice_closed';
  const VERSION = 'analytics-2026-12-21';
  const script = document.currentScript;
  // Site root for the legal links: data-site on the script tag (server pages carry an inline copy),
  // otherwise one folder above this file (assets/ on the website).
  const root = (() => {
    try {
      const site = script && script.getAttribute('data-site');
      if (site && /^https:\/\/[a-z0-9.-]+\/$/i.test(site)) return site;
      return new URL('../', script && script.src ? script.src : location.href).href;
    } catch (_) { return '/'; }
  })();
  const gpc = (() => { try { return navigator.globalPrivacyControl === true; } catch (_) { return false; } })();
  const now = () => Date.now();

  function sixMonths(time) {
    const date = new Date(time);
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + 6);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
    return date.getTime();
  }
  function read() {
    try {
      const values = cookieValues(NAME);
      if (values.length !== 1) return null;
      const value = JSON.parse(decodeURIComponent(values[0]));
      if (!value || (value.version !== VERSION && value.version !== 'legal-r5-2026-12-09' && !(value.version === 'legal-r4-2026-12-01' && value.choice === 'reject')) || !['accept', 'reject'].includes(value.choice)) return null;
      if (!Number.isSafeInteger(value.decidedAt) || !Number.isSafeInteger(value.expiresAt)) return null;
      if (value.decidedAt <= 0 || value.decidedAt > now() || value.expiresAt <= now()) return null;
      if (value.expiresAt !== sixMonths(value.decidedAt)) return null;
      return { version: value.version, choice: value.choice, decidedAt: value.decidedAt, expiresAt: value.expiresAt };
    } catch (_) { return null; }
  }
  // Retry only a one-way deletion proof, never the tracking identifier.
  // The necessary cookie lets a later page finish an interrupted withdrawal.
  const eraseCookie = 'nsats_erase_pending';
  const nsatsHost = /(^|\.)nsats\.com$/i.test(location.hostname);
  const scope = '; Path=/; SameSite=Lax' + (nsatsHost ? '; Domain=nsats.com; Secure' : '');
  const VISITOR = 'nsats_visitor_id';
  function cookieValues(name) {
    try {
      const prefix = name + '=';
      return document.cookie.split(';').map(s => s.trim())
        .filter(s => s.startsWith(prefix)).map(s => s.slice(prefix.length));
    } catch (_) { return []; }
  }
  function clearCookie(name) {
    // All versions used Path=/, with either a host-only or shared cookie.
    const expired = name + '=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT';
    try {
      document.cookie = expired + '; Path=/; SameSite=Lax';
      if (nsatsHost) document.cookie = expired + scope;
    } catch (_) {}
  }
  function setUntil(name, value, deadline) {
    // Never calculate a new six-month period on return. The original
    // decision controls both browser lifetimes, even for older releases.
    const seconds = Math.floor((deadline - now()) / 1000);
    if (seconds <= 0) { clearCookie(name); return; }
    try {
      document.cookie = name + '=' + value + scope + '; Expires=' +
        new Date(deadline).toUTCString() + '; Max-Age=' + seconds;
    } catch (_) {}
  }
  function pending() {
    return cookieValues(eraseCookie).flatMap(s => s.split('.')).filter(s => /^[a-f0-9]{64}$/.test(s));
  }
  function queue(proofs) {
    try {
      document.cookie = eraseCookie + '=' + proofs.join('.') + scope + '; Max-Age=' + (proofs.length ? 86400 : 0);
    } catch (_) { /* Try delivery immediately even when storage is unavailable. */ }
  }
  const sending = new Set();
  async function sendWithdrawal(proof) {
    if (sending.has(proof)) return;
    sending.add(proof);
    try {
      const response = await fetch('https://files.nsats.com/visit/e', {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
        headers: {'Content-Type': 'text/plain'}, body: JSON.stringify({t: 'withdraw', proof})
      });
      if (response.status === 204) {
        const saved = pending();
        if (saved.includes(proof)) queue(saved.filter(p => p !== proof));
      }
    } catch (_) { /* Queued until acknowledged, or for up to a day. */ }
    finally { sending.delete(proof); }
  }
  function retryWithdrawals() { pending().forEach(sendWithdrawal); }
  function eraseTracking() {
    const ids = cookieValues(VISITOR);
    if (!ids.length) return;
    clearCookie(VISITOR);
    for (const id of new Set(ids)) requestErasure(id);
  }
  async function requestErasure(id) {
    if (!/^[a-f0-9]{32}$/.test(id)) return;
    try {
      const bytes = new TextEncoder().encode('nsats-erase-v1:' + id);
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      const proof = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
      queue([...new Set([...pending(), proof])]);
      await sendWithdrawal(proof);
    } catch (_) {
      // No Web Crypto in an older browser. Use the secure receiver directly.
      try {
        await fetch('https://files.nsats.com/visit/e', {
          method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
          headers: {'Content-Type': 'text/plain'}, body: JSON.stringify({t: 'withdraw', vid: id})
        });
      } catch (_) {}
    }
  }
  window.addEventListener('online', retryWithdrawals);
  window.addEventListener('pageshow', retryWithdrawals);
  window.setInterval(retryWithdrawals, 60000);
  retryWithdrawals();

  let forcedOff = false;
  const isAllowed = () => !gpc && !forcedOff && read()?.choice === 'accept';
  function checkReturningBrowser() {
    const record = read();
    if (!record) {
      if (cookieValues(NAME).length) clearCookie(NAME);
      eraseTracking();
      return;
    }
    const ids = cookieValues(VISITOR);
    if (record.choice === 'accept' && !gpc && (ids.length > 1 ||
        (ids.length === 1 && !/^[a-f0-9]{32}$/.test(ids[0])))) {
      clearCookie(NAME);
      eraseTracking();
      return;
    }
    // Remove any old host-only copies before capping the shared cookies.
    if (nsatsHost && location.hostname !== 'nsats.com') {
      try {
        document.cookie = NAME + '=; Path=/; Max-Age=0';
        if (record.choice === 'accept' && !gpc) document.cookie = VISITOR + '=; Path=/; Max-Age=0';
      } catch (_) {}
    }
    setUntil(NAME, encodeURIComponent(JSON.stringify(record)), record.expiresAt);
    if (isAllowed() && ids.length === 1) setUntil(VISITOR, ids[0], record.expiresAt);
    else if (!isAllowed()) eraseTracking();
  }
  // The deferred visitor script can run before DOMContentLoaded.
  checkReturningBrowser();
  window.NSATSAnalyticsConsent = Object.freeze({ isAllowed, choiceRecord: () => isAllowed() ? read() : null, globalPrivacyControl: gpc });

  function el(tag, attrs, text) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    if (text) node.textContent = text;
    return node;
  }
  function link(href, text) { return el('a', { href: root + href }, text); }

  function build() {
    const region = el('section', { class: 'nsats-banner', id: 'nsats-analytics-choice', 'aria-labelledby': 'nsats-banner-title', hidden: '' });
    const inner = el('div', { class: 'nsats-banner-inner' });
    const text = el('div', { class: 'nsats-banner-text' });
    const heading = el('h2', { id: 'nsats-banner-title', tabindex: '-1' }, 'Your analytics choice');
    const p1 = el('p', {}, 'We log requests to detect attacks. With your permission, we measure site use and recognise repeat visits. You can change your choice at any time.');
    const objection = el('p', { class: 'nsats-objection' });
    const label = el('strong', {});
    label.append(link('nsats/trust/privacy/index.html#right-to-object', 'Your right to object'));
    objection.append(label, document.createTextNode(' — You can object to direct marketing at any time. When we rely on legitimate interests, you can object for reasons specific to your situation.'));
    const p2 = el('p', {});
    p2.append(link('nsats/trust/cookies/index.html', 'Cookies and analytics choices'), document.createTextNode(' · '), link('nsats/trust/privacy/index.html#collection', 'Privacy notice at collection'));
    const settings = el('div', { class: 'nsats-banner-settings', hidden: '' });
    const lineNecessary = el('p', {}, 'Necessary functions and security record: always active');
    const lineOptional = el('p', {});
    const lineGpc = el('p', { hidden: '' }, 'Your browser is sending Global Privacy Control. Optional analytics stays off while this signal is active.');
    settings.append(lineNecessary, lineOptional, lineGpc);
    const message = el('p', { role: 'status', 'aria-live': 'polite' });
    text.append(heading, p1, p2, objection, settings, message);
    const actions = el('div', { class: 'nsats-banner-actions' });
    const accept = el('button', { class: 'nsats-banner-button', type: 'button' }, 'Accept analytics');
    const reject = el('button', { class: 'nsats-banner-button', type: 'button' }, 'Reject analytics');
    const settingsButton = el('button', { class: 'nsats-banner-button', type: 'button', 'aria-expanded': 'false' }, 'Settings');
    actions.append(accept, reject, settingsButton);
    const close = el('button', { class: 'nsats-banner-close', type: 'button', 'aria-label': 'Close analytics notice without changing your choice' }, '×');
    inner.append(text, actions, close);
    region.append(inner);
    const status = el('div', { class: 'nsats-banner-status', id: 'nsats-analytics-status', role: 'status', 'aria-live': 'polite' });
    document.body.append(region, status);
    return { region, heading, settings, lineOptional, lineGpc, message, accept, reject, settingsButton, close, status };
  }

  function start() {
    // Revision 03 placed the notice inside each page; remove any copy left in a cached page.
    document.querySelectorAll('section.nsats-choice, .nsats-choice-status').forEach(n => n.remove());
    const ui = build();
    for (const form of document.querySelectorAll('form[method="post" i]')) {
      if (form.querySelector('[data-collection-link]')) continue;
      const note = el('p', { 'data-collection-link': '' });
      note.append(link('nsats/trust/privacy/index.html#collection', 'Privacy notice at collection'));
      form.prepend(note);
    }
    if (!document.querySelector('[data-analytics-settings]')) {
      // Pages without their own link: place it with the other legal links in the footer.
      const control = el('a', {href: '#nsats-analytics-choice', 'data-analytics-settings': ''}, 'Analytics settings');
      const row = document.querySelector('footer .review-links');
      if (row) row.insertBefore(control, row.querySelector('.locale-link'));
      else {
        const access = el('p', {class: 'nsats-settings-access'});
        access.append(control);
        (document.querySelector('footer') || document.querySelector('main') || document.body).append(access);
      }
    }
    // Keep the right accessible after a saved choice and with Global Privacy Control.
    const footerControl = document.querySelector('footer [data-analytics-settings], .nsats-settings-access [data-analytics-settings]') ||
      document.querySelector('[data-analytics-settings]');
    if (footerControl && !footerControl.parentElement.querySelector('a[href$="#right-to-object"]')) {
      footerControl.after(document.createTextNode(' '), link('nsats/trust/privacy/index.html#right-to-object', 'Your right to object'));
    }
    ui.accept.disabled = gpc;
    const links = Array.from(document.querySelectorAll('[data-analytics-settings]'));
    let returnFocus = null;
    let dismissed = false;
    let saveFailed = false;
    let spacer = '';

    function closedThisSession() { try { return window.sessionStorage.getItem(CLOSED) === '1'; } catch (_) { return false; } }
    function rememberClosed(on) {
      try { if (on) window.sessionStorage.setItem(CLOSED, '1'); else window.sessionStorage.removeItem(CLOSED); } catch (_) { /* shown again on the next page */ }
    }
    function day(time) { return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
    function describe() {
      const record = read();
      if (gpc) ui.lineOptional.textContent = 'Optional NSATS analytics is off.';
      else if (saveFailed) ui.lineOptional.textContent = 'Optional NSATS analytics: off. Your browser could not save a choice.';
      else if (record && record.choice === 'accept') ui.lineOptional.textContent = 'Optional NSATS analytics: on. You accepted on ' + day(record.decidedAt) + '; this choice lasts until ' + day(record.expiresAt) + '.';
      else if (record) ui.lineOptional.textContent = 'Optional NSATS analytics: off. You rejected on ' + day(record.decidedAt) + '; this choice lasts until ' + day(record.expiresAt) + '.';
      else ui.lineOptional.textContent = 'Optional NSATS analytics: off until chosen';
      ui.lineGpc.hidden = !gpc;
    }
    function pad() {
      // Keep the end of the page reachable above the banner.
      if (ui.region.hidden) { document.body.style.paddingBottom = spacer; return; }
      document.body.style.paddingBottom = (ui.region.offsetHeight + 8) + 'px';
    }
    function announce(reason, record = read()) {
      if (!isAllowed()) eraseTracking();
      window.dispatchEvent(new CustomEvent('nsats:analytics-choice', { detail: { allowed: isAllowed(), reason, record } }));
    }
    function show(asSettings, focus) {
      ui.region.hidden = false;
      ui.settings.hidden = !asSettings;
      ui.settingsButton.setAttribute('aria-expanded', asSettings ? 'true' : 'false');
      ui.heading.textContent = asSettings ? 'Analytics settings' : 'Your analytics choice';
      ui.message.textContent = '';
      describe();
      pad();
      if (focus) ui.heading.focus();
    }
    function hide() {
      const inside = ui.region.contains(document.activeElement);
      ui.region.hidden = true;
      pad();
      if (inside) {
        const target = returnFocus || document.querySelector('main');
        if (target && !returnFocus && !target.hasAttribute('tabindex')) target.tabIndex = -1;
        target?.focus({ preventScroll: true });
      }
      returnFocus = null;
    }
    function choose(choice) {
      if (gpc && choice === 'accept') return;
      // A second press cannot renew an existing tracking period.
      if (choice === 'accept' && isAllowed()) { hide(); return; }
      if (choice === 'reject') { forcedOff = true; announce('withdrawal'); }
      const decidedAt = now();
      const record = { version: VERSION, choice, decidedAt, expiresAt: sixMonths(decidedAt) };
      setUntil(NAME, encodeURIComponent(JSON.stringify(record)), record.expiresAt);
      const saved = read();
      if (!saved || saved.choice !== choice || saved.decidedAt !== decidedAt) {
        forcedOff = true; saveFailed = true; describe();
        ui.message.textContent = 'Your browser could not save this choice. Optional analytics remains off.';
        announce('storage-unavailable');
        return;
      }
      forcedOff = false; dismissed = false; saveFailed = false;
      rememberClosed(false);
      describe();
      last = JSON.stringify(saved);
      announce('choice', saved);
      ui.status.textContent = choice === 'accept' ? 'Your analytics choice has been saved.' : 'Your choice has been saved. Optional analytics is off in this browser.';
      hide();
    }
    function dismiss() { dismissed = true; if (!read()) rememberClosed(true); hide(); }

    ui.accept.addEventListener('click', () => choose('accept'));
    ui.reject.addEventListener('click', () => choose('reject'));
    ui.settingsButton.addEventListener('click', () => show(ui.settings.hidden, true));
    ui.close.addEventListener('click', dismiss);
    ui.region.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } });
    links.forEach(a => a.addEventListener('click', e => { e.preventDefault(); returnFocus = a; show(true, true); }));
    window.addEventListener('resize', pad);

    // Keep the right and request form readable without requiring a cookie choice.
    // Following either link must not change stored consent or submit a form.
    function objectionTarget() {
      if (location.hash === '#right-to-object') return document.getElementById('right-to-object');
      if (location.hash === '#objection') return document.getElementById('objection');
      return null;
    }
    function openObjection() {
      const target = objectionTarget();
      if (!target) return;
      if (!ui.region.hidden) hide();
      if (target.id !== 'objection') return;
      const field = document.querySelector('main form select[name="request_type"]');
      if (field && !field.value) field.value = 'Objection to processing';
    }
    window.addEventListener('hashchange', openObjection);
    const wantsBanner = () => !read() && !dismissed && !gpc && !objectionTarget();
    let last = JSON.stringify(read());
    function sync() {
      const record = read();
      const next = JSON.stringify(record);
      if (next !== last) {
        if (!record && cookieValues(NAME).length) clearCookie(NAME);
        last = next;
        announce(record ? 'other-page-choice' : 'expired-or-removed', record);
        describe();
        if (!record) { dismissed = closedThisSession(); if (wantsBanner()) show(false, false); }
        else if (ui.settings.hidden) hide();
      }
    }
    window.addEventListener('focus', sync);
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', sync);
    window.setInterval(sync, 1000);

    spacer = document.body.style.paddingBottom || '';
    dismissed = closedThisSession();
    if (gpc && read()?.choice === 'accept') choose('reject');
    if (wantsBanner()) show(false, false); else { ui.region.hidden = true; describe(); }
    openObjection();
    announce('initial');
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
