/* GitHub Pages has no server.py: answer the front end's /api calls here, and fix the text that assumed one. */
(() => {
  const DISCORD = "https://discord.gg/strivecheats";
  const real = window.fetch.bind(window);
  const json = (o, status = 200) => Promise.resolve(new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } }));
  window.fetch = (url, opts) => {
    if (typeof url !== "string" || !url.startsWith("/api/")) return real(url, opts);
    const path = url.slice(5);
    if (path === "products") return real("data/products.json", { cache: "no-cache" }).then((r) => r.json()).then((products) => json({ products }));
    if (path === "config") return json({ discord_url: DISCORD, youtube_url: "", payment_mode: "manual" });
    if (path === "me") return json({ user: null });
    if (path === "reviews" && !(opts && opts.method)) return real("data/reviews.json", { cache: "no-cache" });
    return json({ error: "Open a ticket in our Discord for this.", code: "static" }, 400);
  };
  const en = (k, v) => { if (I18N[k]) I18N[k] = I18N[k].map(() => v); };   // one wording in every language
  en("hero.badge", "PREMIUM GAMING CHEATS");
  en("rev.sub", "Real reviews from our Discord");
  en("pg.rev.sub", "Reviews from customers in our Discord.");
  en("hero.sub", "HANZO delivers secure, high-performance game cheats with fair pricing and support that responds when you need it.");
  en("foot.blurb", "Premium game cheats backed by responsive support and a community that expects precision.");
  en("why.kicker", "HANZO CHEATS");
  en("why.title.html", "Why Players<br />Choose HANZO");
  en("why.chip3", "FAST DELIVERY");
  en("why.f8d", "Real people in our Discord, from your first question to setup.");
  en("faq.a2", "Cash App or Crypto (Solana), on a secure SellApp checkout.");
  en("faq.a3", "By email, or through a ticket in our Discord. Each product says which.");
  LEGAL.terms = LEGAL.terms.filter(([t]) => t !== "Your account")
    .map(([t, b]) => t === "Who can buy" ? [t, "You must be at least 18, or the age of majority where you live, to buy from HANZO. By placing an order you confirm that you are."]
      : t === "Payments" ? [t, "Prices are set in US dollars; other currencies are shown for convenience only. Payment is taken by Cash App or Solana through SellApp, and an order is complete once payment is confirmed."] : [t, b]);
  LEGAL.privacy = [
    ["What we store", "This website has no accounts. When you buy, your email and order are handled by our payment provider, SellApp, so we can deliver your key."],
    ["Cookies and your browser", "Your cart and currency choice are saved in your own browser and never sent to us. We don't use advertising or tracking cookies."],
    ["Third-party services", "Our pages load fonts from Google Fonts and icons from cdnjs (Cloudflare), so those services see your IP address when you visit."],
    ["Your rights", "To ask about data connected to your Discord ticket, or to have it deleted, open a ticket in our Discord."],
  ];
})();

/* Checkout, the same way the Strive store takes payment: our bot creates a SellApp order (Cash App or Solana).
   If the bot doesn't answer this domain, send the buyer to the product's SellApp page instead. */
window.hanzoCheckout = async (lines, total) => {
  const BOT = "https://plasma-bot-production.up.railway.app";
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  document.getElementById("hzPay")?.remove();
  let direct = false;
  try { direct = (await fetch(BOT + "/api/site", { signal: AbortSignal.timeout(5000) })).ok; } catch {}
  const box = document.createElement("div"); box.id = "hzPay";
  const rows = lines.map((l) => `<li><span>${esc(l.title)} &middot; ${esc(l.plan)} &times; ${l.qty}</span><b>${esc(l.total)}</b>${direct ? "" : `<a class="btn btn-primary" href="${esc(l.url)}" target="_blank" rel="noopener">Pay on SellApp</a>`}</li>`).join("");
  box.innerHTML = `<div class="hz-card"><button type="button" class="hz-x" aria-label="Close">&times;</button><h3>Checkout</h3><ul>${rows}</ul><p class="hz-total"><span>Total</span><b>${esc(total)}</b></p>` +
    (direct ? `<input type="email" id="hzMail" placeholder="Your email (key and receipt go here)" autocomplete="email">
      <div class="hz-m"><label><input type="radio" name="hzm" value="CASHAPP" checked> Cash App</label><label><input type="radio" name="hzm" value="SOL"> Crypto (Solana)</label></div>
      <button type="button" class="btn btn-primary btn-block" id="hzGo">Pay securely</button><p id="hzMsg"></p>`
      : `<p class="hz-note">Pick <b>Cash App</b> or <b>crypto</b> on the next page and choose the same plan. Each product is paid for separately.</p>`) + `</div>`;
  document.body.appendChild(box);
  box.addEventListener("click", (e) => { if (e.target === box || e.target.closest(".hz-x")) box.remove(); });
  box.querySelector("#hzGo")?.addEventListener("click", async (e) => {
    const email = box.querySelector("#hzMail").value.trim(), msg = box.querySelector("#hzMsg");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg.textContent = "Enter a valid email address."; return; }
    e.target.disabled = true; msg.textContent = "Creating your order...";
    try {
      const res = await fetch(BOT + "/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, method: box.querySelector("input[name=hzm]:checked").value, items: lines.map((l) => ({ variant: l.variant, qty: l.qty })) }) });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Checkout failed.");
      location.href = data.url;
    } catch (err) { msg.textContent = err.message + " If this keeps happening, open a ticket in our Discord."; e.target.disabled = false; }
  });
};

/* December: the snow and Santa hat from the original site */
(() => {
  if (new Date().getMonth() !== 11) return;
  const logo = document.querySelector(".topbar .logo");
  if (logo) logo.insertAdjacentHTML("beforeend", '<svg class="hz-hat" viewBox="0 0 24 20" aria-hidden="true"><path d="M3 15C4 7 9 2 15 3c3 .5 5 3 6 7l-3-1-1 6z" fill="#e0243a"/><rect x="2" y="13.5" width="17" height="4" rx="2" fill="#fff"/><circle cx="21" cy="11" r="2.6" fill="#fff"/></svg>');
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas"); c.id = "hzSnow"; document.body.appendChild(c);
  const x = c.getContext("2d"); let W, H, f;
  const size = () => { W = c.width = innerWidth; H = c.height = innerHeight; f = Array.from({ length: Math.min(110, W / 14) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 3, v: .25 + Math.random() * .8, p: Math.random() * 6 })); };
  size(); addEventListener("resize", size);
  (function tick(t) { x.clearRect(0, 0, W, H); x.fillStyle = "rgba(255,255,255,.55)";
    for (const s of f) { s.y += s.v; s.x += Math.sin((t || 0) / 1400 + s.p) * .3; if (s.y > H) { s.y = -5; s.x = Math.random() * W; } x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill(); }
    requestAnimationFrame(tick); })();
})();
