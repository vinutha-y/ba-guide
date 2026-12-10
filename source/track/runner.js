/* Runner: a tiny GPU-chip creature that rides the top edge of a progress bar. */
(function () {
  const CSS = `
.rn-root{position:absolute;bottom:100%;left:0;width:30px;height:34px;transform:translateX(-50%);pointer-events:none;z-index:2;transition:left .9s cubic-bezier(.3,.7,.2,1);--rn-c:#EFE4D2;--rn-eye:#241709}
.rn-svg{display:block;width:30px;height:34px;overflow:visible;transform-origin:50% 100%}
.rn-leg,.rn-shell{fill:var(--rn-c)}
.rn-la{transform-origin:10.5px 23px}
.rn-lb{transform-origin:19.5px 23px}
.rn-ant{stroke:var(--rn-c);stroke-width:1.6;stroke-linecap:round}
.rn-spark{fill:#C8792C;filter:drop-shadow(0 0 3px #C8792C)}
.rn-eyes circle{fill:var(--rn-eye)}
.rn-spk{fill:#C8792C;opacity:0;transform-box:fill-box;transform-origin:center}
.rn-dust{position:absolute;left:-7px;bottom:3px;width:8px;height:8px;border-radius:50%;background:#9C8A70;opacity:0}
.rn-root[data-s=run] .rn-body{animation:rn-bob .25s ease-in-out infinite alternate}
.rn-root[data-s=run] .rn-la{animation:rn-leg .5s steps(1,end) infinite}
.rn-root[data-s=run] .rn-lb{animation:rn-leg .5s steps(1,end) -.25s infinite}
.rn-root[data-s=run] .rn-dust{animation:rn-puff 1s ease-out infinite}
.rn-root[data-s=idle] .rn-shell{animation:rn-breathe 3.2s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.rn-root[data-s=idle] .rn-eyes{animation:rn-blink 4.6s infinite;transform-box:fill-box;transform-origin:center}
.rn-root[data-s=cel] .rn-svg{animation:rn-jump .8s ease-out infinite}
.rn-root[data-s=cel] .rn-spk{animation:rn-twinkle 1s ease-in-out infinite}
.rn-root[data-s=cel] .rn-spk2{animation-delay:-.5s}
@keyframes rn-bob{to{transform:translateY(-1.5px)}}
@keyframes rn-leg{0%{transform:rotate(-28deg)}25%{transform:rotate(0)}50%{transform:rotate(28deg)}75%{transform:rotate(0)}100%{transform:rotate(-28deg)}}
@keyframes rn-puff{0%{opacity:.7;transform:scale(.3)}60%{opacity:0;transform:translate(-10px,-2px) scale(1.7)}100%{opacity:0;transform:scale(.3)}}
@keyframes rn-breathe{50%{transform:scaleY(1.04)}}
@keyframes rn-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes rn-jump{0%,100%{transform:translateY(0)}40%{transform:translateY(-14px)}}
@keyframes rn-twinkle{0%,100%{opacity:0;transform:scale(0)}50%{opacity:1;transform:scale(1)}}
@media (prefers-reduced-motion:reduce){
.rn-root *{animation:none!important}
.rn-dust{display:none}
.rn-root[data-s=cel] .rn-spk{opacity:1;transform:none}
}`;
  const SPK = 'M0-3L.8-.8 3 0 .8.8 0 3-.8.8-3 0-.8-.8Z';
  const SVG = `<svg class="rn-svg" viewBox="0 0 30 34" aria-hidden="true">
<g><rect class="rn-leg rn-la" x="9" y="23" width="3" height="11" rx="1.5"/><rect class="rn-leg rn-lb" x="18" y="23" width="3" height="11" rx="1.5"/></g>
<g class="rn-body"><line class="rn-ant" x1="15" y1="8" x2="15" y2="4"/><circle class="rn-spark" cx="15" cy="3" r="2"/>
<rect class="rn-shell" x="4" y="8" width="22" height="17" rx="6"/>
<g class="rn-eyes"><circle cx="11.5" cy="16" r="2"/><circle cx="18.5" cy="16" r="2"/></g></g>
<g transform="translate(2 7)"><path class="rn-spk" d="${SPK}"/></g>
<g transform="translate(28 9)"><path class="rn-spk rn-spk2" d="${SPK}"/></g>
</svg><i class="rn-dust"></i>`;

  function injectCss() {
    if (document.getElementById('runner-css')) return;
    const s = document.createElement('style');
    s.id = 'runner-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function mount(barEl) {
    injectCss();
    if (getComputedStyle(barEl).position === 'static') barEl.style.position = 'relative';
    const root = document.createElement('div');
    root.className = 'rn-root';
    root.dataset.s = 'idle';
    root.innerHTML = SVG;
    barEl.appendChild(root);

    let p = 0;
    const HALF = 15;
    // Feet sit on the bar's top edge (root bottom:100%); x follows the fill's leading edge, clamped inside the bar.
    function place(animate) {
      const W = barEl.clientWidth;
      const x = Math.min(Math.max(p * W, HALF), Math.max(HALF, W - HALF));
      if (!animate) root.style.transition = 'none';
      root.style.left = x + 'px';
      if (!animate) {
        void root.offsetWidth;
        root.style.transition = '';
      }
    }
    place(false);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => place(false)) : null;
    if (ro) ro.observe(barEl);

    return {
      set(progress, running) {
        p = Math.min(1, Math.max(0, Number(progress) || 0));
        root.dataset.s = p >= 1 ? 'cel' : running ? 'run' : 'idle';
        place(true);
      },
      color(hex) {
        let h = String(hex).trim();
        if (/^#[\da-f]{3}$/i.test(h)) h = '#' + h.slice(1).replace(/./g, '$&$&');
        if (!/^#[\da-f]{6}$/i.test(h)) return;
        const n = parseInt(h.slice(1), 16);
        const lum = (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255;
        root.style.setProperty('--rn-c', h);
        root.style.setProperty('--rn-eye', lum > 0.6 ? '#241709' : '#EFE4D2');
      },
      destroy() {
        if (ro) ro.disconnect();
        root.remove();
      }
    };
  }

  window.Runner = { mount };
})();
