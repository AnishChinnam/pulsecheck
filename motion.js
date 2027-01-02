(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const ease = "cubic-bezier(.22,.68,.32,1)";
  const running = new WeakMap();
  function enter(el, x = 0, y = 4) {
    if (!el || reduced.matches || document.hidden) return;
    const prev = running.get(el);
    const style = getComputedStyle(el);
    const from =
      prev?.playState === "running"
        ? { translate: style.translate, opacity: style.opacity }
        : { translate: x + "px " + y + "px", opacity: 0.62 };
    prev?.cancel();
    running.set(
      el,
      el.animate([from, { translate: "0px 0px", opacity: 1 }], {
        duration: 180,
        easing: ease,
      }),
    );
  }
  const desktop = matchMedia(
    "(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
  );
  document.addEventListener("pointerover", (e) => {
    if (!desktop.matches || e.pointerType !== "mouse") return;
    const btn = e
      .composedPath()
      .find((n) => n.matches?.(".poster .edge a, .actions button"));
    if (
      !btn ||
      btn.contains(e.relatedTarget) ||
      !(
        btn.matches(".poster .edge a") ||
        btn.getRootNode().host?.matches("project-cover")
      )
    )
      return;
    const rect = btn.getBoundingClientRect();
    function move(event) {
      if (!desktop.matches || event.buttons) return reset();
      const dx = event.clientX - rect.left - rect.width / 2,
        dy = event.clientY - rect.top - rect.height / 2;
      const strength = Math.min(0.1, 5.9 / Math.hypot(dx, dy));
      btn.style.translate = dx * strength + "px " + dy * strength + "px";
    }
    function reset() {
      btn.style.removeProperty("translate");
    }
    btn.addEventListener("pointermove", move);
    btn.addEventListener(
      "pointerleave",
      () => {
        reset();
        btn.removeEventListener("pointermove", move);
      },
      { once: true },
    );
  });
  function watchTotal(el) {
    if (!el) return;
    let last = el.textContent.trim(),
      frame;
    el.style.fontVariantNumeric = "tabular-nums";
    const observer = new MutationObserver(() => {
      const value = el.textContent.trim();
      if (last === value) return;
      const before = last;
      last = value;
      const parse = (s) => Number(s.replace(/[,%]/g, ""));
      cancelAnimationFrame(frame);
      if (
        reduced.matches ||
        document.hidden ||
        !/^[\d.,]+%?$/.test(before) ||
        !/^[\d.,]+%?$/.test(value)
      )
        return;
      const a = parse(before),
        b = parse(value);
      if (!Number.isFinite(a + b) || a === b) return;
      const percent = value.endsWith("%"),
        precision = (value.match(/\.(\d+)/)?.[1] || "").length;
      const format = new Intl.NumberFormat("en-US", {
        minimumFractionDigits: precision,
        maximumFractionDigits: precision,
        useGrouping: value.includes(","),
      });
      const start = performance.now();
      function draw(now) {
        const t = reduced.matches
          ? 1
          : Math.min(1, Math.max(0, (now - start) / 220));
        observer.disconnect();
        el.textContent =
          t === 1
            ? value
            : format.format(a + (b - a) * (1 - (1 - t) ** 3)) +
              (percent ? "%" : "");
        observer.observe(el, { childList: true });
        if (t < 1) frame = requestAnimationFrame(draw);
      }
      frame = requestAnimationFrame(draw);
      enter(el, 0, b > a ? 4 : -4);
    });
    observer.observe(el, { childList: true });
  }
  function glide(container, row, key, controls) {
    const list = document.querySelector(container);
    if (!list) return;
    const entries = () =>
      Array.from(list.querySelectorAll(row), (el) => [key(el), el]);
    function filter() {
      if (reduced.matches) return;
      const before = new Map(
        entries().map(([id, el]) => [id, el.getBoundingClientRect().top]),
      );
      queueMicrotask(() =>
        requestAnimationFrame(() => {
          if (reduced.matches) return;
          const moves = entries().map(([id, el]) => [
            el,
            before.has(id)
              ? before.get(id) - el.getBoundingClientRect().top
              : 6,
          ]);
          for (const [el, dy] of moves)
            if (Math.abs(dy) > 0.5) enter(el, 0, dy);
        }),
      );
    }
    document
      .querySelectorAll(controls)
      .forEach((el) =>
        el.addEventListener(
          el.tagName === "SELECT" ? "change" : "input",
          filter,
          true,
        ),
      );
  }
  document.addEventListener(
    "click",
    (e) => {
      const trigger = e.target.closest("[data-inspect],[data-job]");
      if (!trigger || reduced.matches) return;
      const box = trigger.getBoundingClientRect();
      const dialog = document.querySelector("#monitor-dialog,#detail-dialog");
      if (dialog)
        dialog.style.setProperty(
          "--origin",
          Math.round((100 * (box.left + box.width / 2)) / innerWidth) +
            "% " +
            Math.round((100 * (box.top + box.height / 2)) / innerHeight) +
            "%",
        );
    },
    true,
  );

  document
    .querySelectorAll("#total,#open,#samples,#success")
    .forEach(watchTotal);
  glide(
    "#monitors",
    ".service-track",
    (el) => el.querySelector("[data-inspect]")?.dataset.inspect,
    "#monitor-search,#state-filter",
  );
})();

