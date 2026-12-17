/* GitHub Pages has no server.py: answer the front end's /api calls here, and fix the text that assumed one. */
(() => {
  const DISCORD = "https://discord.gg/hanzocheats";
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
    ["What we store", "You can buy without an account. If you log in with Discord, your Discord name, avatar and email are kept in your browser only, and used to show the orders bought with that email. Payments and orders are handled by our payment provider, SellApp, so we can deliver your key."],
    ["Cookies and your browser", "Your cart and currency choice are saved in your own browser and never sent to us. We don't use advertising or tracking cookies."],
    ["Third-party services", "Our pages load fonts from Google Fonts and icons from cdnjs (Cloudflare), so those services see your IP address when you visit."],
    ["Your rights", "To ask about data connected to your Discord ticket, or to have it deleted, open a ticket in our Discord."],
  ];
})();

/* Checkout: our bot creates a SellApp order (Cash App or Solana).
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


/* Terms, privacy and refunds */
LEGAL.terms = [["Who we are", "These Terms govern every purchase and all use of hanzocheats.org, our Discord server and the software and licenses we sell (the “Products”). The seller is Hanzo Cheats (“Hanzo Cheats”, “we”, “us”). You can reach us by opening a ticket in our Discord server. By placing an order, logging in or opening a ticket you accept these Terms."], ["Eligibility", "You must be old enough to enter a binding contract where you live. Accounts and licenses are personal: they may not be shared, sold or transferred."], ["Products", "We sell software licenses (license keys) for game software and related tools, such as cheats and HWID spoofers. Each Product page states the game, the plans and the duration of each plan (for example 1 day, 1 week, 1 month or lifetime, depending on the Product). Prices are shown in US dollars.\nFeatures, plans, prices and availability may change at any time. The price shown at checkout is the price of your order."], ["Orders and payment", "• An order is placed when you complete checkout. Checkout and payment are handled by our store provider, SellApp (sell.app).\n• We accept the payment methods shown at checkout, currently Cash App and Solana (SOL). Processor rules and fees apply.\n• Your key is only delivered once the payment is confirmed. An unpaid or expired order is not fulfilled.\n• We do not receive or store your card number, wallet seed phrase or private keys.\n• Payments sent outside the checkout, to a wrong address or on a wrong network cannot be matched to an order and cannot be recovered by us."], ["Delivery", "After the payment is confirmed your license key is shown on the confirmation page and sent to the email address you entered at checkout, normally within minutes. Keys are not stored in your website account, so keep that email. If you did not receive your key, open a Delivery ticket in our Discord server with your order number.\nAfter your first purchase you can claim the Customer role in our Discord with your order number."], ["Licenses", "• A license key gives you a personal, non-exclusive, non-transferable right to use the Product for the duration of your plan.\n• The duration starts when the key is first activated, and a key is locked to the first device (HWID) that activates it.\n• Keys may not be shared, resold, published or used on more than one device. Sharing a key voids the license without refund.\n• We may revoke a license if we detect fraud, abuse or a breach of these Terms."], ["Acceptable use", "You agree not to:\n• reverse-engineer, decompile, modify, repackage, leak, crack or redistribute any Product or loader file;\n• share your key, login details or loader files with anyone else;\n• attempt to bypass or interfere with license authentication, the website or our API;\n• abuse, harass or deceive our staff or support system;\n• resell keys or Products without our written permission.\nA breach can lead to immediate termination of your licenses and access."], ["Third-party games and risk", "Our Products are used together with third-party games and platforms that we do not control. Using them may violate those platforms’ rules and can result in warnings, restrictions or bans of your game account, your hardware, or both, as well as stat resets and other penalties.\nWe work to keep our Products undetected, but no cheat or modification is ever risk-free and we do not guarantee that a Product is or will remain undetected. The status shown on the Product page and on our status page is our current information, not a promise. You use the Products entirely at your own risk and Hanzo Cheats is not liable for any penalty issued by a game developer, platform or anti-cheat system."], ["Availability and updates", "Products can go offline at any time for updates, maintenance or because of changes by third parties. We may modify, update or discontinue a Product at any time. We post status changes on our status page and in our Discord server. Downtime does not entitle you to compensation or a refund."], ["Support", "Support is provided through tickets in our Discord server for customers with an order. We aim to reply quickly, but we do not guarantee that support is available at all times or that every request can be solved."], ["Refunds", "All sales are final. Please read our Refund Policy before you buy."], ["Chargebacks and fraud", "Fraud, payment disputes and chargebacks result in:\n• immediate termination of all licenses;\n• blacklisting from all Hanzo Cheats services;\n• removal from future giveaways and promotions.\nWe reserve the right to pursue claims for damages caused by fraudulent purchases. If something is wrong with an order, contact us first. Almost every problem is solved in a ticket."], ["Intellectual property", "The Products, software, branding, text and images on this site belong to Hanzo Cheats or its licensors and are protected by law. Nothing in these Terms transfers ownership to you. Game names, logos and trademarks belong to their respective owners. Hanzo Cheats is not affiliated with, endorsed by or sponsored by any game publisher or developer."], ["Termination", "You may stop using our services at any time. We may suspend or terminate your access or licenses, with or without notice, for a breach of these Terms, fraud, chargebacks, abuse of staff, or where required by law. Plans that were already paid are not refunded after a termination for cause."], ["Warranty and liability", "Products and services are provided “as is” and “as available”, without warranties of any kind, including fitness for a particular purpose, uninterrupted availability or non-detection. To the extent permitted by law, Hanzo Cheats is not liable for indirect or consequential loss, lost data, lost profits, or the loss of accounts, bans and restrictions on third-party platforms. Our total liability for any claim is limited to the amount you paid for the order the claim relates to."], ["Privacy", "How we handle personal data is described in our Privacy Policy. We do not sell your personal data."], ["Changes", "We may update these Terms. The current version is always published on this page with its effective date, and continued use of our services after a change means you accept the updated Terms."], ["Contact", "Questions about these Terms can be sent in a ticket in our Discord server."]];
LEGAL.privacy = [["Who is responsible", "Hanzo Cheats (“Hanzo Cheats”, “we”, “us”) operates hanzocheats.org, our Discord bot and our API. For any privacy question, open a ticket in our Discord server. This policy is part of our Terms of Service."], ["What we collect", "• Account: Discord user ID, username, display name, avatar, email address and whether it is verified\n• Orders: Order number, Product, plan, quantity, price, payment method, order status and the email entered at checkout\n• Payments: Payment status and amount. Card and wallet details are handled by the payment providers, not by us\n• Licenses: License key, activation time, expiry and a device identifier (HWID) once the key is activated\n• Support: Ticket messages and attachments, order numbers and role claims in our Discord server\n• Reviews: Your /vouch message, star rating, Discord username, avatar and date. Reviews are shown publicly on our reviews page\n• Technical: IP address and request data, processed by our hosting and API providers for security and rate limiting"], ["Why we use it", "• Processing orders and delivering keys: Order data, email, payment status\n• License verification and preventing key sharing: License key, activation time, device identifier\n• Customer support and role claims: Ticket messages, order numbers, Discord account\n• Fraud, chargeback and abuse prevention: Order, payment and technical data\n• Displaying customer reviews: Review text, rating, Discord name and avatar\n• Keeping the site and API secure: IP address and request data\nWe do not sell personal data and we do not run advertising or third-party tracking on this site."], ["Who receives your data", "We only share data with the services we need to run the store:\n• Discord: login, our server, tickets and the bot run on Discord and are subject to Discord’s own privacy policy.\n• SellApp (sell.app): checkout, orders and key delivery, together with the payment providers it uses (Cash App and the Solana network).\n• Hosting: the website is hosted on GitHub Pages and our bot and API on Railway.\n• Public blockchain: Solana payments are recorded on a public ledger that we cannot edit or delete.\n• Authorities: where we are legally required to disclose information, or to protect Hanzo Cheats and others from fraud or abuse."], ["Browser storage and cookies", "When you open a page, your browser also loads fonts from Google Fonts and Fontshare, which receive your IP address as part of that request. Logging in sends you to Discord’s own login page."], ["Retention", "We keep order records (email, Product, status) as long as needed for support, fraud prevention and license history. License records are kept for the life of the license and as long afterwards as needed to prevent abuse. Support tickets stay in our Discord server until they are deleted. Reviews stay on the reviews page until you ask us to remove them."], ["Your choices", "You can ask us in a ticket what data we hold about you, to correct it, or to delete your support messages, reviews and account data. We may keep what we must keep for fraud prevention, license history or legal reasons. Deleting a record does not refund a purchase, and delivered digital goods cannot be taken back.\nYou can also remove Hanzo Cheats’s access to your Discord account at any time in Discord under Settings, Authorized Apps."], ["Age", "Our services are not directed at children under 13 and we do not knowingly collect personal data from them. If you believe a child has given us data, tell us in a ticket and we will delete it."], ["Changes", "We update this policy when our services or the law change. The current version is always on this page with its effective date."]];
LEGAL.refund = [["Digital products are final", "All Products are digital and delivered right after payment. Once a license key has been delivered, the sale is final. There is no refund for a change of mind, for buying the wrong Product or duration, or for not using the Product."], ["When we will fix an order", "• Payment confirmed but your key was not delivered: We check the order and deliver your key\n• Key is invalid or will not activate when delivered: We replace the key with a working one\n• Key was delivered to the wrong email because of a typo at checkout: We verify the order and re-send the key to the right address\nStaff look at every case individually, based on the order, the key and the license records. Decisions are final."], ["Not covered", "• Bans, suspensions or restrictions on your game accounts, hardware or any third-party platform. Using the Products is at your own risk (see section 8 of our Terms of Service).\n• Maintenance, updates, downtime or a Product being temporarily detected or offline.\n• Compatibility with your hardware, operating system, antivirus or other software.\n• Keys that were shared, resold, leaked, or used in breach of the Terms.\n• Lost keys, when the delivery email was received. Check your inbox and spam folder first.\n• Sales, discount codes or price changes that happened after your purchase.\n• Payments sent outside the checkout, to a wrong address, on a wrong network or in a wrong amount."], ["Crypto payments", "Solana payments are final on the blockchain and we cannot reverse them. Only the amount shown at checkout, sent to the address shown at checkout, can be matched to an order."], ["Chargebacks and disputes", "Opening a dispute or chargeback before contacting support is treated as fraud: all licenses are revoked and you are blacklisted from our services. Contact us first. Almost every problem is solved in a ticket."], ["How to get help with an order", "• Open a ticket in our Discord server as soon as you notice the problem.\n• Include your order number, your key and what happened. Screenshots and error messages help.\n• Staff review the order and reply in the ticket."]];

