/* Amayesing Floors — estimate form
   Single submit, no automatic retries. Success only on server confirmation.
   Falls back to a plain HTML POST when JavaScript is unavailable. */
(function () {
  'use strict';

  var SUCCESS_TEXT = 'Thanks, your message was sent. Your project details are with Amayesing Floors.';
  var ERROR_TEXT   = 'Sorry — your message could not be sent. Your details are still here, so you can send it again.';

  var form     = document.getElementById('estimate-form');
  var statusEl = document.getElementById('form-status');
  var pageEl   = document.getElementById('page-field');
  var button   = document.getElementById('form-submit');
  var errorEl  = document.getElementById('contact-error');

  /* Return visitors to the right page after a plain (no-JS) submission. */
  if (pageEl) pageEl.value = window.location.href;

  function showStatus(message, isError) {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.classList.add('is-visible');
    statusEl.classList.toggle('is-error', !!isError);
  }

  /* Confirmation after a plain HTML form submission. */
  try {
    if (new URLSearchParams(window.location.search).get('submitted') === '1') {
      showStatus(SUCCESS_TEXT, false);
      if (form) form.classList.add('is-hidden');
      if (statusEl) statusEl.scrollIntoView({ block: 'center' });
    }
  } catch (e) { /* URLSearchParams unsupported — plain form flow still works */ }

  if (!form || !window.fetch || !window.FormData) return;

  var phoneEl = form.querySelector('#f-phone');
  var emailEl = form.querySelector('#f-email');
  var submitting = false;

  function hasContactMethod() {
    var phone = phoneEl ? phoneEl.value.trim() : '';
    var email = emailEl ? emailEl.value.trim() : '';
    return phone.length > 0 || email.length > 0;
  }

  function clearContactError() {
    if (!errorEl || errorEl.hidden) return;
    errorEl.hidden = true;
    if (phoneEl) phoneEl.removeAttribute('aria-invalid');
    if (emailEl) emailEl.removeAttribute('aria-invalid');
  }

  if (phoneEl) phoneEl.addEventListener('input', clearContactError);
  if (emailEl) emailEl.addEventListener('input', clearContactError);

  form.addEventListener('submit', function (event) {
    // One in-flight submission at a time; never retried automatically.
    if (submitting) { event.preventDefault(); return; }

    if (!hasContactMethod()) {
      event.preventDefault();
      if (errorEl) errorEl.hidden = false;
      if (phoneEl) phoneEl.setAttribute('aria-invalid', 'true');
      if (emailEl) emailEl.setAttribute('aria-invalid', 'true');
      (phoneEl || emailEl).focus();
      return;
    }

    if (!form.checkValidity()) return; // let the browser report it

    event.preventDefault();
    clearContactError();

    submitting = true;
    if (pageEl) pageEl.value = window.location.href;
    if (button) {
      button.disabled = true;
      button.textContent = 'Sending…';
    }

    var data = new FormData(form);

    fetch(form.action, {
      method: 'POST',
      body: data,
      headers: { 'Accept': 'application/json' }
    })
      .then(function (response) {
        return response.json()
          .catch(function () { return null; })
          .then(function (json) { return { ok: response.ok, json: json }; });
      })
      .then(function (result) {
        // Success only when the server actually confirms receipt.
        if (result.ok && result.json && result.json.ok === true) {
          form.classList.add('is-hidden');
          showStatus(SUCCESS_TEXT, false);
          statusEl.scrollIntoView({ block: 'center' });
          return;
        }
        throw new Error('Not confirmed by server');
      })
      .catch(function () {
        // Entries are left exactly as typed; the visitor chooses to send again.
        showStatus(ERROR_TEXT, true);
        submitting = false;
        if (button) {
          button.disabled = false;
          button.textContent = 'Get a free estimate';
        }
      });
  });
})();
