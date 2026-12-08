// =====================================================================
// Seriel — site behaviour
//
//   Language     EN / DE in one page; the root's data-lang picks one.
//                The first choice is made pre-paint in each page's <head>.
//   Theme        Light / dark switch; saved choice overrides the system.
//   Store links  Point the App Store links at the visitor's own country.
//   Navigation   Mobile sheet, hairline once the page scrolls.
//   Reveal       Sections fade up as they enter the viewport.
//   Demos        The home page's iPhones: Today's check and rating and
//                Library's Watching / Finished on real screenshots, and
//                the drawn Trakt sync choices.
//   Docs         Help search and the table of contents highlight.
//
//   Caching      Cloudflare keeps css/ and js/ for 4 hours, but not the
//                HTML. After changing site.css or site.js, bump the ?v=
//                on their <link> and <script> in every page, or the new
//                HTML runs on the old stylesheet and script.
// =====================================================================

(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Language ------------------------------------------------

  function currentLang() {
    return root.getAttribute('data-lang') === 'de' ? 'de' : 'en';
  }

  function applyLang(lang) {
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    var title = root.getAttribute('data-title-' + lang);
    if (title) document.title = title;
    document.querySelectorAll('button[data-lang-set]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lang-set') === lang));
    });
    document.querySelectorAll('[data-placeholder-' + lang + ']').forEach(function (el) {
      el.setAttribute('placeholder', el.getAttribute('data-placeholder-' + lang));
    });
    document.querySelectorAll('[data-label-' + lang + ']').forEach(function (el) {
      el.setAttribute('aria-label', el.getAttribute('data-label-' + lang));
    });
    renderDates();
    syncMergeLabels();
  }

  function bindLang() {
    document.querySelectorAll('[data-lang-set]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        var lang = btn.getAttribute('data-lang-set');
        try { localStorage.setItem('seriel.lang', lang); } catch (err) {}
        applyLang(lang);
        if (btn.tagName === 'A') {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      });
    });
  }

  // ---------- Light / dark -------------------------------------------
  //
  // No saved choice: follow the system (no data-theme on the root).
  // A click saves 'light' or 'dark' and sets data-theme, which the
  // stylesheet's token blocks key on. Only localStorage, never cookies.

  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  var themeMetaDefaults = [];

  function effectiveTheme() {
    var set = root.getAttribute('data-theme');
    if (set === 'light' || set === 'dark') return set;
    return systemDark.matches ? 'dark' : 'light';
  }

  function syncThemeUI() {
    var theme = effectiveTheme();
    document.querySelectorAll('button[data-theme-set]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-theme-set') === theme));
    });
    // The browser chrome colour follows a manual choice too.
    var manual = root.hasAttribute('data-theme');
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta, i) {
      if (themeMetaDefaults[i] === undefined) themeMetaDefaults[i] = meta.getAttribute('content');
      meta.setAttribute('content', manual ? (theme === 'dark' ? '#0B0C10' : '#F5F2EB') : themeMetaDefaults[i]);
    });
  }

  function setTheme(theme) {
    try { localStorage.setItem('seriel.theme', theme); } catch (e) {}
    var swap = function () { root.setAttribute('data-theme', theme); syncThemeUI(); };
    // A soft cross-fade where the browser can do it, an instant swap otherwise.
    if (document.startViewTransition && !reduceMotion && theme !== effectiveTheme()) {
      document.startViewTransition(swap);
    } else {
      swap();
    }
  }

  function bindTheme() {
    document.querySelectorAll('button[data-theme-set]').forEach(function (btn) {
      btn.addEventListener('click', function () { setTheme(btn.getAttribute('data-theme-set')); });
    });
    var onSystemChange = function () { syncThemeUI(); };
    if (systemDark.addEventListener) systemDark.addEventListener('change', onSystemChange);
    else if (systemDark.addListener) systemDark.addListener(onSystemChange);
    syncThemeUI();
  }

  // ---------- Live dates in the app renderings -----------------------
  //
  // The app follows the device's language, so the dates on its screens
  // follow the page's.

  function renderDates() {
    var now = new Date();
    var lang = currentLang();
    var locale = lang === 'de' ? 'de-DE' : 'en-GB';
    var dayAfter = function (n) { var d = new Date(now); d.setDate(now.getDate() + n); return d; };
    var longDate = function (d) {
      var text = d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
      return lang === 'en' ? text.replace(',', '') : text;
    };
    document.querySelectorAll('[data-week]').forEach(function (week) {
      week.querySelectorAll('[data-day]').forEach(function (cell, i) {
        var d = dayAfter(i);
        var wd = cell.querySelector('.wd');
        var dn = cell.querySelector('.dn');
        if (wd) wd.textContent = d.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '');
        if (dn) dn.textContent = String(d.getDate());
        if (cell.tagName === 'BUTTON') cell.setAttribute('aria-label', longDate(d));
      });
    });
    document.querySelectorAll('[data-day-label]').forEach(function (el) {
      var n = +el.getAttribute('data-day-label');
      el.textContent = n === 0 ? (lang === 'de' ? 'Heute' : 'Today')
        : n === 1 ? (lang === 'de' ? 'Morgen' : 'Tomorrow')
        : dayAfter(n).toLocaleDateString(locale, { weekday: 'long' });
    });
    document.querySelectorAll('[data-day-date]').forEach(function (el) {
      el.textContent = longDate(dayAfter(+el.getAttribute('data-day-date')));
    });
    document.querySelectorAll('[data-date^="plus"]').forEach(function (el) {
      var m = /^plus(\d+)(-short)?$/.exec(el.getAttribute('data-date'));
      if (!m) return;
      el.textContent = dayAfter(+m[1]).toLocaleDateString(locale, { day: 'numeric', month: m[2] ? 'short' : 'long' });
    });
    document.querySelectorAll('[data-date="year"]').forEach(function (el) {
      el.textContent = String(now.getFullYear());
    });
    document.querySelectorAll('[data-date="iso"]').forEach(function (el) {
      var pad = function (n) { return (n < 10 ? '0' : '') + n; };
      el.textContent = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
    });
  }

  // ---------- App Store links: the visitor's own storefront ----------
  // The pages link to the US store, because apps.apple.com sends links
  // without a country there. Name the visitor's country instead, taken from
  // the first browser language that names one, else from a bare language
  // that mostly means one country. (On iPhone the App Store app opens its
  // own storefront either way; this is for computers. The QR code has no
  // country for the same reason.)

  var BARE_LANGUAGE = { de: 'DE', fr: 'FR', it: 'IT', es: 'ES', nl: 'NL', fi: 'FI', el: 'GR', ja: 'JP' };

  function visitorRegion() {
    var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < langs.length; i++) {
      var r = langs[i].split('-')[1];
      if (r && /^[a-z]{2}$/i.test(r)) return r.toLowerCase();
    }
    var bare = BARE_LANGUAGE[langs[0].split('-')[0].toLowerCase()];
    return bare ? bare.toLowerCase() : null;
  }

  function bindStore() {
    var region = visitorRegion();
    if (!region || region === 'us') return;
    document.querySelectorAll('a[href^="https://apps.apple.com/us/app/"]').forEach(function (a) {
      a.href = a.href.replace('/us/app/', '/' + region + '/app/');
    });
  }

  // ---------- Navigation ---------------------------------------------

  function bindNav() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    var btn = nav.querySelector('.nav-menu-btn');
    var onScroll = function () { nav.classList.toggle('is-scrolled', window.scrollY > 4); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    if (!btn) return;
    var setOpen = function (open) {
      nav.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    };
    btn.addEventListener('click', function () { setOpen(!nav.classList.contains('is-open')); });
    nav.querySelectorAll('.nav-sheet a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); btn.focus(); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 820 && nav.classList.contains('is-open')) setOpen(false);
    });
  }

  // ---------- Reveal on scroll ---------------------------------------

  function bindReveal() {
    var targets = document.querySelectorAll('.reveal, .reveal-scale, [data-observe]');
    if (!('IntersectionObserver' in window) || reduceMotion) {
      targets.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    targets.forEach(function (el) { io.observe(el); });
  }

  // ---------- Hero: phones part a little as the page scrolls ---------

  function bindStage() {
    var stage = document.querySelector('.stage');
    if (!stage || reduceMotion) return;
    var ticking = false;
    var update = function () {
      ticking = false;
      var rect = stage.getBoundingClientRect();
      var vh = window.innerHeight || 1;
      var p = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height) * 1.6 - 0.35));
      stage.style.setProperty('--p', p.toFixed(3));
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  // ---------- Demo: Today, mark it, then rate it ----------------------
  //
  // Two real screenshots: Today, and Today just after the check, with the
  // next episode up and the receipt under it. The check fades to the
  // second; a star fills the rating; Undo goes back.

  function bindToday() {
    var screen = document.querySelector('[data-demo="today"]');
    if (!screen) return;
    var check = screen.querySelector('[data-today-check]');
    var rate = screen.querySelector('[data-today-rate]');
    var undo = screen.querySelector('[data-today-undo]');
    var stars = rate.querySelectorAll('.hotspot-star');
    var busy = false;

    var setStars = function (n) {
      stars.forEach(function (s, j) {
        s.classList.toggle('is-on', j < n);
        s.setAttribute('aria-pressed', String(j === n - 1));
      });
    };

    check.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      var fromKeyboard = check.matches(':focus-visible');
      screen.classList.add('touched');
      check.classList.remove('pulse');
      void check.offsetWidth;
      check.classList.add('is-done', 'pulse');
      setTimeout(function () {
        screen.classList.add('is-b');
        check.hidden = true;
        check.classList.remove('is-done', 'pulse');
        setStars(0);
        rate.hidden = false;
        if (fromKeyboard) stars[0].focus({ preventScroll: true });
        busy = false;
      }, reduceMotion ? 0 : 600);
    });

    stars.forEach(function (star, i) {
      star.addEventListener('click', function () { setStars(i + 1); });
    });

    undo.addEventListener('click', function () {
      var fromKeyboard = undo.matches(':focus-visible');
      screen.classList.remove('is-b');
      rate.hidden = true;
      setStars(0);
      check.hidden = false;
      if (fromKeyboard) check.focus({ preventScroll: true });
    });
  }

  // ---------- Demo: Library, Watching or Finished --------------------
  //
  // The two pills with a screenshot behind them switch between the shots.

  function bindShelves() {
    var screen = document.querySelector('[data-demo="library"]');
    if (!screen) return;
    var tabs = Array.prototype.slice.call(screen.querySelectorAll('[data-shelf-tab]'));
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab); });
      tab.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        var next = tabs[(i + 1) % tabs.length];
        next.focus();
        select(next);
      });
    });
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      screen.classList.toggle('is-b', tab.getAttribute('data-shelf-tab') === 'b');
    }
  }

  // ---------- Devices: one tab bar for both iPads ---------------------
  //
  // The first screen loads with the page; the rest load once the gallery
  // is near the viewport, so a tap never waits on the network. Each
  // frame's label names the screen it shows.

  function bindGallery() {
    document.querySelectorAll('[data-gallery]').forEach(function (gallery) {
      var tabs = Array.prototype.slice.call(gallery.querySelectorAll('[role="tab"]'));
      var frames = gallery.querySelectorAll('[data-device-en]');
      var hydrated = false;
      function hydrate() {
        if (hydrated) return;
        hydrated = true;
        gallery.querySelectorAll('img[data-src]').forEach(function (img) {
          img.setAttribute('srcset', img.getAttribute('data-srcset'));
          img.setAttribute('src', img.getAttribute('data-src'));
          img.removeAttribute('data-srcset');
          img.removeAttribute('data-src');
        });
      }
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
          if (!entries.some(function (e) { return e.isIntersecting; })) return;
          hydrate();
          io.disconnect();
        }, { rootMargin: '300px 0px' });
        io.observe(gallery);
      } else {
        hydrate();
      }
      function select(tab) {
        hydrate();
        var key = tab.getAttribute('data-screen');
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
        });
        gallery.querySelectorAll('.g-img').forEach(function (img) {
          img.classList.toggle('is-on', img.getAttribute('data-screen') === key);
        });
        frames.forEach(function (frame) {
          ['en', 'de'].forEach(function (l) {
            frame.setAttribute('data-label-' + l, frame.getAttribute('data-device-' + l) + ': ' + tab.getAttribute('data-name-' + l));
          });
          frame.setAttribute('aria-label', frame.getAttribute('data-label-' + currentLang()));
        });
      }
      tabs.forEach(function (tab, i) {
        tab.addEventListener('click', function () { select(tab); });
        tab.addEventListener('keydown', function (e) {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          e.preventDefault();
          var next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
          next.focus();
          select(next);
        });
      });
    });
  }

  // ---------- Demo: Trakt sync, Seriel's or Trakt's -------------------
  //
  // Each row's choice opens a pop-up menu, as in the app. The button at
  // the foot names what the sync will do, decided the way the app does:
  // anything that changes Trakt first, then anything new for Trakt.

  var MERGE_WORDS = {
    en: { seriel: 'Seriel’s', trakt: 'Trakt’s' },
    de: { seriel: 'Seriel', trakt: 'Trakt' }
  };

  function syncMergeLabels() {
    var words = MERGE_WORDS[currentLang()];
    document.querySelectorAll('.popup[data-merge]').forEach(function (b) {
      b.setAttribute('aria-label', b.getAttribute('data-title') + ': ' + words[b.getAttribute('data-choice')]);
    });
  }

  function bindMerge() {
    var sheet = document.querySelector('[data-demo="merge"] .sheet');
    if (!sheet) return;
    var menu = sheet.querySelector('[data-popmenu]');
    var items = menu.querySelectorAll('[data-pick]');
    var buttons = sheet.querySelectorAll('.popup[data-merge]');
    var openFor = null;

    var updateCta = function () {
      var c = {};
      buttons.forEach(function (b) { c[b.getAttribute('data-merge')] = b.getAttribute('data-choice'); });
      var changesTrakt = c.rating === 'seriel' || c.watchlist === 'seriel';
      var addsToTrakt = c.history === 'seriel';
      sheet.setAttribute('data-cta', changesTrakt ? 'update' : addsToTrakt ? 'add' : 'from');
    };

    var close = function (focusBack) {
      if (!openFor) return;
      menu.hidden = true;
      openFor.setAttribute('aria-expanded', 'false');
      if (focusBack) openFor.focus();
      openFor = null;
    };

    var open = function (btn) {
      openFor = btn;
      btn.setAttribute('aria-expanded', 'true');
      var choice = btn.getAttribute('data-choice');
      items.forEach(function (i) { i.setAttribute('aria-checked', String(i.getAttribute('data-pick') === choice)); });
      menu.hidden = false;
      // Below the button, or above it when the sheet runs out of room.
      var scale = sheet.getBoundingClientRect().width / sheet.offsetWidth || 1;
      var s = sheet.getBoundingClientRect();
      var b = btn.getBoundingClientRect();
      var below = (b.bottom - s.top) / scale + 4;
      var above = (b.top - s.top) / scale - menu.offsetHeight - 4;
      var fits = below + menu.offsetHeight < sheet.offsetHeight - 8;
      menu.style.top = (fits ? below : above) + 'px';
      menu.style.right = ((s.right - b.right) / scale) + 'px';
      menu.style.transformOrigin = fits ? 'top right' : 'bottom right';
      menu.style.animation = 'none';
      void menu.offsetWidth;
      menu.style.animation = '';
      (menu.querySelector('[aria-checked="true"]') || items[0]).focus({ preventScroll: true });
    };

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var wasOpen = openFor === btn;
        close(false);
        if (!wasOpen) open(btn);
      });
    });
    items.forEach(function (item) {
      item.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!openFor) return;
        openFor.setAttribute('data-choice', item.getAttribute('data-pick'));
        updateCta();
        syncMergeLabels();
        close(true);
      });
    });
    menu.addEventListener('keydown', function (e) {
      var list = Array.prototype.slice.call(items);
      var i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length].focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
      } else if (e.key === 'Tab') {
        close(false);
      }
    });
    document.addEventListener('click', function (e) {
      if (openFor && !menu.contains(e.target)) close(false);
    });
    updateCta();
  }

  // ---------- Help: filter articles ----------------------------------

  function bindHelpSearch() {
    var input = document.querySelector('[data-help-search]');
    if (!input) return;
    var groups = document.querySelectorAll('.help-group');
    var empty = document.querySelector('.no-results');
    var topics = document.querySelector('.topics');
    var norm = function (s) {
      return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    };
    input.addEventListener('input', function () {
      var q = norm(input.value.trim());
      var lang = currentLang();
      var any = false;
      groups.forEach(function (group) {
        var shown = 0;
        group.querySelectorAll('details').forEach(function (d) {
          var langNodes = d.querySelectorAll('[lang="' + lang + '"]');
          var text = '';
          langNodes.forEach(function (n) { text += ' ' + n.textContent; });
          var match = !q || norm(text).indexOf(q) !== -1;
          d.hidden = !match;
          if (match) shown++;
          if (q && match && q.length > 2) d.open = true;
          if (!q) d.open = false;
        });
        group.hidden = shown === 0;
        if (shown) any = true;
      });
      if (topics) topics.hidden = !!q;
      if (empty) empty.classList.toggle('is-shown', !any);
    });
  }

  // ---------- Docs: highlight the section in view --------------------

  function bindToc() {
    var links = document.querySelectorAll('.toc a[href^="#"]');
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      var first = null;
      document.querySelectorAll('[data-toc-section]').forEach(function (s) {
        if (!first && visible[s.id] && s.offsetParent !== null) first = s.id;
      });
      if (!first) return;
      links.forEach(function (a) { a.classList.toggle('is-active', a === map[first]); });
    }, { rootMargin: '-80px 0px -55% 0px' });
    document.querySelectorAll('[data-toc-section]').forEach(function (s) { io.observe(s); });
  }

  // ---------- Open a FAQ answer named in the address -----------------

  function openFromHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    var el = document.getElementById(id);
    if (el && el.tagName === 'DETAILS') el.open = true;
  }

  // ---------- Press: copy buttons -----------------------------------
  // Copies the paragraph in the language on screen, then says so on the
  // button for a moment.

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(area);
      if (ok) { resolve(); } else { reject(new Error('copy failed')); }
    });
  }

  function bindCopy() {
    document.querySelectorAll('.copy-btn').forEach(function (btn) {
      var block = btn.closest('.copy-block');
      if (!block) return;
      var timer = null;
      btn.addEventListener('click', function () {
        var lang = currentLang();
        var para = block.querySelector('.copy-text[lang="' + lang + '"]') || block.querySelector('.copy-text');
        if (!para) return;
        var text = para.textContent.replace(/\s+/g, ' ').trim();
        copyText(text).then(function () {
          var label = btn.querySelector('[lang="' + lang + '"]');
          if (!label) return;
          if (!btn.hasAttribute('data-original-' + lang)) {
            btn.setAttribute('data-original-' + lang, label.textContent);
          }
          label.textContent = btn.getAttribute('data-copied-' + lang) || label.textContent;
          btn.classList.add('is-done');
          clearTimeout(timer);
          timer = setTimeout(function () {
            label.textContent = btn.getAttribute('data-original-' + lang);
            btn.classList.remove('is-done');
          }, 1800);
        }, function () {
          // Leave the text selected so it can be copied by hand.
          var range = document.createRange();
          range.selectNodeContents(para);
          var sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        });
      });
    });
  }

  // ---------- Press: video plays while on screen --------------------

  function bindAutoplay() {
    var videos = document.querySelectorAll('video[data-autoplay]');
    if (!videos.length || reduceMotion || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var v = entry.target;
        if (entry.isIntersecting) {
          if (v.paused && !v.dataset.userPaused) {
            var p = v.play();
            if (p && p.catch) p.catch(function () {});
          }
        } else if (!v.paused) {
          v.dataset.autoPaused = '1';
          v.pause();
        }
      });
    }, { threshold: 0.5 });
    videos.forEach(function (v) {
      // Respect a pause the visitor makes with the controls.
      v.addEventListener('pause', function () {
        if (v.dataset.autoPaused) { delete v.dataset.autoPaused; return; }
        if (!document.hidden) v.dataset.userPaused = '1';
      });
      v.addEventListener('play', function () { delete v.dataset.userPaused; });
      io.observe(v);
    });
  }

  // ---------- Boot ---------------------------------------------------

  function init() {
    applyLang(currentLang());
    bindLang();
    bindTheme();
    bindStore();
    bindNav();
    bindReveal();
    bindStage();
    bindToday();
    bindShelves();
    bindGallery();
    bindMerge();
    bindHelpSearch();
    bindToc();
    bindCopy();
    bindAutoplay();
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