/* Punch's story */
(() => {
  const box = document.getElementById("hzStory"); if (!box) return;
  document.getElementById("hzStoryOpen").addEventListener("click", () => box.showModal());
  document.getElementById("hzStoryClose").addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
})();

/* Discord login: Discord's own sign-in page, then back to /login with a token that only lives in this browser */
(() => {
  const CLIENT = "1558554710384844972", BOT = "https://plasma-bot-production.up.railway.app", KEY = "hanzo_auth";
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
  const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || "null"); if (a && a.exp > Date.now() && a.user) return a; } catch { } return null; };
  const drop = () => { try { localStorage.removeItem(KEY); } catch { } };
  const avatar = (u) => u.avatar
    ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${String(u.avatar).startsWith("a_") ? "gif" : "png"}?size=128`
    : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png`;
  const asUser = (a) => a && { id: a.user.id, username: a.user.global_name || a.user.username, handle: a.user.username, email: a.user.email || "", avatar: avatar(a.user), discord: true };
  window.HzAuth = {
    error: "",
    loginUrl(next) {
      const state = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now();
      try { sessionStorage.setItem("hanzo_state", state); next ? sessionStorage.setItem("hanzo_next", next) : sessionStorage.removeItem("hanzo_next"); } catch { }
      return "https://discord.com/oauth2/authorize?response_type=token&client_id=" + CLIENT + "&scope=" + encodeURIComponent("identify email") +
        "&state=" + encodeURIComponent(state) + "&redirect_uri=" + encodeURIComponent(location.origin + "/login");
    },
  };
  // Discord sends people back to /login#access_token=...; take it out of the address bar before anything else reads it
  const h = new URLSearchParams(location.hash.slice(1)), q = new URLSearchParams(location.search);
  let pending = null;
  if (h.get("access_token")) {
    let ok = false;
    try { ok = !!h.get("state") && h.get("state") === sessionStorage.getItem("hanzo_state"); sessionStorage.removeItem("hanzo_state"); } catch { }
    if (ok) pending = { token: h.get("access_token"), exp: Date.now() + Math.max(60, +h.get("expires_in") || 604800) * 1000 - 60000 };
    else HzAuth.error = "Login check failed. Please try again.";
    history.replaceState(null, "", location.pathname);
  } else if (q.get("error")) {
    HzAuth.error = q.get("error") === "access_denied" ? "Login was cancelled." : "Discord returned an error. Please try again.";
    history.replaceState(null, "", location.pathname);
  }
  const inner = window.fetch;
  const signIn = async () => {
    if (!pending) return;
    const p = pending; pending = null;
    try {
      const r = await inner("https://discord.com/api/v10/users/@me", { headers: { Authorization: "Bearer " + p.token } });
      if (!r.ok) throw 0;
      localStorage.setItem(KEY, JSON.stringify({ ...p, user: await r.json() }));
      let nx = null; try { nx = sessionStorage.getItem("hanzo_next"); sessionStorage.removeItem("hanzo_next"); } catch { }
      history.replaceState(null, "", nx && nx[0] === "/" && nx[1] !== "/" ? nx : "/account");
    } catch { HzAuth.error = "Could not read your Discord profile. Please try again."; }
  };
  window.fetch = async (url, opts) => {
    if (url === "/api/me") { await signIn(); return json({ user: asUser(read()) }); }
    if (url === "/api/logout") { drop(); return json({ ok: true }); }
    if (url === "/api/orders") {
      const a = read(); if (!a) return json({ error: "Please log in again.", code: "auth" }, 401);
      try {
        const r = await inner(BOT + "/api/orders", { headers: { Authorization: "Bearer " + a.token } });
        if (r.status === 401) { drop(); return json({ error: "Your login expired. Please log in again.", code: "auth" }, 401); }
        if (r.ok) return r;
      } catch { }
      return json({ error: "Could not load your orders right now. Please try again in a moment." }, 502);
    }
    return inner(url, opts);
  };
})();
