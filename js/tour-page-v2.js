(() => {
  const menuButton = document.querySelector('.menu-toggle');
  const mobileNav = document.querySelector('.mobile-nav');
  menuButton?.addEventListener('click', () => {
    const opened = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(opened));
    menuButton.setAttribute('aria-label', opened ? 'Close menu' : 'Open menu');
    mobileNav.hidden = !opened;
  });

  const dateInput = document.querySelector('#tour-date');
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  dateInput.min = localDate;

  const bookingForm = document.querySelector('#booking-form');
  const optionSelect = document.querySelector('#tour-option');
  const updateOptionPrice = () => {
    const price = optionSelect?.selectedOptions[0]?.dataset.price;
    if (!price) return;
    document.querySelector('.price-amount').textContent = price;
    document.querySelector('.mobile-booking-bar strong').textContent = price;
    renderPriceBreakdown();
  };
  optionSelect?.addEventListener('change', updateOptionPrice);
  setupGuestPricing();
  document.querySelectorAll('[data-select-option]').forEach((button) => {
    button.addEventListener('click', () => {
      if (optionSelect) {
        optionSelect.value = button.dataset.selectOption;
        updateOptionPrice();
      }
      document.querySelector('#booking')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  bookingForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!bookingForm.reportValidity()) return;
    const date = new Date(`${dateInput.value}T12:00:00`);
    const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(date);
    const tour = document.body.dataset.tourName;
    const phone = document.body.dataset.whatsapp;
    const pageUrl = document.querySelector('link[rel="canonical"]')?.href || window.location.href;
    const option = optionSelect ? ` (${optionSelect.selectedOptions[0].textContent.trim()})` : '';
    const message = `Hi! I would like to check availability for the ${tour}${option} on ${dateLabel} for ${guestsLabel()}, estimated total ${formatEuro(estimatedTotal())}. Please confirm the pickup details and total price. ${pageUrl}`;
    trackLead('whatsapp');
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  });

  setupEmailRequest();

  // Adult / child pricing. Children under 12 pay half the adult price, rounded to the nearest euro,
  // unless the page sets data-child-price on <body> or on a #tour-option <option>.
  function adultPrice() {
    return Number((document.querySelector('.price-amount')?.textContent || '').replace(/[^0-9.]/g, '')) || 0;
  }
  function childPrice() {
    // A set child price wins: on the selected option, then on <body>; otherwise half the adult price.
    const set = optionSelect?.selectedOptions[0]?.dataset.childPrice || document.body.dataset.childPrice;
    if (set) return Number(set.replace(/[^0-9.]/g, ''));
    return Math.round(adultPrice() / 2);
  }
  function formatEuro(value) {
    return `€${value}`;
  }
  function adultCount() {
    return Number(document.querySelector('#tour-guests')?.value || 1);
  }
  function childCount() {
    return Number(document.querySelector('#tour-children')?.value || 0);
  }
  function estimatedTotal() {
    return adultCount() * adultPrice() + childCount() * childPrice();
  }
  function guestsLabel() {
    const adults = adultCount();
    const children = childCount();
    const parts = [`${adults} ${adults === 1 ? 'adult' : 'adults'}`];
    if (children) parts.push(`${children} ${children === 1 ? 'child' : 'children'} (under 12)`);
    return parts.join(' and ');
  }
  function renderPriceBreakdown() {
    const adultCell = document.querySelector('[data-price-adult]');
    const childCell = document.querySelector('[data-price-child]');
    if (adultCell) adultCell.textContent = formatEuro(adultPrice());
    if (childCell) childCell.textContent = formatEuro(childPrice());
  }
  function setupGuestPricing() {
    // Pages with data-no-children on <body> (adults-only tours) keep the plain "Guests" selector.
    if ("noChildren" in document.body.dataset) return;
    const priceUnit = document.querySelector('.booking-price span');
    if (priceUnit) priceUnit.textContent = 'per adult';

    const priceLine = document.querySelector('.booking-price');
    if (priceLine) {
      const breakdown = document.createElement('dl');
      breakdown.className = 'price-breakdown';
      breakdown.innerHTML = `
        <div><dt>Adult</dt><dd data-price-adult></dd></div>
        <div><dt>Child, under 12</dt><dd data-price-child></dd></div>`;
      priceLine.after(breakdown);
      renderPriceBreakdown();
    }

    const adultsSelect = document.querySelector('#tour-guests');
    const adultsLabel = document.querySelector('label[for="tour-guests"]');
    const adultsWrap = adultsSelect?.closest('.field-wrap');
    if (!adultsSelect || !adultsLabel || !adultsWrap) return;
    adultsLabel.textContent = 'Adults';
    adultsSelect.setAttribute('aria-label', 'Number of adults');

    const row = document.createElement('div');
    row.className = 'guest-row';
    adultsLabel.before(row);
    const adultsCol = document.createElement('div');
    adultsCol.append(adultsLabel, adultsWrap);
    const childOptions = Array.from({ length: 9 }, (_, n) =>
      `<option value="${n}">${n} ${n === 1 ? 'child' : 'children'}</option>`).join('');
    const childCol = document.createElement('div');
    childCol.innerHTML = `
      <label class="field-label" for="tour-children">Children</label>
      <div class="field-wrap">
        <i class="bi bi-person-arms-up" aria-hidden="true"></i><select id="tour-children" name="children" aria-label="Number of children under 12">${childOptions}</select>
      </div>`;
    row.append(adultsCol, childCol);
  }

  // Booking request sent (method: 'whatsapp' or 'email'). Sends GA4 generate_lead + Meta Lead
  // through the site-wide tracker in js/meta-pixel.js, with the estimated booking value in EUR.
  function trackLead(method) {
    const details = {
      tourName: document.body.dataset.tourName,
      value: estimatedTotal(),
      guests: adultCount() + childCount(),
    };
    if (window.algTrack) {
      window.algTrack.lead(method, details);
    } else if (typeof window.gtag === 'function') {
      window.gtag('event', 'generate_lead', { method, tour_name: details.tourName, value: details.value, currency: 'EUR' });
    }
  }

  // Booking request by email, for guests who don't use WhatsApp.
  // Paste the Web3Forms access key here (free at https://web3forms.com).
  // Until it is set, the form opens the guest's email app with the request pre-filled.
  function setupEmailRequest() {
    const WEB3FORMS_KEY = '3cfd6b8f-c94c-4481-9122-766c8e5a22d2';
    const FALLBACK_EMAIL = 'agadirlocalguide@gmail.com';
    if (!bookingForm) return;

    const wrap = document.createElement('div');
    wrap.className = 'email-request';
    wrap.innerHTML = `
      <div class="booking-or"><span>or</span></div>
      <button class="email-request-toggle" type="button" aria-expanded="false" aria-controls="email-request-form">
        <i class="bi bi-envelope" aria-hidden="true"></i> Request by email instead
      </button>
      <form id="email-request-form" class="email-request-form" hidden novalidate>
        <p class="email-request-intro">No WhatsApp? Send us your details and we'll reply by email to confirm availability, pickup time and total price.</p>
        <input type="checkbox" name="botcheck" class="email-request-trap" tabindex="-1" autocomplete="off" aria-hidden="true">
        <label class="field-label" for="req-name">Full name</label>
        <input class="request-input" id="req-name" name="name" type="text" autocomplete="name" required>
        <label class="field-label" for="req-email">Email</label>
        <input class="request-input" id="req-email" name="email" type="email" autocomplete="email" required>
        <label class="field-label" for="req-phone">Phone <span>(optional)</span></label>
        <input class="request-input" id="req-phone" name="phone" type="tel" autocomplete="tel">
        <label class="field-label" for="req-hotel">Hotel or pickup address <span>(optional)</span></label>
        <input class="request-input" id="req-hotel" name="hotel" type="text">
        <label class="field-label" for="req-notes">Questions or requests <span>(optional)</span></label>
        <textarea class="request-input" id="req-notes" name="notes" rows="3"></textarea>
        <button class="booking-button email-request-submit" type="submit">
          Send booking request <i class="bi bi-arrow-right" aria-hidden="true"></i>
        </button>
        <p class="email-request-status" role="status" aria-live="polite"></p>
      </form>`;
    bookingForm.after(wrap);

    const toggle = wrap.querySelector('.email-request-toggle');
    const form = wrap.querySelector('#email-request-form');
    const status = wrap.querySelector('.email-request-status');
    const submit = wrap.querySelector('.email-request-submit');

    toggle.addEventListener('click', () => {
      const opened = form.hidden;
      form.hidden = !opened;
      toggle.setAttribute('aria-expanded', String(opened));
      if (opened) wrap.querySelector('#req-name').focus();
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      // The date and guests come from the main booking fields above.
      if (!dateInput.value) {
        dateInput.reportValidity();
        dateInput.focus();
        return;
      }
      if (!form.reportValidity()) return;

      const fields = new FormData(form);
      if (fields.get('botcheck')) return;
      const get = (key) => String(fields.get(key) || '').trim();
      const tour = document.body.dataset.tourName;
      const option = optionSelect ? optionSelect.selectedOptions[0].textContent.trim() : '';
      const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(new Date(`${dateInput.value}T12:00:00`));
      const pageUrl = document.querySelector('link[rel="canonical"]')?.href || window.location.href;
      const details = {
        Tour: tour,
        ...(option && { Option: option }),
        Date: dateLabel,
        Guests: guestsLabel(),
        'Estimated total': formatEuro(estimatedTotal()),
        Name: get('name'),
        Email: get('email'),
        Phone: get('phone') || 'Not provided',
        'Hotel / pickup': get('hotel') || 'Not provided',
        Notes: get('notes') || 'None',
        Page: pageUrl,
      };
      const subject = `Booking request: ${tour} on ${dateLabel} (${guestsLabel()})`;

      if (!WEB3FORMS_KEY) {
        const body = Object.entries(details).map(([k, v]) => `${k}: ${v}`).join('\n');
        trackLead('email');
        window.location.href = `mailto:${FALLBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        return;
      }

      submit.disabled = true;
      status.className = 'email-request-status';
      status.textContent = 'Sending your request…';
      try {
        const response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            access_key: WEB3FORMS_KEY,
            subject,
            from_name: 'Agadir Local Guide booking form',
            replyto: get('email'),
            ...details,
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.success === false) throw new Error(result.message || 'Request failed');
        trackLead('email');
        form.innerHTML = `
          <div class="email-request-done">
            <i class="bi bi-check-circle" aria-hidden="true"></i>
            <p><strong>Request sent!</strong> We'll email you at ${escapeHtml(get('email'))} within a few hours to confirm availability. Nothing to pay yet.</p>
          </div>`;
        toggle.hidden = true;
      } catch (error) {
        submit.disabled = false;
        status.className = 'email-request-status is-error';
        status.innerHTML = `Sorry, that didn't go through. Please try again or email us at <a href="mailto:${FALLBACK_EMAIL}">${FALLBACK_EMAIL}</a>.`;
      }
    });
  }

  function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  const photos = Array.from(document.querySelectorAll('.gallery-photo img'));
  const dialog = document.querySelector('#photo-dialog');
  const dialogImage = document.querySelector('#dialog-image');
  const photoCount = document.querySelector('#photo-count');
  let currentPhoto = 0;
  const showPhoto = (index) => {
    currentPhoto = (index + photos.length) % photos.length;
    dialogImage.src = photos[currentPhoto].src;
    dialogImage.alt = photos[currentPhoto].alt;
    photoCount.textContent = `${currentPhoto + 1} / ${photos.length}`;
  };
  document.querySelectorAll('.gallery-photo').forEach((button, index) => {
    button.addEventListener('click', () => {
      showPhoto(index);
      dialog.showModal();
    });
  });
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.querySelectorAll('[data-direction]').forEach((button) => {
    button.addEventListener('click', () => showPhoto(currentPhoto + Number(button.dataset.direction)));
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') showPhoto(currentPhoto - 1);
    if (event.key === 'ArrowRight') showPhoto(currentPhoto + 1);
  });
})();
