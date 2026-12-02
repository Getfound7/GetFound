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

  // Manifesto: split into words that light up as you scroll (works without JS as plain text).
  var say = document.getElementById('say');
  var words = [];
  if (say) {
    var hl = { 'website,':1, 'Google':1, 'Maps,':1, 'reviews':1, 'phone':1, 'rings':1 };
    say.innerHTML = say.textContent.split(' ').map(function(w){ return '<span class="w' + (hl[w] ? ' hl' : '') + '">' + w + '</span>'; }).join(' ');
    words = [].slice.call(say.querySelectorAll('.w'));
    if (reduce) words.forEach(function(w){ w.classList.add('on'); });
  }

  // Ticker that speeds up with scroll velocity.
  var tk = document.querySelector('.tk-track'), tkX = 0, lastY = window.scrollY, vel = 0;

  // 3D hero deck.
  var stage = document.getElementById('stage'), deck = document.getElementById('deck');
  var rx = 8, ry = -6, trx = 8, try_ = -6;
  if (stage && deck && fine && !reduce) {
    stage.addEventListener('pointermove', function(e){
      var r = stage.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      try_ = px * 18; trx = 8 - py * 14;
    });
    stage.addEventListener('pointerleave', function(){ trx = 8; try_ = -6; });
  }

  // Tilt on cards.
  if (fine && !reduce) [].forEach.call(document.querySelectorAll('.tilt, .plan, .sign, .g, .svc-media > *'), function(el){
    el.addEventListener('pointermove', function(e){
      var r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      el.style.transform = 'perspective(1000px) rotateX(' + (-py * 8).toFixed(2) + 'deg) rotateY(' + (px * 10).toFixed(2) + 'deg) translateZ(10px)';
    });
    el.addEventListener('pointerleave', function(){ el.style.transform = ''; });
  });

  // Magnetic buttons.
  if (fine && !reduce) [].forEach.call(document.querySelectorAll('.btn'), function(el){
    el.addEventListener('pointermove', function(e){
      var r = el.getBoundingClientRect();
      el.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * .25).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * .35).toFixed(1) + 'px)';
    });
    el.addEventListener('pointerleave', function(){ el.style.transform = ''; });
  });

  // Cursor bubble with a label ("Scroll down", "View"...), plus row previews.
  var cur = document.getElementById('cursor'), lab = cur && cur.querySelector('span');
  var mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my, curOn = null;
  var pvWrap = document.querySelector('.previews'), pvOn = null;
  if (cur && fine && !reduce) {
    document.addEventListener('pointermove', function(e){
      mx = e.clientX; my = e.clientY;
      var t = e.target.closest('[data-cursor]');
      if (t && t.closest('input,select,textarea,.cookie,.rank')) t = null;
      if (t !== curOn) {
        curOn = t;
        if (t) { lab.textContent = t.getAttribute('data-cursor'); cur.classList.add('on'); cur.classList.toggle('cy', !!t.closest('.f-black,.close')); }
        else cur.classList.remove('on');
      }
      var row = e.target.closest('[data-preview]'), id = row && row.getAttribute('data-preview');
      if (pvWrap && id !== pvOn) {
        if (pvOn) document.getElementById(pvOn).classList.remove('on');
        pvOn = id; if (id) document.getElementById(id).classList.add('on');
      }
    });
    document.addEventListener('pointerleave', function(){ cur.classList.remove('on'); curOn = null; });
  }

  // One animation loop for the scroll- and pointer-linked effects.
  var hero = document.querySelector('.hx');
  function loop(){
    var y = window.scrollY, vh = innerHeight;
    vel = vel * .9 + (y - lastY) * .1; lastY = y;
    if (tk && !reduce) { tkX -= .6 + Math.abs(vel) * .35; var half = tk.scrollWidth / 2; if (-tkX > half) tkX += half; tk.style.transform = 'translate3d(' + tkX.toFixed(1) + 'px,0,0)'; }
    if (stage && !reduce) {
      var r = stage.getBoundingClientRect(), p = Math.min(1, Math.max(0, 1 - r.top / vh));
      stage.style.setProperty('--st', (0.94 + 0.06 * p).toFixed(4));
      rx += (trx + (1 - p) * 10 - rx) * .08; ry += (try_ - ry) * .08;
      deck.style.setProperty('--rx', rx.toFixed(2) + 'deg'); deck.style.setProperty('--ry', ry.toFixed(2) + 'deg');
    }
    if (words.length && !reduce) {
      var sr = say.getBoundingClientRect(), k = Math.min(1, Math.max(0, (vh * .85 - sr.top) / (sr.height + vh * .35)));
      var n = Math.round(k * words.length);
      words.forEach(function(w, i){ w.classList.toggle('on', i < n); });
    }
    if (cur && fine && !reduce) { cx += (mx - cx) * .2; cy += (my - cy) * .2; cur.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)'; if (pvWrap) pvWrap.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)'; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Section entrances.
  var sel = '.sec h2, .sec .kicker, .head p, .sec .lead, .rows li, .also, .steps li, .tools li, .chart, .nfc, .g, .offer-list li, .statement, .incl li, .svc-media, .tag, .gbox, .facts, .plan, .tw, .faq details, .contact-form, .about .body p, .niche, .sign, .say';
  var els = [].slice.call(document.querySelectorAll(sel)).filter(function(el){ return !el.closest('.hero'); });
  if (reduce || !('IntersectionObserver' in window)) return;
  els.forEach(function(el){
    el.classList.add('rv');
    var sibs = [].slice.call(el.parentNode.children).filter(function(s){ return s.matches(sel); });
    el.style.setProperty('--d', (Math.min(Math.max(0, sibs.indexOf(el)), 6) * 0.08) + 's');
  });
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(x){
      if (!x.isIntersecting) return;
      x.target.classList.add('in'); io.unobserve(x.target);
      if (x.target.classList.contains('chart')) countUp(x.target.querySelector('[data-count]'));
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
  els.forEach(function(el){ io.observe(el); });
  function countUp(b){
    if (!b) return;
    var to = +b.getAttribute('data-count'), t0 = null;
    requestAnimationFrame(function step(t){
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / 1200), e = 1 - Math.pow(1 - p, 3);
      b.textContent = '+' + Math.round(to * e);
      if (p < 1) requestAnimationFrame(step);
    });
  }
})();