// Scroll the cover's strands into a narrow beam as the workspace enters.
(() => {
  function mount() {
    const cover = document.querySelector('project-cover, .poster');
    if (!cover) return;
    if (cover.localName === 'project-cover' && !cover.shadowRoot) {
      customElements.whenDefined('project-cover').then(() => { if (cover.shadowRoot) mount(); });
      return;
    }
    const root = cover.shadowRoot || cover;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const art = root.querySelector('.frame, .poster img, img');
    const smooth = x => {
      const t = Math.min(1, Math.max(0, x));
      return t * t * (3 - 2 * t);
    };
    if (!window.ViewTimeline || !CSS.supports('animation-range: exit 0% exit 100%')) return;

    // Rasterize only on size changes. Native scroll timelines move the finished layer.
    const resize = new ResizeObserver(([entry]) => {
      const {width, height} = entry.contentRect;
      if (!width || !height || reduced.matches) return;
      const progress = .48;
      const rise = 1, fade = 1;
      const ratio = Math.min(devicePixelRatio, 1.25, 1440 / width);
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      const count = width < 600 ? 32 : 64;
      const ink = ctx.createLinearGradient(0, 0, w, 0);
      ink.addColorStop(0, '#63ffe0');
      ink.addColorStop(.5, '#fff9e8');
      ink.addColorStop(1, '#63ffe0');
      ctx.strokeStyle = ink;
      ctx.fillStyle = ink;
      for (let i = 0; i < count; i++) {
        const lane = 2 * i / (count - 1) - 1;
        const end = 1 - .055 * Math.sin(i * 17) ** 2;
        ctx.globalAlpha = rise * fade * (.2 + .5 * (i % 7) / 6);
        ctx.lineWidth = ratio * (i % 6 ? .75 : 1.6);
        ctx.beginPath();
        let y;
        for (let j = 0; j <= 96; j++) {
          const x = j / 96 * end;
          const delta = x - .25 - progress * .65;
          const strand = lane * .23 + Math.sin(delta * 68) * Math.exp(-130 * delta * delta) * .92;
          y = h * (.42 + .4 * progress + .16 * strand * fade);
          ctx.lineTo(w * x, y);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * end, y, ratio * (i % 7 ? 1.6 : 3), 0, 2 * Math.PI);
        ctx.fill();
      }
    });
    const animations = [];
    function sync() {
      resize.disconnect();
      animations.splice(0).forEach(animation => animation.cancel());
      canvas.remove();
      if (reduced.matches) return;
      const timeline = new ViewTimeline({subject: cover});
      const timing = {timeline, rangeStart: 'exit 0%', rangeEnd: 'exit 90%', fill: 'both'};
      canvas.style.opacity = '0';
      root.append(canvas);
      resize.observe(cover);
      animations.push(canvas.animate([
        {opacity: 0, transform: 'translate3d(-18%, -12%, 0) scaleY(.65)'},
        {opacity: .9, transform: 'translate3d(0, 0, 0) scaleY(1)', offset: .45},
        {opacity: 0, transform: 'translate3d(12%, 27%, 0) scaleY(.48)'}
      ], timing));
      if (art) animations.push(art.animate([{scale: '1'}, {scale: '1.11'}], timing));
    }
    reduced.addEventListener('change', sync);
    sync();
  }
  if (document.readyState !== 'complete' && !document.querySelector('project-cover, .poster')) document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
