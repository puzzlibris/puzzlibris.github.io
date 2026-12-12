/* Optional GA4 analytics. No Google request occurs until the visitor opts in. */
(() => {
  "use strict";
  const id = document.documentElement.dataset.analyticsId || "";
  const cloudflareToken = document.documentElement.dataset.cloudflareToken || "";
  const testTraffic = new URLSearchParams(location.search).has("puzzlibris_test");
  const debugTraffic = new URLSearchParams(location.search).has("puzzlibris_debug");
  const privateSignal = navigator.globalPrivacyControl === true;
  const enabled = /^G-[A-Z0-9]+$/.test(id) && location.protocol === "https:" &&
    location.hostname === "puzzlibris.github.io" && !testTraffic &&
    !privateSignal;
  const key = "puzzlibris-analytics-choice";
  const savedChoice = localStorage.getItem(key);
  const cloudflareEnabled = /^[a-f0-9]{32}$/i.test(cloudflareToken) &&
    location.protocol === "https:" && location.hostname === "puzzlibris.github.io" &&
    !testTraffic && !privateSignal && navigator.doNotTrack !== "1" && savedChoice !== "no";
  let cloudflareLoaded = false;
  if (cloudflareEnabled) {
    const beacon = document.createElement("script");
    beacon.type = "module";
    beacon.src = "https://static.cloudflareinsights.com/beacon.min.js";
    beacon.dataset.cfBeacon = JSON.stringify({ token: cloudflareToken });
    document.head.append(beacon);
    cloudflareLoaded = true;
  }
  let active = false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  const gtag = window.gtag;
  const state = { enabled, reason: testTraffic ? "test-url-excluded" :
    navigator.globalPrivacyControl === true ? "global-privacy-control" : enabled ? "ready" : "not-live-site",
    consent: savedChoice || "unset", tag: "not-loaded", eventsQueued: 0,
    cloudflare: cloudflareLoaded ? "loaded" : "not-loaded" };
  function start() {
    if (!enabled || active) return;
    active = true;
    state.consent = "yes";
    state.tag = "loading";
    gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    gtag("consent", "update", { analytics_storage: "granted" });
    gtag("js", new Date());
    gtag("config", id, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      ...(debugTraffic ? { debug_mode: true } : {}) });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    script.onload = () => { state.tag = "loaded"; };
    script.onerror = () => { state.tag = "blocked-or-network-error"; };
    document.head.append(script);
    const page = { page_location: location.origin + location.pathname, page_title: document.title };
    if (debugTraffic) page.debug_mode = true;
    if (document.documentElement.dataset.resourceId) {
      page.resource_id = document.documentElement.dataset.resourceId;
      page.resource_category = document.documentElement.dataset.resourceCategory;
    }
    gtag("event", "page_view", page);
    state.eventsQueued++;
  }
  function event(name, parameters) {
    if (active) { gtag("event", name, debugTraffic ? { ...parameters, debug_mode: true } : parameters); state.eventsQueued++; }
  }
  function setChoice(choice) {
    if (choice !== "yes" && choice !== "no") return;
    localStorage.setItem(key, choice);
    state.consent = choice;
    if (choice === "yes") start();
    else if (active || cloudflareLoaded) location.reload();
  }
  window.puzzlibrisAnalytics = { event, setChoice, status: () => ({ ...state }) };
  const recent = new Map();
  document.addEventListener("click", e => {
    const link = e.target.closest("a[data-track-action]");
    if (!link || !active || e.defaultPrevented) return;
    const action = link.dataset.trackAction;
    if (!new Set(["resource_open", "resource_download_click"]).has(action)) return;
    const resource = link.dataset.resourceId;
    const now = Date.now();
    if (now - (recent.get(action + resource) || 0) < 1500) return;
    recent.set(action + resource, now);
    event(action, { resource_id: resource, resource_category: link.dataset.resourceCategory, transport_type: "beacon" });
  }, true);
  if (!enabled) return;
  if (savedChoice === "yes") { start(); return; }
  if (savedChoice === "no") { state.consent = "no"; return; }
  const notice = document.createElement("aside");
  notice.className = "analytics-consent";
  notice.setAttribute("aria-label", "Optional analytics choice");
  notice.innerHTML = '<p>Cookieless Cloudflare analytics counts aggregate visits unless you decline. Allow optional Google Analytics to count resource button clicks too. <a href="/privacy/">Privacy details</a>.</p><div><button type="button" data-choice="yes">Allow Google Analytics</button><button type="button" data-choice="no">Decline analytics</button></div>';
  const showNotice = () => document.body.append(notice);
  if (document.body) showNotice();
  else document.addEventListener("DOMContentLoaded", showNotice, { once: true });
  notice.addEventListener("click", e => {
    const choice = e.target.closest("[data-choice]")?.dataset.choice;
    if (!choice) return;
    setChoice(choice);
    notice.remove();
  });
})();
