// Finite compositor animations. Native wheel and touch scrolling stay independent.
export function mount(host) {
  const root = host.shadowRoot;
  const frame = root.querySelector(".frame");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches || !frame.animate || host.getBoundingClientRect().bottom <= 0) return;
  const animations = [];
  function play(el, frames, duration, delay) {
    animations.push(el.animate(frames, {
      duration, delay, easing:"cubic-bezier(.22,.68,.32,1)", fill:"backwards"
    }));
  }
  const signal = root.querySelector(".signal");
  for (let i=0;i<3;i++) {
    const ring = document.createElement("i");
    ring.style.cssText = "position:absolute;inset:50% auto auto 50%;translate:-50% -50%;width:30vmin;height:30vmin;border:1px solid #8affed;border-radius:50%;opacity:0";
    signal.append(ring);
    play(ring,[{transform:"scale(.06)",opacity:1},{transform:"scale(1)",opacity:0}],2100,i*400);
  }
  function stop() {
    animations.forEach(animation => animation.cancel());
    reduce.removeEventListener("change", stop);
  }
  reduce.addEventListener("change", stop);
  Promise.allSettled(animations.map(a => a.finished)).then(stop);
  return stop;
}
