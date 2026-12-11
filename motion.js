/* FOUND motion: loader, page transitions, smooth scroll, reveals, cursor, live search, draggable reviews.
   Everything here is enhancement: the page reads fully without it, and with reduced motion it stays still. */
(function(){
  window.__motion = 1;
  var root = document.documentElement;
  var reduce = root.classList.contains('reduced');
  var fine = window.matchMedia('(pointer: fine)').matches;
  var hasG = typeof window.gsap !== 'undefined';
  var $ = function(s, c){ return (c || document).querySelector(s); };
  var $$ = function(s, c){ return [].slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Split headings into words that rise from a mask ---------- */
  function split(el){
    if (el.__split) return; el.__split = true;
    (function walk(node){
      [].slice.call(node.childNodes).forEach(function(n){
        if (n.nodeType === 3){
          var parts = n.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function(p){
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            var w = document.createElement('span'); w.className = 'w';
            var i = document.createElement('i'); i.textContent = p; w.appendChild(i); frag.appendChild(w);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && !n.classList.contains('w')) walk(n);
      });
    })(el);
  }
  $$('[data-split]').forEach(split);

  if (!hasG || reduce){
    root.classList.add('reduced');
    var l = $('.loader'); if (l) l.remove();
    initLive(); initDrag(); initMenu(); initHeader();
    return;
  }
  var gsap = window.gsap; gsap.registerPlugin(window.ScrollTrigger);
  /* After a headline has risen in, drop the mask and the transform so letters render crisp and nothing is clipped */
  function done(words){
    gsap.set(words, { clearProps: 'transform' });
    words.forEach(function(i){ var h = i.closest('[data-split]'); if (h) h.classList.add('split-done'); });
  }
  var ST = window.ScrollTrigger;

  /* Native scrolling (smoothest and most reliable on every device). Anchor links glide with CSS. */
  var lenis = null;
  ST.config({ ignoreMobileResize: true });

  /* ---------- Intro: the loader (first visit in a session) or a quick curtain ---------- */
  var loader = $('.loader'), curtain = $('.curtain');
  var heroIn = gsap.timeline({ paused: true });
  var heroWords = $$('.hero [data-split] .w>i, .phero [data-split] .w>i');
  var heroRv = $$('.hero .rv, .phero .rv');
  heroIn.fromTo(heroWords, { yPercent: 105, y: 0 }, { yPercent: 0, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.05, onComplete: function(){ done(heroWords); } }, 0);
  if (heroRv.length) heroIn.to(heroRv, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08, onComplete: function(){ heroRv.forEach(function(e){ e.classList.add('in'); e.style.transform = ''; }); } }, 0.25);

  if (loader && !root.classList.contains('no-loader')){
    root.style.overflow = 'hidden';
    var count = $('.count', loader), obj = { v: 0 };
    var tl = gsap.timeline({ onComplete: function(){ loader.remove(); root.style.overflow = ''; } });
    tl.fromTo($('.lw img', loader), { clipPath: 'inset(100% 0% 0% 0%)', yPercent: 12 }, { clipPath: 'inset(0% 0% 0% 0%)', yPercent: 0, duration: 1.1, ease: 'expo.out' }, 0.1)
      .to(obj, { v: 100, duration: 1.5, ease: 'power2.inOut', onUpdate: function(){ count.textContent = Math.round(obj.v); } }, 0)
      .to($$('.lw, .count, .tag', loader), { yPercent: -40, opacity: 0, duration: 0.6, ease: 'power3.in' }, 1.65)
      .to(loader, { yPercent: -100, duration: 0.95, ease: 'expo.inOut' }, 1.9)
      .add(function(){ heroIn.play(); }, 2.25);
    try { sessionStorage.setItem('found_seen', '1'); } catch(e){}
  } else {
    if (loader) loader.remove();
    if (curtain){
      curtain.classList.add('on'); gsap.set(curtain, { yPercent: 0 });
      gsap.to(curtain, { yPercent: -100, duration: 0.85, ease: 'expo.inOut', delay: 0.05, onComplete: function(){ curtain.classList.remove('on'); gsap.set(curtain, { yPercent: 100 }); } });
    }
    gsap.delayedCall(0.35, function(){ heroIn.play(); });
  }

  /* Page transitions: the curtain rises, then the next page loads under it */
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || !curtain) return;
    var h = a.getAttribute('href');
    if (!h || h.charAt(0) === '#' || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    if (/^(https?:|mailto:|tel:)/.test(h) && a.host !== location.host) return;
    if (!/\.html(#.*)?$/.test(h) && h !== '/' ) return;
    var u = new URL(a.href, location.href);
    if (u.pathname === location.pathname && u.hash) return;
    e.preventDefault(); curtain.classList.add('on');
    gsap.to(curtain, { yPercent: 0, duration: 0.6, ease: 'expo.inOut', onComplete: function(){ location.href = a.href; } });
  });
  window.addEventListener('pageshow', function(e){ if (e.persisted && curtain){ curtain.classList.remove('on'); gsap.set(curtain, { yPercent: 100 }); } });

  /* ---------- Reveals as sections enter ---------- */
  $$('[data-split]').forEach(function(el){
    if (el.closest('.hero') || el.closest('.phero')) return;
    var words = $$('.w>i', el);
    gsap.fromTo(words, { yPercent: 105, y: 0 }, { yPercent: 0, y: 0, duration: 1, ease: 'expo.out', stagger: 0.035,
      scrollTrigger: { trigger: el, start: 'top 88%', once: true }, onComplete: function(){ done(words); } });
  });
  var rvs = $$('.rv').filter(function(el){ return !el.closest('.hero') && !el.closest('.phero'); });
  ST.batch(rvs, { start: 'top 90%', once: true, onEnter: function(batch){
    gsap.to(batch, { opacity: 1, y: 0, duration: 0.95, ease: 'expo.out', stagger: 0.08, onComplete: function(){ batch.forEach(function(e){ e.classList.add('in'); e.style.transform = ''; }); } });
  }});

  /* Color changes as you scroll: light sections hand their color to the page, dark sections stay solid */
  (function(){
    var secs = $$('main > section'); if (secs.length < 2) return;
    var cols = secs.map(function(el){
      var c = getComputedStyle(el).backgroundColor;
      return (!c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent') ? '#FFFFFF' : c;
    });
    document.body.classList.add('bgshift');
    document.body.style.backgroundColor = cols[0];
    secs.forEach(function(el, i){
      if (el.classList.contains('ink')) return;
      ST.create({ trigger: el, start: 'top 55%', end: 'bottom 55%', onToggle: function(self){ if (self.isActive) document.body.style.backgroundColor = cols[i]; } });
    });
  })();

  /* Count the numbers up */
  $$('[data-count]').forEach(function(el){
    var to = parseFloat(el.getAttribute('data-count')), dec = (el.getAttribute('data-count').split('.')[1] || '').length;
    var pre = el.getAttribute('data-pre') || '', suf = el.getAttribute('data-suf') || '', o = { v: 0 };
    el.textContent = pre + (0).toFixed(dec) + suf;
    gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      onUpdate: function(){ el.textContent = pre + o.v.toFixed(dec) + suf; } });
  });

  /* Marquee that speeds up with the scroll */
  $$('.marquee .track').forEach(function(track){
    var x = 0, half = 0;
    function measure(){ half = track.scrollWidth / 2; }
    measure(); window.addEventListener('resize', measure);
    var lastY = window.scrollY, boost = 0;
    gsap.ticker.add(function(){
      var y = window.scrollY, dv = Math.abs(y - lastY); lastY = y;
      boost += (Math.min(dv, 60) * 0.25 - boost) * 0.12;
      x -= 1.1 + boost; if (-x > half) x += half;
      track.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
    });
  });

  /* Parallax on the big work pictures */
  $$('.wcard .art').forEach(function(a){
    gsap.fromTo(a, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: a.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* Horizontal steps, pinned on wide screens */
  var mm = gsap.matchMedia();
  mm.add('(min-width: 1101px)', function(){
    root.classList.add('hs-on');
    $$('.hs').forEach(function(sec){
      var track = $('.hs-track', sec); if (!track) return;
      var dist = function(){ return Math.max(0, track.scrollWidth - track.parentNode.clientWidth); };
      gsap.to(track, { x: function(){ return -dist(); }, ease: 'none',
        scrollTrigger: { trigger: sec, start: 'top top', end: function(){ return '+=' + dist(); }, pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true } });
    });
    return function(){ root.classList.remove('hs-on'); };
  });

  /* Footer logo rises into place */
  $$('.foot-logo img').forEach(function(img){
    gsap.fromTo(img, { yPercent: 40 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: img, start: 'top bottom', end: 'bottom 85%', scrub: true } });
  });

  /* ---------- Cursor, magnetic buttons, row previews ---------- */
  if (fine){
    var cur = document.createElement('div'); cur.className = 'cursor'; cur.innerHTML = '<span></span>'; document.body.appendChild(cur);
    var lab = cur.firstChild;
    var cx = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3' }), cy = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3' });
    var peek = $('.peek'), px, py;
    if (peek){ px = gsap.quickTo(peek, 'left', { duration: 0.6, ease: 'power3' }); py = gsap.quickTo(peek, 'top', { duration: 0.6, ease: 'power3' }); }
    document.addEventListener('pointermove', function(e){
      cur.classList.add('on'); cx(e.clientX); cy(e.clientY);
      if (peek){ px(e.clientX + 40); py(e.clientY); }
      var t = e.target.closest && e.target.closest('[data-cursor]');
      if (t){ lab.textContent = t.getAttribute('data-cursor'); cur.classList.add('big'); } else cur.classList.remove('big');
      cur.classList.toggle('ink-bg', !!(e.target.closest && e.target.closest('.ink, .foot, .loader')) && !t);
    });
    document.addEventListener('pointerleave', function(){ cur.classList.remove('on'); });
    $$('.btn').forEach(function(b){
      var bx = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'elastic.out(1,0.5)' }), by = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'elastic.out(1,0.5)' });
      b.addEventListener('pointermove', function(e){ var r = b.getBoundingClientRect(); bx((e.clientX - r.left - r.width / 2) * 0.25); by((e.clientY - r.top - r.height / 2) * 0.35); });
      b.addEventListener('pointerleave', function(){ bx(0); by(0); });
    });
    if (peek){
      $$('.rows a[data-peek]').forEach(function(a){
        a.addEventListener('pointerenter', function(){ $$('.peek>div').forEach(function(d){ d.classList.toggle('on', d.id === a.getAttribute('data-peek')); }); peek.classList.add('on'); });
        a.addEventListener('pointerleave', function(){ peek.classList.remove('on'); });
      });
    }
    /* phone tilt in the hero */
    var ph = $('.hero .phone');
    if (ph){
      var rx = gsap.quickTo(ph, 'rotationX', { duration: 0.8, ease: 'power3' }), ry = gsap.quickTo(ph, 'rotationY', { duration: 0.8, ease: 'power3' });
      gsap.set(ph.parentNode, { perspective: 1200 });
      document.addEventListener('pointermove', function(e){ ry((e.clientX / innerWidth - 0.5) * 16); rx(-(e.clientY / innerHeight - 0.5) * 12); });
    }
  }

  initLive(); initDrag(); initMenu(); initHeader();
  window.addEventListener('load', function(){ ST.refresh(); });

  /* ---------- Header: hides going down, returns going up ---------- */
  function initHeader(){
    var top = $('.top'); if (!top) return; var last = 0;
    window.addEventListener('scroll', function(){
      var y = window.scrollY; top.classList.toggle('hide', y > 300 && y > last && !document.querySelector('.menu[open]')); last = y;
    }, { passive: true });
  }
  function initMenu(){
    var m = $('.menu'); if (!m) return;
    m.addEventListener('toggle', function(){ if (window.FOUND_LENIS) { m.open ? window.FOUND_LENIS.stop() : window.FOUND_LENIS.start(); } document.body.style.overflow = m.open ? 'hidden' : ''; });
  }

  /* ---------- The live search: type your trade, watch yourself climb to #1 ---------- */
  function initLive(){
    var form = $('#live'); if (!form) return;
    var input = $('#live-q'), q = $('#ph-q'), list = $('#ph-list'), say = $('#live-say'), me = $('.ph-map .me');
    var SETS = {
      dentist: ['Bright Smile Dental', 'Parkside Family Dentistry', 'Main Street Dental', 'Gentle Care Dental'],
      roofer: ['Summit Roofing Co.', 'Peak Roof & Gutter', 'Lake Country Roofing', 'Top Line Roofers'],
      'med spa': ['Glow Aesthetics', 'Lumen Med Spa', 'The Skin Bar', 'Renew Wellness Spa'],
      plumber: ['Reliable Rooter Co.', 'Pipeline Pros', 'AquaFix Plumbing', 'City Drain Services'],
      gym: ['Iron Republic Fitness', 'Core 24 Gym', 'Lift House', 'Peak Performance Club'],
      salon: ['Studio Nine Salon', 'The Mane Room', 'Bloom Hair Co.', 'Velvet Salon'],
      lawyer: ['Hart & Cole Law', 'Bayside Legal Group', 'Reed Injury Law', 'Parker Law Firm'],
      chiropractor: ['Align Chiropractic', 'Spine & Motion', 'Family Chiro Center', 'Back In Balance']
    };
    function cap(s){ return s.replace(/\b\w/g, function(c){ return c.toUpperCase(); }); }
    function namesFor(t){
      var k = t.toLowerCase().trim();
      for (var key in SETS) if (k.indexOf(key) > -1 || key.indexOf(k) > -1 && k.length > 2) return SETS[key];
      var T = cap(k || 'service');
      return ['Premier ' + T, T + ' Pros', 'City ' + T + ' Co.', 'Elite ' + T + ' Group'];
    }
    var ratings = [[4.9, 402], [4.8, 257], [4.6, 190], [4.5, 121]];
    var timers = [];
    function clearT(){ timers.forEach(clearTimeout); timers = []; }
    function rowH(){ var li = list.querySelector('li'); return li ? li.offsetHeight : 64; }
    function render(trade){
      clearT();
      var t = (trade || '').trim() || 'dentist';
      q.textContent = t.toLowerCase() + ' near me';
      var names = namesFor(t);
      list.innerHTML = names.map(function(n, i){
        return '<li style="transform:translateY(' + (i * 100) + '%)"><b>' + n.replace(/[<>&]/g, '') + '</b><small>' + ratings[i][0] + ' <span class="st">&#9733;</span> (' + ratings[i][1] + ')</small><span class="rk">' + (i + 1) + '</span></li>';
      }).join('') + '<li class="me" style="transform:translateY(400%)"><b>Your business</b><small>3.8 <span class="st">&#9733;</span> (41) &middot; not in the top 3</small><span class="rk">5</span></li>';
      var rows = $$('li', list), you = rows[4];
      var pos = [[78, 70], [58, 22], [30, 50], [62, 44], [46, 32]];
      if (me){ me.style.left = pos[0][0] + '%'; me.style.top = pos[0][1] + '%'; }
      say.innerHTML = 'Searching &ldquo;' + q.textContent.replace(/[<>&]/g, '') + '&rdquo;. Your business starts at #5, below the map. Watch what the system does&hellip;';
      var steps = [3, 2, 1, 0];
      steps.forEach(function(target, n){
        timers.push(setTimeout(function(){
          // move "you" up one, push the one above down
          var order = rows.slice(0, 4);
          order.forEach(function(r, i){ var p = i < target ? i : i + 1; r.style.transform = 'translateY(' + (p * 100) + '%)'; $('.rk', r).textContent = p + 1; });
          you.style.transform = 'translateY(' + (target * 100) + '%)';
          $('.rk', you).textContent = target + 1;
          var rev = [64, 112, 168, 212][n], st = ['4.2', '4.5', '4.7', '4.9'][n];
          $('small', you).innerHTML = st + ' <span class="st">&#9733;</span> (' + rev + ')' + (target < 3 ? ' &middot; top 3' : '');
          if (me){ me.style.left = pos[n + 1][0] + '%'; me.style.top = pos[n + 1][1] + '%'; }
          if (target === 0) say.innerHTML = '<b>#1 for &ldquo;' + q.textContent.replace(/[<>&]/g, '') + '&rdquo;.</b> That&rsquo;s the job: page one, the Maps top 3, and the reviews to win the call. Your free teardown shows where you really rank today.';
        }, 900 + n * 850));
      });
    }
    form.addEventListener('submit', function(e){ e.preventDefault(); render(input.value); setPressed(null); });
    function setPressed(btn){ $$('.live-chips button').forEach(function(b){ b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); }); }
    $$('.live-chips button').forEach(function(b){ b.addEventListener('click', function(){ input.value = b.textContent; render(b.textContent); setPressed(b); }); });
    // start once the phone is on screen
    var started = false;
    function start(){ if (started) return; started = true; render(input.value || 'dentist'); }
    if ('IntersectionObserver' in window){
      var io = new IntersectionObserver(function(en){ if (en[0].isIntersecting){ setTimeout(start, reduce ? 0 : 2600); io.disconnect(); } }, { threshold: 0.4 });
      io.observe(list);
    } else start();
  }

  /* ---------- Draggable review cards ---------- */
  function initDrag(){
    var wall = $('.revwall'); if (!wall) return;
    var cards = $$('.rcard', wall), z = 10;
    var SPOTS = [[4, 8, -4], [52, 4, 3], [28, 40, -2], [60, 50, 4], [8, 62, 2]];
    function place(){
      var W = wall.clientWidth, H = wall.clientHeight;
      cards.forEach(function(c, i){
        var s = SPOTS[i % SPOTS.length], cw = c.offsetWidth, ch = c.offsetHeight;
        c.style.left = Math.max(0, Math.min(W - cw, s[0] / 100 * W)) + 'px';
        c.style.top = Math.max(0, Math.min(H - ch - 30, s[1] / 100 * H)) + 'px';
        c.style.transform = 'rotate(' + s[2] + 'deg)';
      });
    }
    place(); window.addEventListener('resize', place);
    cards.forEach(function(c){
      var sx, sy, ox, oy, on = false;
      c.addEventListener('pointerdown', function(e){
        on = true; c.setPointerCapture(e.pointerId); c.style.zIndex = ++z; sx = e.clientX; sy = e.clientY; ox = c.offsetLeft; oy = c.offsetTop;
        c.style.transition = 'transform .2s'; c.style.transform = 'rotate(0deg) scale(1.04)';
      });
      c.addEventListener('pointermove', function(e){
        if (!on) return;
        var W = wall.clientWidth, H = wall.clientHeight;
        c.style.left = Math.max(0, Math.min(W - c.offsetWidth, ox + e.clientX - sx)) + 'px';
        c.style.top = Math.max(0, Math.min(H - c.offsetHeight, oy + e.clientY - sy)) + 'px';
      });
      function up(){ if (!on) return; on = false; c.style.transform = 'rotate(' + (Math.random() * 6 - 3).toFixed(1) + 'deg)'; }
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    });
  }
})();
