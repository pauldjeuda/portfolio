(() => {
  document.querySelectorAll('[data-sdn-slider]').forEach(carousel => {
    const slides = [...carousel.querySelectorAll('[data-sdn-slide]')];
    const status = carousel.querySelector('[data-sdn-status]');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0;
    let timer = 0;
    let hovered = false;
    let focused = false;
    let visible = true;

    function show(index) {
      current = (index + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        const active = i === current;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', String(!active));
        slide.inert = !active;
      });
      status.textContent = `${slides[current].dataset.label} · ${current + 1} / ${slides.length}`;
    }

    function stop() {
      window.clearInterval(timer);
      timer = 0;
    }

    function start() {
      stop();
      if (reduceMotion.matches || hovered || focused || !visible || document.hidden) return;
      timer = window.setInterval(() => show(current + 1), 2000);
    }

    carousel.querySelector('[data-sdn-prev]').addEventListener('click', () => {
      show(current - 1);
      start();
    });
    carousel.querySelector('[data-sdn-next]').addEventListener('click', () => {
      show(current + 1);
      start();
    });

    carousel.addEventListener('mouseenter', () => { hovered = true; stop(); });
    carousel.addEventListener('mouseleave', () => { hovered = false; start(); });
    carousel.addEventListener('focusin', () => { focused = true; stop(); });
    carousel.addEventListener('focusout', event => {
      if (!carousel.contains(event.relatedTarget)) {
        focused = false;
        start();
      }
    });
    document.addEventListener('visibilitychange', start);
    reduceMotion.addEventListener?.('change', start);

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
        start();
      }, {threshold: 0.2});
      observer.observe(carousel);
    }

    show(0);
    start();
  });
})();