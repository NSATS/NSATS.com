/* NSATS visit records. The page sends one security event. Further measurement needs consent. */
(() => {
  'use strict';
  const endpoint = document.currentScript?.getAttribute('data-endpoint');
  if (!endpoint || !window.fetch) return;

  const cookieName = 'nsats_visitor_id';
  const privatePaths = /^\/(d|v|p|get|e|mynsats\/(?:verify|reset)|newsletter\/(?:confirm|stop)|dataset-link|access)(?:\/|$)/i;
  const consent = () => window.NSATSAnalyticsConsent?.isAllowed() === true &&
    navigator.globalPrivacyControl !== true;
  function randomId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  }
  function address(raw) {
    try {
      const url = new URL(raw, location.href);
      if (!['http:', 'https:'].includes(url.protocol)) return '';
      if (url.origin !== location.origin) return url.origin;
      const match = url.pathname.match(privatePaths);
      return url.origin + (match ? '/' + match[1] + '/[hidden]' : url.pathname);
    } catch (_) { return ''; }
  }
  function visitorId() {
    if (!consent()) return '';
    try {
      const read = () => document.cookie.split(';').map(s => s.trim())
        .find(s => s.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
      const saved = read();
      if (saved && /^[a-f0-9]{32}$/.test(saved)) return saved;
      const expires = window.NSATSAnalyticsConsent.choiceRecord?.()?.expiresAt;
      if (!(expires > Date.now())) return '';
      const id = randomId();
      const scope = /(^|\.)nsats\.com$/i.test(location.hostname) ? '; Domain=nsats.com' : '';
      document.cookie = cookieName + '=' + id + '; Path=/; SameSite=Lax; Secure; Expires=' +
        new Date(expires).toUTCString() + scope;
      return read() === id ? id : '';
    } catch (_) { return ''; }
  }
  let pid = randomId();
  let lastId = null;
  function post(body) {
    if (body.t === 'view' && ['beta.nsats.com', 'nsats.com', 'www.nsats.com'].includes(location.hostname) &&
        location.search && !privatePaths.test(location.pathname) && !/^\/search(?:\.html)?$/i.test(location.pathname)) {
      // The site search box is excluded: typed search words are never sent.
      // The receiver classifies the request in memory, then retains only matched security labels.
      body.securityQuery = location.search.slice(1, 1001);
    }
    fetch(endpoint, {method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
      keepalive: true, headers: {'Content-Type': 'text/plain'}, body: JSON.stringify(body)}).catch(() => {});
  }
  let active = false, visibleSince = null, dwell = 0, scroll = 0, lcp = 0, observer;
  const atEntry = consent();
  function visible() { return document.visibilityState === 'visible'; }
  function scrollNow() {
    if (!active || !consent()) return;
    const height = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0);
    if (height) scroll = Math.max(scroll, Math.min(100, Math.round(100 * (window.scrollY + innerHeight) / height)));
  }
  function sync() {
    const next = consent();
    if (next === active) return;
    active = next;
    observer?.disconnect();
    visibleSince = active && visible() ? performance.now() : null;
    dwell = scroll = lcp = 0;
    if (active && window.PerformanceObserver) {
      try {
        observer = new PerformanceObserver(list => {
          if (active && consent()) for (const item of list.getEntries()) lcp = Math.max(lcp, Math.round(item.startTime));
        });
        if (atEntry && initial) observer.observe({type: 'largest-contentful-paint', buffered: true});
      } catch (_) { /* Page timing is optional. */ }
    }
  }
  let initial = true;
  let includeNavigation = atEntry;
  function measure(type, href) {
    sync();
    if (!active) return false;
    const vid = visitorId();
    const choice = window.NSATSAnalyticsConsent.choiceRecord?.();
    if (!vid || !choice) return false;
    if (lastId && lastId !== vid) {
      // A fresh grant in the same open tab starts a separate page record.
      pid = randomId();
      dwell = scroll = lcp = 0;
      visibleSince = visible() ? performance.now() : null;
      includeNavigation = false;
      post({t: 'view', pid, url: address(location.href)});
    }
    lastId = vid;
    scrollNow();
    const nav = includeNavigation ? performance.getEntriesByType('navigation')[0] : null;
    const body = {t: type, pid, url: address(location.href), vid, choiceVersion: choice.version, choiceTime: choice.decidedAt, sw: screen.width, sh: screen.height,
      lang: navigator.language, tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      dwell: Math.round(dwell + (visibleSince === null ? 0 : performance.now() - visibleSince)),
      scroll, ttfb: Math.round(nav?.responseStart || 0), load: Math.round(nav?.loadEventEnd || 0), lcp};
    if (atEntry && includeNavigation && document.referrer) body.ref = address(document.referrer);
    if (href) body.href = href;
    post(body);
    return true;
  }
  sync();
  initial = false;
  // The security event is always sent, including when an older cached choice script gives no choice record.
  if (!(active && measure('view'))) post({t: 'view', pid, url: address(location.href)});

  addEventListener('nsats:analytics-choice', () => {
    if (!consent()) includeNavigation = false;
    sync();
  });
  addEventListener('scroll', scrollNow, {passive: true});
  document.addEventListener('click', e => {
    if (!consent()) return;
    const link = e.target.closest?.('a[href]');
    if (link) {
      const href = address(link.href);
      if (href) measure('click', href);
    }
  }, {capture: true, passive: true});
  function leave() {
    sync();
    if (!active || visibleSince === null) return;
    dwell += performance.now() - visibleSince;
    visibleSince = null;
    measure('ping');
  }
  document.addEventListener('visibilitychange', () => {
    sync();
    if (!visible()) leave();
    else if (active && visibleSince === null) visibleSince = performance.now();
  });
  addEventListener('pagehide', leave);
  setInterval(() => { if (consent() && visible()) measure('ping'); }, 30000);
  addEventListener('load', () => setTimeout(() => { if (consent() && visible()) measure('ping'); }, 1500));
})();
