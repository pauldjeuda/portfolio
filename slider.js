(() => {
  const viewer = document.querySelector('[data-carousel-viewer]');
  const viewerImage = viewer.querySelector('[data-viewer-image]');
  const viewerStatus = viewer.querySelector('[data-viewer-status]');
  const viewerClose = viewer.querySelector('[data-viewer-close]');
  const viewerPrevious = viewer.querySelector('[data-viewer-prev]');
  const viewerNext = viewer.querySelector('[data-viewer-next]');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const states = [];
  let activeState = null;
  let viewerOpen = false;

  function syncViewer(state) {
    const slide = state.slides[state.current];
    const image = slide.querySelector('img');
    viewerImage.src = image.dataset.large || image.currentSrc || image.src;
    viewerImage.alt = image.alt;
    viewerStatus.textContent = `${slide.dataset.label} · ${state.current + 1} / ${state.slides.length}`;
    viewer.setAttribute('aria-label', `Capture agrandie : ${slide.dataset.label}`);
  }

  document.querySelectorAll('[data-carousel]').forEach(carousel => {
    const slides = [...carousel.querySelectorAll('[data-slide]')];
    const status = carousel.querySelector('[data-carousel-status]');
    const state = {carousel, slides, status, current: 0, timer: 0, hovered: false, focused: false, visible: true, keyboardOpen: false};

    state.show = index => {
      state.current = (index + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        const active = i === state.current;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', String(!active));
        slide.inert = !active;
      });
      status.textContent = `${slides[state.current].dataset.label} · ${state.current + 1} / ${slides.length}`;
      if (viewerOpen && activeState === state) syncViewer(state);
    };

    state.stop = () => {
      window.clearInterval(state.timer);
      state.timer = 0;
    };

    state.start = () => {
      state.stop();
      if (reduceMotion.matches || state.hovered || state.focused || !state.visible || document.hidden || viewerOpen) return;
      state.timer = window.setInterval(() => state.show(state.current + 1), 2000);
    };

    carousel.querySelectorAll('[data-carousel-prev]').forEach(button => {
      button.addEventListener('click', () => { state.show(state.current - 1); state.start(); });
    });
    carousel.querySelectorAll('[data-carousel-next]').forEach(button => {
      button.addEventListener('click', () => { state.show(state.current + 1); state.start(); });
    });
    carousel.querySelectorAll('[data-carousel-open]').forEach(button => {
      button.addEventListener('click', () => {
        activeState = state;
        state.keyboardOpen = button.matches(':focus-visible');
        viewerOpen = true;
        states.forEach(item => item.stop());
        syncViewer(state);
        viewer.showModal();
        viewerClose.focus();
      });
    });

    carousel.addEventListener('mouseenter', () => { state.hovered = true; state.stop(); });
    carousel.addEventListener('mouseleave', () => { state.hovered = false; state.start(); });
    carousel.addEventListener('focusin', event => {
      if (event.target.matches(':focus-visible')) {
        state.focused = true;
        state.stop();
      }
    });
    carousel.addEventListener('focusout', event => {
      if (!carousel.contains(event.relatedTarget)) {
        state.focused = false;
        state.start();
      }
    });
    carousel.addEventListener('pointerdown', () => { state.focused = false; state.start(); });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        state.visible = entries[0].isIntersecting;
        state.start();
      }, {threshold: 0.2});
      observer.observe(carousel);
    }

    state.show(0);
    state.start();
    states.push(state);
  });

  viewerPrevious.addEventListener('click', () => activeState?.show(activeState.current - 1));
  viewerNext.addEventListener('click', () => activeState?.show(activeState.current + 1));
  viewerClose.addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', event => {
    if (!activeState) return;
    if (event.key === 'ArrowLeft') {
      activeState.show(activeState.current - 1);
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      activeState.show(activeState.current + 1);
      event.preventDefault();
    }
  });
  viewer.addEventListener('close', () => {
    const state = activeState;
    const target = state?.slides[state.current].querySelector('[data-carousel-open]');
    const keepKeyboardFocus = state?.keyboardOpen;
    viewerOpen = false;
    activeState = null;
    states.forEach(item => item.start());
    if (target) {
      target.focus({preventScroll: true});
      if (!keepKeyboardFocus) target.blur();
    }
  });
  document.addEventListener('visibilitychange', () => states.forEach(state => state.start()));
  reduceMotion.addEventListener?.('change', () => states.forEach(state => state.start()));
})();