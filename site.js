(function(){
  // Every new page opens at the top (no carried-over scroll position).
  // Links to a section (#contact) still jump there, and the Back button still returns to where you were.
  (function(){
    var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    if (nav.type === 'back_forward') return;
    try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch(e){}
    if (location.hash) return;
    var top = function(){ if (!location.hash) window.scrollTo(0, 0); };
    top(); window.addEventListener('load', top); window.addEventListener('pageshow', function(e){ if (!e.persisted) top(); });
  })();
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer: fine)').matches;

  // ===== Tracking =====
  // Sends events to Google Analytics only after the visitor accepts cookies (gtag exists only then).
  // Events: form_submit, phone_click, booking_click, free_score_complete (plus generate_lead on thank-you.html).
  function track(name, params){ try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch(e){} }
  window.FOUND_TRACK = track;
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href') || '';
    if (h.indexOf('tel:') === 0) track('phone_click', { page: location.pathname.split('/').pop() || 'index.html' });
    else if (h.indexOf('calendly.com') > -1) track('booking_click', { where: 'link' });
  });

  // ===== Form service =====
  // The ONE place the form endpoint lives. Every form on the site posts here.
  var FORM_ENDPOINT = 'https://formspree.io/f/mljjovbo';
  var live = !!FORM_ENDPOINT && FORM_ENDPOINT.charAt(0) !== '[';

  // Which button or section sent the visitor to the form (hero, offer, final ask, score...).
  function srcOf(el){
    if (el.closest('[data-src]')) return el.closest('[data-src]').getAttribute('data-src');
    if (el.closest('.hero')) return 'hero';
    if (el.closest('.offer')) return 'offer';
    if (el.closest('.strip')) return 'top strip';
    if (el.closest('.sticky')) return 'sticky bar';
    if (el.closest('header')) return 'header';
    var sec = el.closest('section[id]');
    return sec ? sec.id : 'page';
  }
  function remember(v){ try { sessionStorage.setItem('found_src', v); } catch(e){} }
  function recalled(){ try { return sessionStorage.getItem('found_src'); } catch(e){ return null; } }
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href*="#contact"], a[href="contact.html"]');
    if (!a) return;
    var v = srcOf(a); remember(v);
    [].forEach.call(document.querySelectorAll('form.lead-form input[name=source]'), function(i){ i.value = v; });
  });
  var stored = recalled();
  [].forEach.call(document.querySelectorAll('form.lead-form input[name=source]'), function(i){ if (stored) i.value = stored; });

  window.FOUND = {
    endpoint: FORM_ENDPOINT,
    live: live,
    // Resolves only when the form service says the submission succeeded.
    send: function(data){
      if (!live) return Promise.reject(new Error('Form endpoint not set'));
      if (data.get && data.get('_gotcha')) return Promise.reject(new Error('spam'));
      return fetch(FORM_ENDPOINT, { method: 'POST', body: data, headers: { 'Accept': 'application/json' } })
        .then(function(r){ if (!r.ok) throw new Error('send failed'); return r; });
    }
  };
  [].forEach.call(document.querySelectorAll('form[data-form]'), function(f){ f.action = FORM_ENDPOINT; });

  [].forEach.call(document.querySelectorAll('form.lead-form'), function(form){
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var btn = form.querySelector('button[type=submit]'), err = form.querySelector('.form-err');
      var trap = form.querySelector('input[name=_gotcha]');
      if (trap && trap.value) return; // honeypot filled in: a bot, so nothing is sent
      if (err) err.hidden = true;
      if (btn) btn.disabled = true;
      var d = new FormData(form);
      if (!d.get('sms_consent')) d.append('sms_consent', 'no');
      if (!d.get('source')) d.set('source', 'final ask');
      d.append('page', location.pathname.split('/').pop() || 'index.html');
      try { sessionStorage.setItem('found_form', form.getAttribute('data-form') || ''); } catch(e){}
      try { sessionStorage.setItem('found_lead', JSON.stringify({ name: d.get('name') || '', email: d.get('email') || '' })); } catch(e){}
      window.FOUND.send(d).then(function(){ track('form_submit', { form_name: form.getAttribute('data-form') || 'form', source: d.get('source') || '' }); setTimeout(function(){ location.href = 'thank-you.html'; }, 150); })
        .catch(function(){ if (btn) btn.disabled = false; if (err) { err.hidden = false; err.focus && err.focus(); } });
    });
  });
  // Book a call: the booking calendar opens next to the form (Calendly loads only when asked for).
  [].forEach.call(document.querySelectorAll('[data-book]'), function(b){
    b.addEventListener('click', function(){
      var box = document.getElementById(b.getAttribute('aria-controls')); if (!box) return;
      var open = box.hidden; box.hidden = !open; b.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        track('booking_click', { where: 'calendar_open' });
        if (!window.__foundCal) {
          window.__foundCal = true;
          var sc = document.createElement('script'); sc.src = 'https://assets.calendly.com/assets/external/widget.js'; sc.async = true; document.body.appendChild(sc);
        }
      }
    });
  });

  // Consultation buttons preset "What do you need?"
  [].forEach.call(document.querySelectorAll('[data-need]'), function(b){
    b.addEventListener('click', function(){ var s = document.getElementById('need'); if (s) s.value = b.getAttribute('data-need'); });
  });

  // Cookie consent. Choice is stored in the necessary cookie "found_consent".
  // To turn on analytics, put your Google Analytics 4 ID below (e.g. 'G-XXXXXXX').
  // Nothing loads unless the visitor accepts.
  var GA_ID = 'G-Z8W4JLD2CG';
  var bar = document.getElementById('cookie');
  function getC(){ var m = document.cookie.match(/(?:^|; )found_consent=([^;]+)/); return m ? m[1] : null; }
  function setC(v){ document.cookie = 'found_consent=' + v + '; Max-Age=' + (60*60*24*182) + '; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); }
  function clearAnalytics(){
    document.cookie.split('; ').forEach(function(c){
      var n = c.split('=')[0];
      if (/^_ga|^_gid|^_gat/.test(n)) {
        var host = location.hostname, parts = host.split('.');
        ['', host, '.' + host, '.' + parts.slice(-2).join('.')].forEach(function(dm){
          document.cookie = n + '=; Max-Age=0; Path=/' + (dm ? '; Domain=' + dm : '');
        });
      }
    });
  }
  function loadAnalytics(){
    if (!GA_ID || window.__foundGA) return;
    window.__foundGA = true;
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID; document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ dataLayer.push(arguments); };
    gtag('js', new Date()); gtag('config', GA_ID, { anonymize_ip: true });
    // Count each lead once: the conversion fires on the thank-you page only.
    if (document.body.classList.contains('is-thanks')) gtag('event', 'generate_lead');
  }
  function apply(v){ if (v === 'accepted') loadAnalytics(); else clearAnalytics(); }
  if (bar) {
    var choice = getC();
    if (choice) apply(choice); else bar.hidden = false;
    bar.addEventListener('click', function(e){
      var b = e.target.closest('[data-cookie]'); if (!b) return;
      var v = b.getAttribute('data-cookie'); setC(v); apply(v); bar.hidden = true;
      if (v === 'rejected' && window.__foundGA) location.reload();
    });
    document.addEventListener('click', function(e){
      if (!e.target.closest('[data-cookie-open]')) return;
      bar.hidden = false; var fb = bar.querySelector('[data-cookie="accepted"]'); if (fb) fb.focus();
    });
  }


  // Sticky call / audit bar: shows after the hero, hides near the contact form.
  var sticky = document.getElementById('sticky');
  if (sticky && !document.body.classList.contains('is-thanks')) {
    document.body.classList.add('has-sticky');
    var contactSec = document.getElementById('contact');
    var onScroll = function(){
      var past = window.scrollY > innerHeight * 0.7;
      var atForm = contactSec && contactSec.getBoundingClientRect().top < innerHeight * 0.8 && contactSec.getBoundingClientRect().bottom > 0;
      sticky.classList.toggle('show', past && !atForm && !(bar && !bar.hidden));
    };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if (bar) bar.addEventListener('click', function(){ setTimeout(onScroll, 50); });
  }

  // Close the phone menu after choosing a link.
  var menu = document.querySelector('.menu');
  if (menu) menu.addEventListener('click', function(e){ if (e.target.closest('a')) menu.open = false; });
})();
