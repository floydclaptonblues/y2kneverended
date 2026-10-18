/* FlightLab demonstrations: presentation integration only.
 * Load immediately BEFORE app.js so the site's existing tab binding sees the panel.
 * The six files under flightlab-demonstrations/ are unchanged export assets.
 */
(() => {
  'use strict';
  const script = document.currentScript;
  const tabs = document.querySelector('.workspace > .tabs');
  const workspace = tabs && tabs.parentElement;
  if (!script || !tabs || !workspace || document.getElementById('tab-flightlab')) return;
  const base = new URL('.', script.src);
  const playbackURL = new URL('flightlab-demonstrations/index.html#both', base);
  const acceptedHash = /^#flightlab(?:\/(c120|arm_a|both))?$/;
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== null && text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  tabs.dataset.flightlabTabs = 'true';
  const tab = make('button', 'FlightLab Demos', 'tab');
  tab.type = 'button';
  tab.dataset.tab = 'flightlab';
  tab.id = 'flightlab-tab';
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', 'tab-flightlab');
  tab.setAttribute('aria-selected', 'false');
  const satcomTab = tabs.querySelector('[data-tab="satcom"]');
  if (satcomTab) satcomTab.insertAdjacentElement('afterend', tab); else tabs.append(tab);

  const panel = make('div', null, 'tab-panel');
  panel.id = 'tab-flightlab';
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tab.id);
  panel.append(make('div', 'SATCOM FLIGHTLAB — SAVED DEMONSTRATIONS / VIEW ONLY', 'panel-caption'));
  const intro = make('div', null, 'flightlab-intro');
  intro.append(make('h2', 'Watch the reference flights.'));
  intro.append(make('p', 'C120 and Arm A, plus a comparison view of the same two saved flights. Play, pause, replay, seek, or change playback speed. No flight parameters or experiments can be changed.'));
  intro.append(make('p', '7 March 2014 19:41:03 → 8 March 00:11:00 UTC. Historical commanded-flight references—not measured aircraft telemetry or crash locations.', 'flightlab-scope'));
  const full = make('a', 'Open full-size playback', 'win-button flightlab-full-size');
  full.href = playbackURL.href;
  full.target = '_blank';
  full.rel = 'noopener noreferrer';
  intro.append(full);
  panel.append(intro);

  const loading = make('p', 'Playback loads when this tab is opened.', 'flightlab-loading');
  loading.id = 'flightlab-loading';
  loading.setAttribute('role', 'status');
  panel.append(loading);
  const frame = make('iframe', null, 'flightlab-frame sunken');
  frame.id = 'flightlab-frame';
  frame.title = 'SATCOM FlightLab: C120 and Arm A saved demonstrations';
  frame.referrerPolicy = 'no-referrer';
  // This is an inspected, same-site document, not third-party or user-supplied HTML.
  // Its own CSP blocks network connections, forms and embedded objects.
  panel.append(frame);
  panel.append(make('p', 'Playback pauses at each supported handshake. Scroll inside the demonstration for saved signal components, all event rows and original qualifications. No new flight, score or calibration is computed.', 'flightlab-scope flightlab-bottom-note'));
  workspace.append(panel);

  let loaded = false;
  function pausePlayback() {
    try {
      const button = frame.contentDocument && frame.contentDocument.getElementById('play');
      if (button && /Pause/.test(button.textContent)) button.click();
    } catch (_) { /* Full-size/file previews may not share the hosting origin. */ }
  }
  function loadPlayback() {
    if (loaded) return;
    loaded = true;
    const match = location.hash.match(acceptedHash);
    const url = new URL(playbackURL.href);
    url.hash = match && match[1] ? match[1] : 'both';
    loading.textContent = 'Loading saved FlightLab playback…';
    frame.src = url.href;
  }
  frame.addEventListener('load', () => {
    if (!loaded) return;
    try {
      const doc = frame.contentDocument;
      if (!doc || !doc.getElementById('map') || !doc.getElementById('all-events')) {
        loading.textContent = 'Embedded playback is unavailable. Use the full-size link above.';
        return;
      }
      loading.textContent = 'Saved playback ready. Press Play to begin; all original result labels are retained.';
      if (!panel.classList.contains('active') || document.hidden) pausePlayback();
    } catch (_) {
      loading.textContent = 'Playback opened. The full-size link is available above.';
    }
  });
  frame.addEventListener('error', () => {
    loading.textContent = 'Playback could not load. Use the full-size link above.';
  });

  tab.addEventListener('click', () => {
    loadPlayback();
    try {
      if (!acceptedHash.test(location.hash)) history.replaceState(null, '', '#flightlab');
    } catch (_) { /* A file:// preview need not support history replacement. */ }
  });
  new MutationObserver(() => {
    const active = panel.classList.contains('active');
    tab.setAttribute('aria-selected', String(active));
    if (!active) pausePlayback();
  }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  tabs.addEventListener('click', event => {
    const other = event.target.closest('[data-tab]');
    if (!other || other === tab) return;
    pausePlayback();
    try {
      if (acceptedHash.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    } catch (_) { /* Do not interfere with the existing tab operation. */ }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausePlayback(); });
  window.addEventListener('pagehide', pausePlayback);

  const overview = document.querySelector('.overview-box');
  if (overview) {
    const p = make('p', null, 'flightlab-overview-link');
    const link = make('a', 'Watch the saved FlightLab demonstrations');
    link.href = '#flightlab';
    link.addEventListener('click', event => {
      event.preventDefault();
      tab.click();
      tab.focus();
      panel.scrollIntoView({ block: 'start' });
    });
    p.append(link, document.createTextNode(' — C120, Arm A and comparison playback. View only; no simulator access.'));
    overview.append(p);
  }
  function openFromHash() {
    if (!acceptedHash.test(location.hash)) return;
    tab.click();
    // app.js owns tab selection. A load-order error must not be silently hidden.
    if (!panel.classList.contains('active')) {
      loading.textContent = 'Site tab binding is unavailable. Open the full-size playback above.';
    }
  }
  window.addEventListener('hashchange', openFromHash);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', openFromHash, { once: true });
  else setTimeout(openFromHash, 0);
})();
