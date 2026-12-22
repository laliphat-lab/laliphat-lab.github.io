(() => {
  'use strict';
  document.documentElement.classList.replace('no-js', 'js');

  const nativeNavigation = {
    current: () => new URL(window.location.href),
    target: (href) => new URL(href, window.location.href),
    href: (url) => url.href,
    replace: (url) => {
      try { history.replaceState(history.state, '', url.href); } catch { /* Local-file viewers can restrict the History API. */ }
    }
  };
  const navigation = window.labNavigation || nativeNavigation;

  function menus() {
    const toggle = document.querySelector('.menu-button');
    const menu = document.querySelector('.main-nav');
    if (!toggle || !menu) return;
    const close = () => {
      toggle.setAttribute('aria-expanded', 'false');
      menu.classList.remove('is-open');
    };
    toggle.addEventListener('click', () => {
      const opening = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(opening));
      menu.classList.toggle('is-open', opening);
    });
    menu.addEventListener('click', close);
    const header = toggle.closest('header');
    header.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !header.contains(event.relatedTarget)) close();
    });
  }

  function gallery() {
    const container = document.querySelector('[data-gallery]');
    if (!container) return;
    const slides = [...container.querySelectorAll('[data-slide]')];
    if (slides.length < 2) return;
    container.querySelector('.gallery-controls').hidden = false;
    const count = container.querySelector('[data-slide-count]');
    const toggle = container.querySelector('[data-slide-toggle]');
    const live = container.querySelector('.gallery-slides');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const delay = Number(container.dataset.interval) || 8000;
    let at = 0, timer = null, playing = !motion.matches, hovering = false;
    const pad = (n) => String(n).padStart(2, '0');
    function show(next) {
      slides[at].hidden = true;
      at = (next + slides.length) % slides.length;
      slides[at].hidden = false;
      if (count) count.textContent = pad(at + 1) + ' / ' + pad(slides.length);
    }
    function stopTimer() { if (timer !== null) clearTimeout(timer); timer = null; }
    function schedule() {
      stopTimer();
      if (!playing || hovering || document.hidden || container.contains(document.activeElement)) return;
      timer = setTimeout(() => { show(at + 1); schedule(); }, delay);
    }
    function updateToggle() {
      if (toggle) {
        toggle.setAttribute('aria-label', playing ? toggle.dataset.pauseLabel : toggle.dataset.playLabel);
        toggle.dataset.playing = String(playing);
      }
      if (live) live.setAttribute('aria-live', playing ? 'off' : 'polite');
      schedule();
    }
    container.addEventListener('click', (event) => {
      const button = event.target.closest('[data-slide-step]');
      if (button) { show(at + Number(button.dataset.slideStep)); schedule(); }
      if (event.target.closest('[data-slide-toggle]')) { playing = !playing; updateToggle(); }
    });
    container.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') { hovering = true; stopTimer(); } });
    container.addEventListener('pointerleave', () => { hovering = false; schedule(); });
    container.addEventListener('focusin', stopTimer);
    container.addEventListener('focusout', () => setTimeout(schedule, 0));
    document.addEventListener('visibilitychange', schedule);
    motion.addEventListener('change', (event) => { if (event.matches) { playing = false; updateToggle(); } });
    updateToggle();
  }

  function archive() {
    const container = document.querySelector('[data-archive]');
    if (!container) return;
    const search = container.querySelector('input[type=search]');
    const buttons = [...container.querySelectorAll('[data-filter]')];
    const rows = [...container.querySelectorAll('[data-record]')].map((element) => ({
      element,
      text: element.textContent.toLocaleLowerCase().replace(/\s+/g, ' ')
    }));
    const count = container.querySelector('[data-result-count]');
    const empty = container.querySelector('.no-results');
    let selected = 'all';

    function apply(save) {
      const terms = search.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
      let visible = 0;
      for (const { element, text } of rows) {
        element.hidden = (selected !== 'all' && element.dataset.type !== selected) ||
          !terms.every((term) => text.includes(term));
        if (!element.hidden) visible++;
      }
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(button.dataset.filter === selected));
      }
      count.textContent = String(visible) + ' ' + (visible === 1 ? count.dataset.one : count.dataset.many);
      empty.hidden = visible !== 0;
      if (!save) return;
      const url = navigation.current();
      for (const [key, value] of [['type', selected === 'all' ? '' : selected], ['q', search.value.trim()]]) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      navigation.replace(url);
    }

    function restore() {
      const params = navigation.current().searchParams;
      const candidate = params.get('type');
      selected = buttons.some((b) => b.dataset.filter === candidate) ? candidate : 'all';
      search.value = params.get('q') || '';
      apply(false);
    }

    search.addEventListener('input', () => apply(true));
    for (const button of buttons) {
      button.addEventListener('click', () => { selected = button.dataset.filter; apply(true); });
    }
    container.querySelector('[data-clear]').addEventListener('click', () => {
      selected = 'all';
      search.value = '';
      apply(true);
      search.focus();
    });
    container.addEventListener('lab:restore', restore);
    container.querySelector('.archive-controls').hidden = false;
    restore();
  }

  function revealAnchor() {
    if (navigation.current().hash === '#credits') {
      const credits = document.getElementById('credits');
      if (credits) credits.open = true;
    }
  }

  function init() {
    menus();
    gallery();
    archive();
    revealAnchor();
  }
  document.addEventListener('click', (event) => {
    const languageLink = event.target.closest('a[data-lang-link]');
    if (languageLink) {
      const current = navigation.current();
      const dest = navigation.target(languageLink.getAttribute('href'));
      dest.search = current.search;
      dest.hash = current.hash;
      languageLink.setAttribute('href', navigation.href(dest));
    }
    const menu = document.querySelector('.main-nav.is-open');
    if (menu && !event.target.closest('header')) {
      menu.classList.remove('is-open');
      document.querySelector('.menu-button')?.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', (event) => {
    const menu = document.querySelector('.main-nav.is-open');
    if (event.key !== 'Escape' || !menu) return;
    menu.classList.remove('is-open');
    const toggle = document.querySelector('.menu-button');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus();
  });
  window.addEventListener('hashchange', revealAnchor);
  window.addEventListener('popstate', () => {
    document.querySelector('[data-archive]')?.dispatchEvent(new Event('lab:restore'));
  });
  if (window.labNavigation) window.labNavigation.initPage = init;
  else init();
})();
