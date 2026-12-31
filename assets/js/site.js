(function () {
  'use strict';

  // 1. Yandex Metrica & Cookie Consent (strictly opt-in; never loads before consent)
  var YM_COUNTER_ID = null;
  var CONSENT_KEY = 'tverdmet_cookie_consent_v1';
  var metricaLoaded = false;

  function loadYandexMetrica() {
    if (metricaLoaded) return;
    if (typeof YM_COUNTER_ID !== 'number' || !YM_COUNTER_ID) {
      window.__tverdmetMetricaState = 'consented-no-id';
      return;
    }
    metricaLoaded = true;
    window.__tverdmetMetricaState = 'loaded';
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      k = e.createElement(t);
      a = e.getElementsByTagName(t)[0];
      k.async = 1;
      k.src = r;
      a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
    window.ym(YM_COUNTER_ID, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true });
  }

  function initCookieBanner() {
    var banner = document.getElementById('cookie-banner');
    if (!banner) return;
    var acceptBtn = document.getElementById('cookie-accept');
    var declineBtn = document.getElementById('cookie-decline');
    var settingsBtns = document.querySelectorAll('[data-open-cookie-settings]');

    var saved = null;
    try { saved = localStorage.getItem(CONSENT_KEY); } catch (e) {}
    if (saved === 'accepted') {
      loadYandexMetrica();
    } else if (saved === 'declined') {
      window.__tverdmetMetricaState = 'declined';
    } else {
      window.__tverdmetMetricaState = 'pending';
      banner.classList.add('visible');
    }

    if (acceptBtn) {
      acceptBtn.addEventListener('click', function () {
        try { localStorage.setItem(CONSENT_KEY, 'accepted'); } catch (e) {}
        banner.classList.remove('visible');
        loadYandexMetrica();
      });
    }
    if (declineBtn) {
      declineBtn.addEventListener('click', function () {
        try { localStorage.setItem(CONSENT_KEY, 'declined'); } catch (e) {}
        window.__tverdmetMetricaState = 'declined';
        banner.classList.remove('visible');
      });
    }
    settingsBtns.forEach(function (btn) {
      btn.addEventListener('click', function () { banner.classList.add('visible'); });
    });
  }

  // 2. Mobile Nav
  function initMobileNav() {
    var toggle = document.getElementById('menu-toggle');
    var drawer = document.getElementById('mobile-drawer');
    if (!toggle || !drawer) return;
    toggle.addEventListener('click', function () {
      var isOpen = drawer.classList.toggle('open');
      toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) {
      if (!drawer.classList.contains('open')) return;
      if (!drawer.contains(e.target) && !toggle.contains(e.target)) {
        drawer.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function norm(s) {
    return (s || '').toLowerCase().replace(/[×х\*]/g, 'x').replace(/\s+/g, ' ').trim();
  }
  function compact(s) {
    return norm(s).replace(/[\s\-\/]+/g, '');
  }

  // 3. Category Page Table Filter
  function initPageSearch() {
    var input = document.getElementById('page-table-search');
    if (!input) return;
    var clearBtn = document.getElementById('page-table-clear');
    var statusEl = document.getElementById('page-search-status');
    var emptyEl = document.getElementById('page-empty-search');
    var blocks = Array.prototype.slice.call(document.querySelectorAll('.series-detail-block'));

    function runFilter(raw) {
      var q = norm(raw);
      var qc = compact(raw);
      if (clearBtn) clearBtn.classList.toggle('visible', raw.trim().length > 0);
      var matchedTotal = 0;

      blocks.forEach(function (block) {
        var rows = Array.prototype.slice.call(block.querySelectorAll('tbody tr'));
        var blockMatched = 0;
        rows.forEach(function (tr) {
          var hay = tr.getAttribute('data-search') || tr.textContent || '';
          var ok = !q || norm(hay).indexOf(q) !== -1 || (qc.length >= 2 && compact(hay).indexOf(qc) !== -1);
          tr.hidden = !ok;
          if (ok) blockMatched++;
        });
        block.hidden = Boolean(q) && blockMatched === 0;
        matchedTotal += blockMatched;
      });

      if (statusEl) {
        statusEl.textContent = q ? ('Найдено совпадений: ' + matchedTotal) : '';
      }
      if (emptyEl) {
        emptyEl.hidden = !(q && matchedTotal === 0);
      }
    }

    input.addEventListener('input', function () { runFilter(input.value); });
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        input.value = '';
        runFilter('');
        input.focus();
      });
    }

    document.querySelectorAll('.series-v-card[data-series-link]').forEach(function (card) {
      card.addEventListener('click', function () {
        var targetId = card.getAttribute('data-series-link');
        var targetEl = targetId ? document.getElementById(targetId) : null;
        if (targetEl && targetEl.hidden && input.value) {
          input.value = '';
          runFilter('');
        }
      });
    });
  }

  // 4. Global Catalog Search (works on /produktsiya/, /poisk-detaley/, and Homepage Hero)
  function initGlobalSearch() {
    var widgets = [
      { input: 'global-parts-search', results: 'global-search-results', clear: 'global-search-clear' },
      { input: 'hero-parts-search', results: 'hero-search-results', clear: 'hero-search-clear' }
    ];
    var root = document.documentElement.getAttribute('data-root') || './';
    var indexData = null;
    var indexLoading = false;
    var waiters = [];

    function ensureIndex(cb) {
      if (indexData) return cb(indexData);
      waiters.push(cb);
      if (indexLoading) return;
      indexLoading = true;
      fetch(root + 'assets/data/search-index.json')
        .then(function (r) { return r.json(); })
        .then(function (d) {
          indexData = d;
          indexLoading = false;
          waiters.forEach(function (fn) { fn(indexData); });
          waiters = [];
        })
        .catch(function () { indexLoading = false; });
    }

    widgets.forEach(function (cfg) {
      var input = document.getElementById(cfg.input);
      var resultsEl = document.getElementById(cfg.results);
      var clearBtn = document.getElementById(cfg.clear);
      if (!input || !resultsEl) return;

      function renderResults(raw) {
        var q = norm(raw);
        var qc = compact(raw);
        if (clearBtn) clearBtn.classList.toggle('visible', raw.trim().length > 0);
        if (q.length < 2) {
          resultsEl.hidden = true;
          resultsEl.innerHTML = '';
          return;
        }
        ensureIndex(function (data) {
          var hits = [];
          for (var i = 0; i < data.length; i++) {
            var it = data[i];
            var hay = (it.m || '') + ' ' + (it.oem || '') + ' ' + (it.spec || '');
            if (norm(hay).indexOf(q) !== -1 || (qc.length >= 2 && compact(hay).indexOf(qc) !== -1)) {
              hits.push(it);
              if (hits.length >= 25) break;
            }
          }
          resultsEl.hidden = false;
          if (!hits.length) {
            resultsEl.innerHTML = '<div class="gs-empty">Ничего не найдено. Пришлите номер детали или фото на <a href="mailto:info@tverdmet.com">info@tverdmet.com</a> или в <a href="https://t.me/tverdmet" target="_blank" rel="noopener noreferrer">Telegram @tverdmet</a>.</div>';
            return;
          }
          resultsEl.innerHTML = hits.map(function (it) {
            var href = root + it.cat + '/#' + it.series;
            return '<a class="gs-item" href="' + href + '">' +
              '<div>' +
              (it.m ? '<span class="gs-m">' + it.m + '</span>' : '') +
              (it.oem ? '<span class="gs-oem">' + it.oem + '</span>' : '') +
              '<span class="gs-spec">' + (it.spec || '') + '</span>' +
              '</div>' +
              '<span>→</span></a>';
          }).join('');
        });
      }

      input.addEventListener('focus', function () { ensureIndex(function () { if (input.value) renderResults(input.value); }); });
      input.addEventListener('input', function () { renderResults(input.value); });
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          input.value = '';
          renderResults('');
          input.focus();
        });
      }

      // Clickable popular part chips
      document.querySelectorAll('[data-fill-search="' + cfg.input + '"]').forEach(function (chip) {
        chip.addEventListener('click', function () {
          var val = chip.getAttribute('data-query') || chip.textContent.trim();
          input.value = val;
          renderResults(val);
          input.focus();
        });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initCookieBanner();
    initMobileNav();
    initPageSearch();
    initGlobalSearch();
  });
})();
