// Cookie consent + Google Consent Mode v2.
// Load this synchronously in <head> BEFORE the gtag.js snippet, so the consent defaults
// are queued before GA4 configures. js/meta-pixel.js waits on window.algConsent before
// loading the Meta Pixel.
//
// Categories (match cookie-policy.html):
//   analytics -> analytics_storage
//   marketing -> ad_storage, ad_user_data, ad_personalization, Meta Pixel
(function () {
  'use strict';

  var STORAGE_KEY = 'alg_consent_v1';
  var MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000; // ask again after 12 months
  var scriptSrc = (document.currentScript && document.currentScript.src) || window.location.href;
  var policyUrl = new URL('../cookie-policy.html', scriptSrc).href;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  if (typeof window.gtag !== 'function') window.gtag = gtag;

  // Consent Mode v2 defaults: everything optional denied until the visitor chooses.
  // GA4 still loads and sends cookieless pings, so Google can model conversions.
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    functionality_storage: 'granted',
    security_storage: 'granted',
    wait_for_update: 500
  });
  gtag('set', 'ads_data_redaction', true);
  gtag('set', 'url_passthrough', true);

  function readChoice() {
    try {
      var saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || typeof saved.ts !== 'number' || Date.now() - saved.ts > MAX_AGE_MS) return null;
      return { analytics: !!saved.analytics, marketing: !!saved.marketing, ts: saved.ts };
    } catch (error) {
      return null;
    }
  }

  function toConsentMode(choice) {
    var ads = choice.marketing ? 'granted' : 'denied';
    return {
      ad_storage: ads,
      ad_user_data: ads,
      ad_personalization: ads,
      analytics_storage: choice.analytics ? 'granted' : 'denied'
    };
  }

  // Remove cookies already set by a category the visitor has now turned off.
  function clearCookies(prefixes) {
    var host = window.location.hostname;
    var domains = ['', host, '.' + host, '.' + host.split('.').slice(-2).join('.')];
    document.cookie.split(';').forEach(function (part) {
      var name = part.split('=')[0].trim();
      if (!prefixes.some(function (p) { return name.indexOf(p) === 0; })) return;
      domains.forEach(function (domain) {
        document.cookie = name + '=; Max-Age=0; path=/' + (domain ? '; domain=' + domain : '');
      });
    });
  }

  var listeners = [];
  var current = readChoice();
  if (current) gtag('consent', 'update', toConsentMode(current));

  function save(analytics, marketing) {
    var previous = current;
    current = { analytics: !!analytics, marketing: !!marketing, ts: Date.now() };
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current)); } catch (error) { /* private mode */ }
    gtag('consent', 'update', toConsentMode(current));
    if (previous && previous.analytics && !current.analytics) clearCookies(['_ga', '_gid']);
    if (previous && previous.marketing && !current.marketing) clearCookies(['_fbp', '_fbc', '_gcl']);
    listeners.forEach(function (fn) { try { fn(current); } catch (error) { /* keep going */ } });
    hideBanner();
  }

  window.algConsent = {
    get: function () { return current; },
    has: function (category) { return !!(current && current[category]); },
    onChange: function (fn) { listeners.push(fn); },
    open: function () { showBanner(true); }
  };

  // ---------- Banner UI ----------
  var banner;

  var CSS = '' +
    '.alg-consent{position:fixed;left:24px;bottom:24px;z-index:2147483000;width:min(440px,calc(100% - 32px));' +
    'background:#fff;color:#172438;border:1px solid #E9E5DD;border-radius:12px;box-shadow:0 18px 48px rgba(13,25,40,.18);' +
    'padding:22px 22px 20px;font:400 15px/1.5 "DM Sans",Arial,sans-serif}' +
    '.alg-consent[hidden]{display:none}' +
    '.alg-consent h2{margin:0 0 6px;font:800 18px/1.25 "Plus Jakarta Sans","DM Sans",sans-serif;color:#172438;letter-spacing:-.01em}' +
    '.alg-consent p{margin:0 0 16px;color:#475467}' +
    '.alg-consent a{color:#172438;text-decoration:underline;text-underline-offset:2px}' +
    '.alg-consent-actions{display:flex;flex-wrap:wrap;gap:8px}' +
    '.alg-consent button{font:800 14px/1 "DM Sans",Arial,sans-serif;border-radius:8px;min-height:44px;padding:0 16px;cursor:pointer;' +
    'border:1px solid #172438;background:#fff;color:#172438;flex:1 1 auto}' +
    '.alg-consent button.alg-primary{background:#172438;color:#fff}' +
    '.alg-consent button.alg-link{flex:0 0 auto;border-color:transparent;background:none;text-decoration:underline;text-underline-offset:2px;padding:0 4px}' +
    '.alg-consent button:focus-visible,.alg-consent input:focus-visible{outline:3px solid #FFC900;outline-offset:2px}' +
    '.alg-consent-options{margin:0 0 16px;padding:0;border:0;display:grid;gap:10px}' +
    '.alg-consent-options[hidden]{display:none}' +
    '.alg-consent-option{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;align-items:start;padding:12px;border:1px solid #E9E5DD;border-radius:8px;background:#F9F7F2}' +
    '.alg-consent-option input{width:18px;height:18px;margin:2px 0 0;accent-color:#172438}' +
    '.alg-consent-option strong{font-weight:800}' +
    '.alg-consent-option span{grid-column:2;color:#667085;font-size:13px;line-height:1.45}' +
    '.alg-cookie-settings{background:none;border:0;padding:0;font:inherit;color:inherit;text-decoration:underline;cursor:pointer}' +
    '@media (max-width:600px){.alg-consent{left:16px;right:16px;bottom:16px;width:auto;padding:18px}}';

  function buildBanner() {
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    banner = document.createElement('section');
    banner.className = 'alg-consent';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-modal', 'false');
    banner.setAttribute('aria-labelledby', 'alg-consent-title');
    banner.hidden = true;
    banner.innerHTML =
      '<h2 id="alg-consent-title">Cookies on Agadir Local Guide</h2>' +
      '<p>We use essential cookies to run the site. With your OK we also use analytics cookies to see which pages help ' +
      'travellers, and marketing cookies (Google, Meta) to measure our ads. <a href="' + policyUrl + '">Cookie Policy</a></p>' +
      '<fieldset class="alg-consent-options" hidden>' +
      '<legend class="alg-sr" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Cookie categories</legend>' +
      '<label class="alg-consent-option"><input type="checkbox" checked disabled><strong>Essential</strong><span>Needed for the site and booking forms to work. Always on.</span></label>' +
      '<label class="alg-consent-option"><input type="checkbox" name="analytics"><strong>Analytics</strong><span>Google Analytics: anonymous visit and page statistics.</span></label>' +
      '<label class="alg-consent-option"><input type="checkbox" name="marketing"><strong>Marketing</strong><span>Google Ads and Meta Pixel: measure and improve our ads.</span></label>' +
      '</fieldset>' +
      '<div class="alg-consent-actions">' +
      '<button type="button" class="alg-primary" data-consent="accept">Accept all</button>' +
      '<button type="button" data-consent="reject">Reject all</button>' +
      '<button type="button" class="alg-link" data-consent="customize" aria-expanded="false">Customize</button>' +
      '<button type="button" class="alg-primary" data-consent="save" hidden>Save choices</button>' +
      '</div>';
    document.body.appendChild(banner);

    var options = banner.querySelector('.alg-consent-options');
    var analyticsBox = banner.querySelector('input[name="analytics"]');
    var marketingBox = banner.querySelector('input[name="marketing"]');
    var customize = banner.querySelector('[data-consent="customize"]');
    var saveButton = banner.querySelector('[data-consent="save"]');

    banner.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-consent]');
      if (!button) return;
      var action = button.dataset.consent;
      if (action === 'accept') save(true, true);
      else if (action === 'reject') save(false, false);
      else if (action === 'save') save(analyticsBox.checked, marketingBox.checked);
      else if (action === 'customize') {
        options.hidden = false;
        saveButton.hidden = false;
        customize.hidden = true;
        customize.setAttribute('aria-expanded', 'true');
        analyticsBox.focus();
      }
    });

    banner.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && current) hideBanner();
    });

    banner._reset = function (expand) {
      analyticsBox.checked = !!(current && current.analytics);
      marketingBox.checked = !!(current && current.marketing);
      options.hidden = !expand;
      saveButton.hidden = !expand;
      customize.hidden = !!expand;
      customize.setAttribute('aria-expanded', String(!!expand));
    };
  }

  function showBanner(expand) {
    if (!banner) buildBanner();
    banner._reset(expand);
    banner.hidden = false;
    if (expand) banner.querySelector('input[name="analytics"]').focus();
  }

  function hideBanner() {
    if (banner) banner.hidden = true;
  }

  // "Cookie settings" entry point next to each footer Cookie Policy link,
  // plus any element marked data-cookie-settings.
  function addSettingsLinks() {
    document.querySelectorAll('footer a[href*="cookie-policy"]').forEach(function (link) {
      if (link.nextElementSibling && link.nextElementSibling.classList.contains('alg-cookie-settings')) return;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'alg-cookie-settings';
      button.textContent = 'Cookie settings';
      button.style.cssText = 'display:block;margin-top:inherit;font-size:inherit;opacity:inherit';
      var item = link.closest('li');
      if (item) {
        var li = document.createElement('li');
        li.appendChild(button);
        item.after(li);
      } else {
        link.after(button);
      }
    });
    document.addEventListener('click', function (event) {
      if (event.target.closest('.alg-cookie-settings, [data-cookie-settings]')) {
        event.preventDefault();
        showBanner(true);
      }
    });
  }

  function init() {
    addSettingsLinks();
    if (!current) showBanner(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
