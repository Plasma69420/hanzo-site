/* Christmas theme: soft snow, warm fairy lights, holiday logo, snowdrift. Switches itself off after January 5. */
(() => {
  const now = new Date();
  if (!(now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 5))) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = document.createElement("style");
  css.textContent = `
.hz-snow { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 90; }
.navbar { position: relative; z-index: 40; }
.hz-lights { position: absolute; left: 0; top: 100%; margin-top: -1px; pointer-events: none; overflow: visible; }
.hz-glow { animation: hz-shimmer 4s ease-in-out infinite; }
@keyframes hz-shimmer { 50% { opacity: .35; } }
.topbar .logo img, .logo img { height: 43px; width: auto; }
.logo img.footer-logo { height: 53px; }
.footer { position: relative; }
.hz-drift { position: absolute; left: 0; bottom: 100%; width: 100%; height: 22px; margin-bottom: -1px; pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .hz-glow { animation: none; } }`;
  document.head.appendChild(css);

  // fairy lights: a thin wire in shallow swags with small warm-white bulbs hanging on it
  const nav = document.querySelector(".navbar") || document.querySelector(".header");
  if (nav) {
    const SPAN = 180, DIP = 11, count = Math.ceil(Math.max(screen.width, innerWidth) / SPAN);
    let wire = "", bulbs = "";
    for (let s = 0; s < count; s++) {
      const x = s * SPAN;
      wire += `M${x} 1Q${x + SPAN / 2} ${1 + DIP * 2} ${x + SPAN} 1`;
      [0.14, 0.32, 0.5, 0.68, 0.86].forEach((t, i) => {
        const bx = x + SPAN * t, by = 1 + 4 * DIP * t * (1 - t);
        bulbs += `<circle class="hz-glow" style="animation-delay:${-((s * 5 + i) % 7) * 0.57}s" cx="${bx}" cy="${by + 5}" r="9" fill="url(#hz-warm)"/>` +
          `<rect x="${bx - 1}" y="${by}" width="2" height="3" fill="#6b6478"/><ellipse cx="${bx}" cy="${by + 5.4}" rx="2.1" ry="2.9" fill="#ffe9bd"/>`;
      });
    }
    nav.insertAdjacentHTML("beforeend", `<svg class="hz-lights" width="100%" height="32" aria-hidden="true"><defs><radialGradient id="hz-warm"><stop offset="0" stop-color="#ffd592" stop-opacity=".75"/><stop offset="1" stop-color="#ffd592" stop-opacity="0"/></radialGradient></defs><path d="${wire}" fill="none" stroke="#4a4357" stroke-width="1"/>${bulbs}</svg>`);
  }

  // the holiday version of the logo, with the hat drawn onto the H
  document.querySelectorAll(".logo img").forEach(img => { img.src = "assets/img/logo-xmas.svg"; });

  const footer = document.querySelector(".footer");
  if (footer) footer.insertAdjacentHTML("afterbegin", '<svg class="hz-drift" viewBox="0 0 1440 22" preserveAspectRatio="none" aria-hidden="true"><path fill="#e8edf7" fill-opacity=".9" d="M0 22V15C90 9 150 17 250 13S430 4 540 11s190 7 290 2 180-10 290-3 200 8 320 1v11z"/></svg>');

  if (calm) return;
  const cv = document.createElement("canvas"), ctx = cv.getContext("2d");
  cv.className = "hz-snow"; cv.setAttribute("aria-hidden", "true");
  document.body.appendChild(cv);
  // one soft-edged flake, drawn at different sizes to give depth
  const dot = document.createElement("canvas"); dot.width = dot.height = 32;
  const d = dot.getContext("2d"), g = d.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(240,245,255,1)"); g.addColorStop(0.45, "rgba(240,245,255,.8)"); g.addColorStop(1, "rgba(240,245,255,0)");
  d.fillStyle = g; d.fillRect(0, 0, 32, 32);
  let w, h;
  const size = () => {
    const k = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight; cv.width = w * k; cv.height = h * k; ctx.setTransform(k, 0, 0, k, 0, 0);
  };
  size(); addEventListener("resize", size);
  const flakes = Array.from({ length: innerWidth < 700 ? 22 : 55 }, () => {
    const z = Math.random();   // 0 = far, 1 = near
    return { x: Math.random() * w, y: Math.random() * h, r: 2 + z * z * 5, s: 12 + z * 30, a: 0.18 + z * 0.4, p: Math.random() * 6.3 };
  });
  let last = performance.now();
  const frame = t => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.s * dt; f.p += dt * 0.7; f.x += Math.sin(f.p) * 9 * dt;
      if (f.y > h + 8) { f.y = -8; f.x = Math.random() * w; }
      ctx.globalAlpha = f.a;
      ctx.drawImage(dot, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
