// Site-wide conversion tracking: Meta Pixel ("metouilli" dataset) + GA4 events.
// GA4 itself (gtag.js, G-XFFQS30FX5) is installed inline in each page's <head>.
(function () {
  'use strict';

  var pixelId = '728752433893635';

  // Meta Pixel base code, split in two for cookie consent (js/consent.js):
  // the fbq stub is created now so events queue up, but fbevents.js is only loaded
  // once the visitor allows marketing cookies. Without consent nothing is sent to Meta.
  !function(f,n){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
  n.queue=[]}(window);

  var pixelLoaded = false;
  function loadPixel() {
    if (pixelLoaded) { fbq('consent', 'grant'); return; }
    pixelLoaded = true;
    var t = document.createElement('script');
    t.async = true;
    t.src = 'https://connect.facebook.net/en_US/fbevents.js';
    var s = document.getElementsByTagName('script')[0];
    s.parentNode.insertBefore(t, s);
  }

  // Keep PageView so Events Manager can verify the install.
  fbq('init', pixelId);
  fbq('track', 'PageView');

  var consent = window.algConsent;
  // Fail closed: if js/consent.js is missing on a page, the Pixel never loads.
  if (consent && consent.has('marketing')) loadPixel();
  if (consent) {
    consent.onChange(function (choice) {
      if (choice.marketing) loadPixel();
      else if (pixelLoaded) fbq('consent', 'revoke');
    });
  }

  function ga(eventName, params) {
    if (typeof window.gtag === 'function') window.gtag('event', eventName, params);
  }

  function eventId(prefix) {
    return prefix + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  }

  // Primary conversion: a completed booking request (WhatsApp or email form).
  // GA4: generate_lead (mark it as a key event and import it into Google Ads).
  // Meta: standard Lead event.
  function lead(method, details) {
    details = details || {};
    var tourName = details.tourName || document.body.dataset.tourName || '';
    var value = Number(details.value) || 0;
    var gaParams = { method: method, tour_name: tourName, currency: 'EUR' };
    var metaParams = { content_name: tourName, content_category: method, currency: 'EUR' };
    if (value > 0) {
      gaParams.value = value;
      metaParams.value = value;
    }
    if (details.guests) gaParams.guests = details.guests;
    ga('generate_lead', gaParams);
    fbq('track', 'Lead', metaParams, { eventID: eventId('lead') });
  }

  // Secondary signal: someone opened a plain WhatsApp chat link (footer, "Chat with a local", ...).
  // Booking-form submissions open WhatsApp with window.open, not a link, so they are not counted twice.
  function whatsappClick(link) {
    var location = link.closest('header') ? 'header'
      : link.closest('footer') ? 'footer'
      : link.closest('.mobile-booking-bar') ? 'mobile_bar'
      : 'content';
    ga('whatsapp_click', { link_location: location, tour_name: document.body.dataset.tourName || '' });
    fbq('track', 'Contact', { content_category: 'whatsapp_link' });
    // Kept so existing custom conversions built on it keep working.
    fbq('trackCustom', 'WhatsAppClick');
  }

  window.algTrack = { lead: lead, whatsappClick: whatsappClick };

  // Delegation also covers buttons and booking links added by page scripts.
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href]');
    if (!link) return;

    var url;
    try { url = new URL(link.href, window.location.href); }
    catch (error) { return; }

    var isWhatsAppContact =
      (url.hostname === 'wa.me' && /^\/\d+\/?$/.test(url.pathname)) ||
      ((url.hostname === 'api.whatsapp.com' || url.hostname === 'web.whatsapp.com') &&
        url.pathname === '/send' && /^\d+$/.test(url.searchParams.get('phone') || ''));

    if (isWhatsAppContact) whatsappClick(link);
  });
}());
