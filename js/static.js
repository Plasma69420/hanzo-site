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
    if (path === "reviews" && !(opts && opts.method)) return json({ reviews: [], count: 0, average: 0, can_review: false });
    return json({ error: "Open a ticket in our Discord for this.", code: "static" }, 400);
  };
  LANGUAGES.splice(1);   // the text below is English only
  const en = (k, v) => { if (I18N[k]) I18N[k][0] = v; };
  en("hero.badge", "PREMIUM GAME CHEATS");
  en("hero.sub", "HANZO delivers secure, high-performance game cheats with fair pricing and support that responds when you need it.");
  en("foot.blurb", "Premium game cheats backed by responsive support and a community that expects precision.");
  en("why.kicker", "HANZO CHEATS");
  en("why.title.html", "Why Players<br />Choose HANZO");
  en("why.chip3", "DISCORD DELIVERY");
  en("why.f8d", "Real people in our Discord, from your first question to setup.");
  en("faq.a2", "Add what you want to the cart and press Checkout. Your order is copied; paste it into a ticket in our Discord and we take payment there.");
  en("faq.a3", "Your key is sent to you in your Discord ticket once payment is confirmed.");
  LEGAL.terms = LEGAL.terms.filter(([t]) => t !== "Your account")
    .map(([t, b]) => t === "Who can buy" ? [t, "You must be at least 18, or the age of majority where you live, to buy from HANZO. By placing an order you confirm that you are."]
      : t === "Payments" ? [t, "Prices are set in US dollars; other currencies are shown for convenience only. Payment is arranged in a Discord ticket, and an order is complete once payment is confirmed."] : [t, b]);
  LEGAL.privacy = [
    ["What we store", "This website has no accounts and collects no personal data. Orders are handled in our Discord."],
    ["Cookies and your browser", "Your cart and currency choice are saved in your own browser and never sent to us. We don't use advertising or tracking cookies."],
    ["Third-party services", "Our pages load fonts from Google Fonts and icons from cdnjs (Cloudflare), so those services see your IP address when you visit."],
    ["Your rights", "To ask about data connected to your Discord ticket, or to have it deleted, open a ticket in our Discord."],
  ];
})();
