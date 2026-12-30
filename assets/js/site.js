(function () {
  'use strict';

  // =========================================================================
  // 1. Yandex Metrica & Cookie Consent (strictly opt-in; never loads before consent)
  // =========================================================================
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
    window.ym(YM_COUNTER_ID, 'init', {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true
    });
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
      btn.addEventListener('click', function () {
        banner.classList.add('visible');
      });
    });
  }

  // =========================================================================
  // 2. Mobile Navigation Drawer
  // =========================================================================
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

  // =========================================================================
  // 3. Search normalization helper (handles ×, x, Cyrillic х, spaces)
  // =========================================================================
  function normalizeQuery(str) {
    return (str || '')
      .toLowerCase()
      .replace(/[×х\*]/g, 'x')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function compactQuery(str) {
    return normalizeQuery(str).replace(/[\s\-\/]+/g, '');
  }

  // =========================================================================
  // 4. Category Page: Sidebar Series Filter + Scroll-Snap Carousel + Pagination + URL Hash
  // =========================================================================
  function initCategoryCatalog() {
    var carousel = document.getElementById('series-carousel');
    if (!carousel) return;

    var slides = Array.prototype.slice.call(carousel.querySelectorAll('.series-slide'));
    if (!slides.length) return;

    var sidebarItems = Array.prototype.slice.call(document.querySelectorAll('.series-filter-item'));
    var pageBtns = Array.prototype.slice.call(document.querySelectorAll('[data-carousel-page]'));
    var prevBtns = Array.prototype.slice.call(document.querySelectorAll('[data-carousel-prev]'));
    var nextBtns = Array.prototype.slice.call(document.querySelectorAll('[data-carousel-next]'));
    var indicator = document.getElementById('carousel-indicator');
    var searchInput = document.getElementById('catalog-search');
    var searchClear = document.getElementById('catalog-search-clear');
    var resetBtn = document.getElementById('sidebar-reset-btn');
    var searchSummary = document.getElementById('catalog-search-summary');
    var mainStatus = document.getElementById('catalog-main-status');

    var activeIndex = 0;
    var totalRowsAll = 0;

    var slideData = slides.map(function (slide) {
      var slug = slide.id;
      var rows = Array.prototype.slice.call(slide.querySelectorAll('tbody tr'));
      totalRowsAll += rows.length;
      var indexedRows = rows.map(function (tr) {
        var raw = tr.getAttribute('data-search') || tr.textContent || '';
        return {
          el: tr,
          norm: normalizeQuery(raw),
          compact: compactQuery(raw)
        };
      });
      return {
        el: slide,
        slug: slug,
        rows: indexedRows,
        total: rows.length,
        matched: rows.length,
        emptyEl: slide.querySelector('.empty-state')
      };
    });

    function updateUI(index, syncHash) {
      if (index < 0) index = 0;
      if (index >= slides.length) index = slides.length - 1;
      activeIndex = index;

      var activeSlug = slideData[index].slug;

      if (indicator) {
        indicator.textContent = (index + 1) + ' / ' + slides.length;
      }

      prevBtns.forEach(function (b) { b.disabled = (index === 0); });
      nextBtns.forEach(function (b) { b.disabled = (index === slides.length - 1); });

      sidebarItems.forEach(function (item, idx) {
        item.classList.toggle('active', idx === index);
      });

      pageBtns.forEach(function (btn) {
        var pIdx = parseInt(btn.getAttribute('data-carousel-page'), 10);
        btn.classList.toggle('active', pIdx === index);
      });

      if (syncHash && activeSlug) {
        var newHash = '#' + activeSlug;
        if (window.location.hash !== newHash) {
          var searchPart = window.location.search || '';
          try {
            window.history.replaceState(null, '', window.location.pathname + searchPart + newHash);
          } catch (e) {
            window.location.hash = activeSlug;
          }
        }
      }
    }

    var isInstant = carousel.getAttribute('data-instant') === 'true';

    function goToSlide(index, smooth, syncHash) {
      if (index < 0) index = 0;
      if (index >= slides.length) index = slides.length - 1;
      var targetLeft = slides[index].offsetLeft;
      if (isInstant) {
        carousel.scrollLeft = targetLeft;
      } else {
        carousel.scrollTo({
          left: targetLeft,
          behavior: smooth ? 'smooth' : 'auto'
        });
      }
      updateUI(index, syncHash !== false);
    }

    prevBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        goToSlide(activeIndex - 1, true, true);
      });
    });

    nextBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        goToSlide(activeIndex + 1, true, true);
      });
    });

    sidebarItems.forEach(function (item, idx) {
      item.addEventListener('click', function (e) {
        e.preventDefault();
        goToSlide(idx, true, true);
      });
    });

    pageBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-carousel-page'), 10);
        if (!isNaN(idx)) goToSlide(idx, true, true);
      });
    });

    var scrollTimer = null;
    carousel.addEventListener('scroll', function () {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(function () {
        var width = carousel.clientWidth || 1;
        var idx = Math.round(carousel.scrollLeft / width);
        if (idx !== activeIndex && idx >= 0 && idx < slides.length) {
          updateUI(idx, true);
        }
      }, 80);
    }, { passive: true });

    function applySearch(rawVal, autoJump) {
      var qNorm = normalizeQuery(rawVal);
      var qCompact = compactQuery(rawVal);
      if (qNorm === '—' || qNorm === '-') {
        qNorm = '';
        qCompact = '';
      }

      if (searchClear) {
        searchClear.classList.toggle('visible', rawVal.trim().length > 0);
      }

      var totalMatched = 0;
      var firstMatchedSlide = -1;

      slideData.forEach(function (s, idx) {
        var matched = 0;
        if (!qNorm) {
          s.rows.forEach(function (r) { r.el.hidden = false; });
          matched = s.total;
        } else {
          var tokens = qNorm.split(' ').filter(Boolean);
          s.rows.forEach(function (r) {
            var ok = false;
            if (tokens.length <= 1) {
              ok = r.norm.indexOf(qNorm) !== -1 || (qCompact.length >= 2 && r.compact.indexOf(qCompact) !== -1);
            } else {
              ok = tokens.every(function (t) { return r.norm.indexOf(t) !== -1; }) ||
                   (qCompact.length >= 3 && r.compact.indexOf(qCompact) !== -1);
            }
            r.el.hidden = !ok;
            if (ok) matched++;
          });
        }
        s.matched = matched;
        totalMatched += matched;
        if (matched > 0 && firstMatchedSlide === -1) {
          firstMatchedSlide = idx;
        }

        if (s.emptyEl) {
          s.emptyEl.classList.toggle('visible', matched === 0);
        }

        var item = sidebarItems[idx];
        if (item) {
          item.classList.toggle('no-matches', Boolean(qNorm) && matched === 0);
          var badge = item.querySelector('.series-filter-badge');
          if (badge) {
            badge.textContent = qNorm ? (matched + '/' + s.total) : String(s.total);
          }
        }
      });

      var summaryText = qNorm
        ? ('Найдено: ' + totalMatched + ' из ' + totalRowsAll)
        : ('Всего позиций: ' + totalRowsAll);

      if (searchSummary) searchSummary.textContent = summaryText;
      if (mainStatus) mainStatus.textContent = summaryText;

      if (autoJump && qNorm && slideData[activeIndex].matched === 0 && firstMatchedSlide !== -1) {
        goToSlide(firstMatchedSlide, true, true);
      }
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        applySearch(searchInput.value, true);
      });
    }

    function resetAll() {
      if (searchInput) searchInput.value = '';
      applySearch('', false);
      goToSlide(0, true, true);
    }

    if (searchClear && searchInput) {
      searchClear.addEventListener('click', function () {
        searchInput.value = '';
        applySearch('', false);
        searchInput.focus();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', resetAll);
    }

    var initialHash = (window.location.hash || '').replace(/^#/, '');
    if (initialHash) {
      var hashIdx = slideData.findIndex(function (s) { return s.slug === initialHash; });
      if (hashIdx !== -1) {
        goToSlide(hashIdx, false, false);
      } else {
        updateUI(0, false);
      }
    } else {
      updateUI(0, false);
    }

    var params = new URLSearchParams(window.location.search);
    var initQ = params.get('q');
    if (initQ && searchInput) {
      searchInput.value = initQ;
      applySearch(initQ, !initialHash);
    }

    window.addEventListener('hashchange', function () {
      var h = (window.location.hash || '').replace(/^#/, '');
      var idx = slideData.findIndex(function (s) { return s.slug === h; });
      if (idx !== -1 && idx !== activeIndex) {
        goToSlide(idx, true, false);
      }
    });
  }

  // =========================================================================
  // 4b. Tiled Model Gallery Page (Cutter Picks 59 & Wear Protection 39)
  // =========================================================================
  function initTiledModelCatalog() {
    var listWrap = document.getElementById('model-series-list');
    if (!listWrap) return;

    var blocks = Array.prototype.slice.call(listWrap.querySelectorAll('.model-series-block'));
    if (!blocks.length) return;

    var sidebarItems = Array.prototype.slice.call(document.querySelectorAll('.series-filter-item'));
    var searchInput = document.getElementById('catalog-search');
    var searchClear = document.getElementById('catalog-search-clear');
    var resetBtn = document.getElementById('sidebar-reset-btn');
    var searchSummary = document.getElementById('catalog-search-summary');
    var mainStatus = document.getElementById('catalog-main-status');
    var emptyGlobal = document.getElementById('model-empty-global');

    var totalAll = 0;
    var blockData = blocks.map(function (blk) {
      var cards = Array.prototype.slice.call(blk.querySelectorAll('.model-card'));
      totalAll += cards.length;
      return {
        el: blk,
        slug: blk.id,
        total: cards.length,
        cards: cards.map(function (card) {
          var raw = card.getAttribute('data-search') || card.textContent || '';
          return {
            el: card,
            norm: normalizeQuery(raw),
            compact: compactQuery(raw)
          };
        })
      };
    });

    function setActiveSidebar(idx) {
      sidebarItems.forEach(function (item, i) {
        item.classList.toggle('active', i === idx);
      });
    }

    sidebarItems.forEach(function (item, idx) {
      item.addEventListener('click', function () {
        setActiveSidebar(idx);
      });
    });

    function applySearch(rawVal) {
      var qNorm = normalizeQuery(rawVal);
      var qCompact = compactQuery(rawVal);
      if (qNorm === '—' || qNorm === '-') {
        qNorm = '';
        qCompact = '';
      }

      if (searchClear) {
        searchClear.classList.toggle('visible', rawVal.trim().length > 0);
      }

      var totalMatched = 0;
      blockData.forEach(function (b, idx) {
        var matched = 0;
        if (!qNorm) {
          b.cards.forEach(function (c) { c.el.hidden = false; });
          matched = b.total;
          b.el.hidden = false;
        } else {
          var tokens = qNorm.split(' ').filter(Boolean);
          b.cards.forEach(function (c) {
            var ok = false;
            if (tokens.length <= 1) {
              ok = c.norm.indexOf(qNorm) !== -1 || (qCompact.length >= 2 && c.compact.indexOf(qCompact) !== -1);
            } else {
              ok = tokens.every(function (t) { return c.norm.indexOf(t) !== -1; }) ||
                   (qCompact.length >= 3 && c.compact.indexOf(qCompact) !== -1);
            }
            c.el.hidden = !ok;
            if (ok) matched++;
          });
          b.el.hidden = (matched === 0);
        }
        totalMatched += matched;

        var item = sidebarItems[idx];
        if (item) {
          item.classList.toggle('no-matches', Boolean(qNorm) && matched === 0);
          var badge = item.querySelector('.series-filter-badge');
          if (badge) {
            badge.textContent = qNorm ? (matched + '/' + b.total) : String(b.total);
          }
        }
      });

      if (emptyGlobal) {
        emptyGlobal.classList.toggle('visible', totalMatched === 0);
      }

      var summaryText = qNorm
        ? ('Найдено: ' + totalMatched + ' из ' + totalAll)
        : ('Всего моделей: ' + totalAll);
      if (searchSummary) searchSummary.textContent = summaryText;
      if (mainStatus) mainStatus.textContent = summaryText;
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        applySearch(searchInput.value);
      });
    }

    if (searchClear && searchInput) {
      searchClear.addEventListener('click', function () {
        searchInput.value = '';
        applySearch('');
        searchInput.focus();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (searchInput) searchInput.value = '';
        applySearch('');
        setActiveSidebar(0);
      });
    }

    var params = new URLSearchParams(window.location.search);
    var initQ = params.get('q');
    if (initQ && searchInput) {
      searchInput.value = initQ;
      applySearch(initQ);
    }

    var initialHash = (window.location.hash || '').replace(/^#/, '');
    if (initialHash) {
      var hashIdx = blockData.findIndex(function (b) { return b.slug === initialHash; });
      if (hashIdx !== -1) setActiveSidebar(hashIdx);
    }
  }

  // =========================================================================
  // 5. Global Search on /produktsiya/
  // =========================================================================
  function initGlobalSearch() {
    var input = document.getElementById('global-search-input');
    var clearBtn = document.getElementById('global-search-clear');
    var resetBtn = document.getElementById('global-reset-btn');
    var resultsWrap = document.getElementById('global-search-results');
    var resultsMeta = document.getElementById('global-search-meta');
    var resultsList = document.getElementById('global-search-list');
    if (!input || !resultsWrap || !resultsList) return;

    var indexData = null;
    var loading = false;

    function loadIndex(cb) {
      if (indexData) return cb(indexData);
      if (loading) return;
      loading = true;
      var rootPrefix = (document.documentElement && document.documentElement.getAttribute('data-root')) || '../';
      fetch(rootPrefix + 'assets/data/search-index.json')
        .then(function (r) { return r.json(); })
        .then(function (data) {
          indexData = data.map(function (item) {
            return {
              raw: item,
              norm: normalizeQuery(item.q),
              compact: compactQuery(item.q)
            };
          });
          loading = false;
          cb(indexData);
        })
        .catch(function () {
          loading = false;
        });
    }

    function escapeHtml(s) {
      return String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function render(val) {
      var qNorm = normalizeQuery(val);
      var qCompact = compactQuery(val);
      if (clearBtn) clearBtn.classList.toggle('visible', val.trim().length > 0);

      if (!qNorm || qNorm === '—' || qNorm === '-') {
        resultsWrap.classList.remove('visible');
        resultsList.innerHTML = '';
        return;
      }

      loadIndex(function (data) {
        var tokens = qNorm.split(' ').filter(Boolean);
        var matches = data.filter(function (item) {
          if (tokens.length <= 1) {
            return item.norm.indexOf(qNorm) !== -1 || (qCompact.length >= 2 && item.compact.indexOf(qCompact) !== -1);
          }
          return tokens.every(function (t) { return item.norm.indexOf(t) !== -1; }) ||
                 (qCompact.length >= 3 && item.compact.indexOf(qCompact) !== -1);
        });

        resultsWrap.classList.add('visible');
        if (!matches.length) {
          resultsMeta.textContent = 'По запросу «' + val.trim() + '» ничего не найдено.';
          resultsList.innerHTML = '';
          return;
        }

        var shown = matches.slice(0, 40);
        resultsMeta.textContent = 'Найдено позиций: ' + matches.length + (matches.length > 40 ? ' (показаны первые 40)' : '');

        var rootPrefix = (document.documentElement && document.documentElement.getAttribute('data-root')) || '../';
        var html = shown.map(function (m) {
          var d = m.raw;
          var cleanUrl = String(d.url || '').replace(/^\//, '');
          var href = rootPrefix + cleanUrl + '?q=' + encodeURIComponent(val.trim()) + '#' + d.seriesSlug;
          return '<li class="global-result-item">' +
            '<a href="' + href + '">' +
              '<div>' +
                '<span class="global-result-primary">' + escapeHtml(d.title) + '</span>' +
                (d.sub ? ' <span class="global-result-sub">— ' + escapeHtml(d.sub) + '</span>' : '') +
              '</div>' +
              '<span class="global-result-cat">' + escapeHtml(d.category) + '</span>' +
            '</a>' +
          '</li>';
        }).join('');
        resultsList.innerHTML = html;
      });
    }

    input.addEventListener('input', function () {
      render(input.value);
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        input.value = '';
        render('');
        input.focus();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        input.value = '';
        render('');
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initCookieBanner();
    initMobileNav();
    initCategoryCatalog();
    initTiledModelCatalog();
    initGlobalSearch();
  });
})();
