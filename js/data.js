/* =========================================================
   HANZO — front-end settings
   - Products, prices, statuses, download links: admin panel (data/products.json)
   - Discord / YouTube links, payment mode: admin panel → Settings (data/config.json)
   - All page text in every language: js/i18n.js
   ========================================================= */

/* Prices are stored in USD; the currency picker converts them for display. */
const CURRENCIES = {
  USD: { symbol: "$", rate: 1 },
  EUR: { symbol: "€", rate: 0.92 },
  GBP: { symbol: "£", rate: 0.79 },
  SEK: { symbol: "kr ", rate: 10.6 },
  PLN: { symbol: "zł ", rate: 3.98 },
};

/* Order must match I18N_LANGS in js/i18n.js */
const LANGUAGES = [
  { code: "en", name: "English",    flag: "gb" },
  { code: "de", name: "Deutsch",    flag: "de" },
  { code: "es", name: "Español",    flag: "es" },
  { code: "it", name: "Italiano",   flag: "it" },
  { code: "nl", name: "Nederlands", flag: "nl" },
  { code: "pl", name: "Polski",     flag: "pl" },
  { code: "pt", name: "Português",  flag: "pt" },
  { code: "sv", name: "Svenska",    flag: "se" },
  { code: "fi", name: "Suomi",      flag: "fi" },
];

/* Supported games marquee. If an icon file is missing, initials are drawn instead. */
const GAMES = [
  { name: "Call of Duty",       icon: "assets/games/cod.svg" },
  { name: "Rust",               icon: "assets/games/rust.png" },
  { name: "Apex Legends",       icon: "assets/games/apex.svg" },
  { name: "Valorant",           icon: "assets/games/valorant.png" },
  { name: "Delta Force",        icon: "assets/games/deltaforce.svg" },
  { name: "Escape From Tarkov", icon: "assets/games/tarkov.svg" },
  { name: "Rainbow Six Siege",  icon: "assets/games/r6.svg" },
  { name: "PUBG",               icon: "assets/games/pubg.webp" },
  { name: "Arc Raiders",        icon: "assets/games/arcraiders.svg" },
];

/* FAQ entries: icon + translation keys (text lives in js/i18n.js) */
const FAQ = [
  { icon: "fa-rotate",      q: "faq.q1", a: "faq.a1" },
  { icon: "fa-credit-card", q: "faq.q2", a: "faq.a2" },
  { icon: "fa-box-open",    q: "faq.q3", a: "faq.a3" },
  { icon: "fa-headset",     q: "faq.q4", a: "faq.a4" },
];

/* Legal pages (English). Edit freely — these are starting drafts, not legal advice. */
const LEGAL = {
  terms: [
    ["Who can buy", "You must be at least 18, or the age of majority where you live, to create an account or buy from HANZO. By placing an order you confirm that you are."],
    ["Your licence", "Each key gives one person a personal, non-transferable licence to use the purchased HANZO product for the length of the plan bought. Keys may not be resold, shared, published or used to give anyone else access. Plan lengths start when a key is first activated."],
    ["Your account", "You're responsible for keeping your login details safe and for everything done with your account. We may suspend accounts and revoke keys used for fraud, chargebacks, key sharing or resale, or abuse of our staff or community."],
    ["No affiliation", "HANZO is independent and isn't affiliated with, endorsed by or sponsored by any game publisher or anti-cheat provider. Game names are used only to say which titles a product works with and belong to their owners."],
    ["Use at your own risk", "Games have their own terms of service and anti-cheat systems, and using third-party software may break those terms. You decide whether and how to use our software and accept the consequences in those games, including restrictions or bans on your game accounts. We don't replace or compensate for game accounts. The Status page shows our best current information, not a guarantee."],
    ["Payments", "Prices are set in US dollars; other currencies are shown for convenience only and your payment provider's rate applies. An order is complete once payment is confirmed. Orders paid through a Discord ticket are confirmed manually by our team, and keys appear under Purchases once that's done."],
    ["Chargebacks", "If you dispute a payment with your bank or payment provider instead of contacting us first, the keys in that order are revoked and your account may be closed. Please open a ticket first. Most problems are quick to fix."],
    ["Our liability", "Our software is provided “as is”. As far as the law allows, our total liability for any claim connected with a purchase is limited to the amount you paid for it. Nothing in these terms limits rights you have under consumer laws that can't be excluded."],
    ["Changes", "We may update products, prices and these terms. The version published on this page when you place an order applies to that order."],
    ["Contact", "For any question about these terms, open a ticket in our Discord."],
  ],
  privacy: [
    ["What we store", "Your username, email address, a securely hashed password (we can never see the password itself), your orders and license keys, and any reviews you post. We don't receive or store card numbers, bank details or wallet keys."],
    ["Why we store it", "To deliver your purchases, keep your keys available under Purchases, answer support tickets, prevent fraud and key sharing, and keep records of sales we're required to keep."],
    ["Security logs", "To stop password guessing, we briefly record the IP address of failed login attempts. These records are kept in memory only and are cleared within about 10 minutes."],
    ["Cookies and your browser", "One essential cookie keeps you logged in. Your cart, currency and language choices are saved in your own browser and never sent to us. We don't use advertising, analytics or tracking cookies."],
    ["Third-party services", "Our pages load fonts from Google Fonts and icons from cdnjs (Cloudflare), so those services see your IP address when you visit. Payments made through a provider are handled under that provider's privacy policy. Support happens on Discord, which is covered by Discord's own privacy policy."],
    ["Sharing", "We don't sell or rent your data. We share it only with the services above as needed to run the store, or when the law requires us to."],
    ["How long we keep it", "Account and order data is kept while your account exists. If you ask us to delete your account, we delete your profile and reviews and keep only the order records we're legally required to keep."],
    ["Your rights", "You can ask to see, correct, export or delete your data at any time by opening a ticket in our Discord. If you're in the EU or UK, you can also complain to your local data protection authority."],
  ],
  refund: [
    ["Digital keys", "License keys are digital goods that can't be returned once they've been delivered to you. By completing your order you agree that delivery starts straight away, and you accept that you lose any statutory right to cancel once your key has been delivered. For that reason, purchases are generally non-refundable."],
    ["When we do refund", "Open a ticket and we'll refund you, or extend your key, if: you were charged twice for the same order; you paid but we can't deliver a key; or a product is marked detected or stays unusable for an extended period after you bought it."],
    ["When we don't", "We don't refund because you changed your mind, bought the wrong product, can't meet the system requirements, or had a game account restricted or banned. Ask in our Discord before buying if you're unsure whether a product suits your setup."],
    ["Unpaid orders", "An order awaiting payment can be cancelled at any time before you pay. Just tell us in your ticket."],
    ["How to ask", "Open a ticket in our Discord with your order number. We aim to reply within 24 hours. Approved refunds go back to the original payment method."],
  ],
};
const LEGAL_UPDATED = "2026-12-04";
