/* Christmas theme: soft snow, red and green lights, snowbank with a snowman. Switches itself off after January 5. */
(() => {
  const now = new Date();
  if (!(now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 5))) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = document.createElement("style");
  css.textContent = `
.hz-snow { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 90; }
.navbar { position: relative; z-index: 1; }   /* below .topbar (z 2) so its dropdowns open over the lights */
.hz-lights { position: absolute; left: 0; top: 100%; margin-top: -2px; pointer-events: none; overflow: visible; }
.hz-tw { animation: hz-twinkle 3.2s ease-in-out infinite; }
.hz-tw.b { animation-delay: -1.6s; }
@keyframes hz-twinkle { 50% { opacity: .45; } }
.footer { position: relative; }
.hz-drift { position: absolute; left: 0; bottom: 100%; width: 100%; height: 22px; margin-bottom: -1px; pointer-events: none; }
.hz-bank { position: relative; height: 64px; margin-top: 6px; pointer-events: none; }
.hz-bank svg.d { position: absolute; left: 0; bottom: 0; width: 100%; height: 100%; }
.hz-man { position: absolute; right: max(24px, 10%); bottom: 18px; height: 165px; filter: drop-shadow(0 6px 10px rgba(0,0,0,.35)); }
@media (max-width: 700px) { .hz-man { height: 100px; right: 12px; } }
@media (prefers-reduced-motion: reduce) { .hz-tw { animation: none; } }`;
  document.head.appendChild(css);

  // string lights: a dark wire in swags with red and green glass bulbs
  const nav = document.querySelector(".navbar") || document.querySelector(".header");
  if (nav) {
    const SPAN = 160, DIP = 13, count = Math.ceil(Math.max(screen.width, innerWidth, 3840) / SPAN);
    const C = [["#ff2a44", "#ff8a98", "#b3001b"], ["#1fd65f", "#8ff0b0", "#0a8a3a"]];
    let wire = "", glow = "", bulbs = "";
    for (let s = 0; s < count; s++) {
      const x = s * SPAN;
      wire += `M${x} 2Q${x + SPAN / 2} ${2 + DIP * 2} ${x + SPAN} 2`;
      [0.2, 0.4, 0.6, 0.8].forEach((t, i) => {
        const n = s * 4 + i, k = n % 2, cls = "hz-tw" + (Math.floor(n / 2) % 2 ? " b" : "");
        const bx = x + SPAN * t, by = 2 + 4 * DIP * t * (1 - t), tilt = (t - 0.5) * -30;
        glow += `<circle class="${cls}" cx="${bx}" cy="${by + 12}" r="15" fill="url(#hz-g${k})"/>`;
        bulbs += `<g class="${cls}" transform="rotate(${tilt} ${bx} ${by})">` +
          `<rect x="${bx - 2.6}" y="${by}" width="5.2" height="5" rx="1" fill="#2d3a2f"/>` +
          `<path d="M${bx} ${by + 4}c4.6 0 6 4.5 6 8.2 0 3.6-3.2 7.3-6 9.3-2.8-2-6-5.7-6-9.3 0-3.7 1.4-8.2 6-8.2z" fill="url(#hz-b${k})"/>` +
          `<ellipse cx="${bx - 2}" cy="${by + 9.5}" rx="1.3" ry="2.6" fill="#fff" opacity=".55"/></g>`;
      });
    }
    const defs = C.map(([c, hi, lo], k) =>
      `<radialGradient id="hz-g${k}"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="hz-b${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${lo}"/></linearGradient>`).join("");
    nav.insertAdjacentHTML("beforeend", `<svg class="hz-lights" width="100%" height="56" aria-hidden="true"><defs>${defs}</defs>${glow}<path d="${wire}" fill="none" stroke="#1f2a22" stroke-width="2"/>${bulbs}</svg>`);
  }

  const footer = document.querySelector(".footer");
  if (footer) {
    footer.insertAdjacentHTML("afterbegin", '<svg class="hz-drift" viewBox="0 0 1440 22" preserveAspectRatio="none" aria-hidden="true"><path fill="#e8edf7" fill-opacity=".9" d="M0 22V15C90 9 150 17 250 13S430 4 540 11s190 7 290 2 180-10 290-3 200 8 320 1v11z"/></svg>');
    // snowbank along the very bottom of the page, with a snowman standing in it
    const man = `<svg class="hz-man" viewBox="0 0 100 150" aria-hidden="true"><defs>
<radialGradient id="hz-sn" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#e6ecf6"/><stop offset="1" stop-color="#b9c4d8"/></radialGradient></defs>
<path d="M26 66L6 52M8 55L2 54M10 57L7 49M74 66L94 50M91 53L98 51M89 54L91 46" stroke="#5a3b24" stroke-width="2.6" stroke-linecap="round" fill="none"/>
<circle cx="50" cy="118" r="30" fill="url(#hz-sn)"/><circle cx="50" cy="72" r="22" fill="url(#hz-sn)"/><circle cx="50" cy="36" r="16" fill="url(#hz-sn)"/>
<path d="M33 50c10 6 24 6 34 0l2 7c-12 6-26 6-38 0z" fill="#d81f33"/><path d="M58 54l6 20 7-2-4-19z" fill="#d81f33"/>
<path d="M40 52.5l-1 6M48 54.5v6M56 54l1 6M65 60l1.6 6" stroke="#1fae55" stroke-width="2.2"/>
<rect x="34" y="17" width="32" height="4" rx="2" fill="#16141c"/><rect x="38" y="0" width="24" height="19" rx="2" fill="#16141c"/><rect x="38" y="12" width="24" height="4" fill="#1fae55"/><circle cx="55" cy="14" r="2.4" fill="#d81f33"/>
<circle cx="44" cy="33" r="2" fill="#16141c"/><circle cx="56" cy="33" r="2" fill="#16141c"/><path d="M50 38l13 3-13 2z" fill="#ff8a1e"/>
<path d="M43 44.5q7 3.5 14 0" stroke="#16141c" stroke-width="1.8" stroke-dasharray=".1 3.4" stroke-linecap="round" fill="none"/>
<circle cx="50" cy="68" r="2.2" fill="#16141c"/><circle cx="50" cy="78" r="2.2" fill="#16141c"/><circle cx="50" cy="106" r="2.4" fill="#16141c"/></svg>`;
    footer.insertAdjacentHTML("beforeend", `<div class="hz-bank" aria-hidden="true">
<svg class="d" viewBox="0 0 1440 64" preserveAspectRatio="none"><path fill="#c9d3e6" fill-opacity=".55" d="M0 64V30C120 14 220 30 360 22S600 6 760 18s260 12 400 0 200-8 280 4v42z"/></svg>
${man}
<svg class="d" viewBox="0 0 1440 64" preserveAspectRatio="none"><path fill="#eef2fa" d="M0 64V40C140 30 260 44 420 38S700 26 860 36s300 10 420 0 120-4 160 2v26z"/></svg></div>`);
    // sit the snowbank on the very bottom edge (the footer has padding under its last row)
    const bank = footer.querySelector(".hz-bank");
    const fit = () => { bank.style.marginBottom = "0px"; const gap = footer.getBoundingClientRect().bottom - bank.getBoundingClientRect().bottom; bank.style.marginBottom = -Math.max(0, gap) + "px"; };
    fit(); addEventListener("resize", fit);
  }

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
