/* Privacy & Trust: the floating privacy and Trust Center panel. Version 4, 12 December 2026 (Performance & Quality Assurance card).
 *
 * SYNC NOTE. This one file is copied, byte for byte, into four repositories:
 *   kemar2019/tumblehill-holdings  public/privacy-widget.js   (www.tumblehillholdings.com)
 *   n1kk1andie/Pulsus-about        assets/privacy-widget.js   (pulsus.tech, about.pulsus.tech)
 *   n1kk1andie/HomeGeoATM          public/privacy-widget.js   (home.geoatm.app)
 *   n1kk1andie/GEOATM              apps/ev-home/public/privacy-widget.js   (home.geoev.app)
 * Change it in one, copy it to the others, and update PRIVACY_TRUST_SHA256 in
 * every repository's tests (src/lib/__tests__/privacyTrust.test.ts,
 * tests/privacy-trust.test.mjs, test/privacy-trust.test.ts and
 * tests/ev-home-privacy-trust.test.ts). The tests fail until the copies match.
 *
 * What it does. A small round cookie button in the bottom-left corner (no
 * visible text; its name, "Privacy & Trust", is read out and shown as a
 * tooltip on hover or focus) opens a panel with
 * the site's privacy preferences, a link to the Trust Center and a link to
 * System Status. On the brand sites both links stay on the site, at its own
 * /trust and /status pages (fed from the Tumblehill Trust Center); the
 * Tumblehill website links its own Trust Center. Everything stays on by
 * default: there is no pop-up and no
 * banner. The one switch, Analytics, is on until the visitor turns it off.
 * Turning it off sets the first-party cookie pz_analytics=off (for all of
 * pulsus.tech on the Pulsus websites, for tumblehillholdings.com on the
 * Tumblehill website, for geoatm.app and geoev.app on the Geo home pages). The
 * visit counter loader on every page checks that cookie and then does not load
 * executive.pulsus.tech/t.js; the Geo home pages also leave out Vercel Web
 * Analytics. Turning it back on
 * deletes the cookie. If the counter had already loaded on the page, what it
 * would still send from that page is dropped too. Do Not Track and Global
 * Privacy Control are handled by t.js itself, as before.
 *
 * Use.
 *   Static pages: <script src="/assets/privacy-widget.js" data-site="pulsus" defer></script>
 *   Apps that mount it themselves: window.PrivacyTrust.mount({ site: "tumblehill" }) and .unmount().
 * No dependencies. Styles live in a shadow root, so the site's CSS and this
 * panel's CSS never touch each other.
 */
(function () {
  "use strict";
  var w = window, d = document;
  if (w.PrivacyTrust) return;

  var COOKIE = "pz_analytics";
  var YEAR = 31536000;
  var TRUST = "https://www.tumblehillholdings.com/trust";
  var STATUS_PAGE = TRUST + "/status";
  var STATUS_API = "https://executive.pulsus.tech/api/public/status";
  // The Performance & Quality Assurance card reads the published Trust Center
  // content (the same feed the site's /trust page shows), so the card can only
  // ever repeat what is published. Its CORS allows the brand sites.
  var FEED_API = "https://www.tumblehillholdings.com/api/trust/content";

  // ── The analytics choice ──────────────────────────────────────────────────
  /** The cookie's domain: every Pulsus, Tumblehill, GeoATM or GeoEV site; none elsewhere (localhost). */
  function cookieDomain(host) {
    host = String(host || "").toLowerCase();
    if (/(^|\.)pulsus\.tech$/.test(host)) return "pulsus.tech";
    if (/(^|\.)tumblehillholdings\.com$/.test(host)) return "tumblehillholdings.com";
    if (/(^|\.)geoatm\.app$/.test(host)) return "geoatm.app";
    if (/(^|\.)geoev\.app$/.test(host)) return "geoev.app";
    return "";
  }
  /** The Set-Cookie string for the choice: off keeps it for a year; on deletes it. */
  function cookieString(host, off, secure) {
    var dom = cookieDomain(host);
    return COOKIE + "=" + (off ? "off" : "") + "; Path=/; Max-Age=" + (off ? YEAR : 0) +
      (dom ? "; Domain=" + dom : "") + "; SameSite=Lax" + (secure ? "; Secure" : "");
  }
  /** True when the cookie header says Analytics was turned off. The page loaders use the same test. */
  function analyticsOff(cookie) {
    return /(?:^|;\s*)pz_analytics=off(?:;|$)/.test(String(cookie || ""));
  }
  function setAnalytics(on) {
    d.cookie = cookieString(w.location.hostname, !on, w.location.protocol === "https:");
    quiet(!on);
  }
  // If the counter already loaded on this page, turning Analytics off also
  // stops what it would still send from this page (time on page, and page
  // changes on sites that change pages without reloading). Turning it back on
  // undoes this.
  var beacon = null;
  function quiet(off) {
    var n = w.navigator;
    if (!n || !n.sendBeacon) return;
    if (off && !beacon) {
      beacon = n.sendBeacon;
      n.sendBeacon = function (url) {
        if (/^https:\/\/executive\.pulsus\.tech\/api\/t(?:[?#]|$)/.test(String(url))) return true;
        return beacon.apply(n, arguments);
      };
    } else if (!off && beacon) {
      try { delete n.sendBeacon; } catch (e) { /* fall through */ }
      if (n.sendBeacon !== beacon) n.sendBeacon = beacon;
      beacon = null;
    }
  }

  // The status endpoint's answer, read for one site: only the services that
  // matter there (cfg.status: groups and component ids from the answer), in
  // one line. { line: "", ok } if it doesn't read or nothing matches.
  function statusRead(j, site) {
    var cfg = SITES[site] && SITES[site].status;
    var all = j && Array.isArray(j.components) ? j.components : null;
    if (!cfg || !all) return { line: "", ok: true };
    function pick(groups, ids) {
      var out = [];
      for (var i = 0; i < all.length; i++) {
        var c = all[i];
        if (c && (groups.indexOf(c.group) >= 0 || (ids || []).indexOf(c.id) >= 0)) out.push(c);
      }
      return out;
    }
    function bad(list) {
      var n = 0;
      for (var i = 0; i < list.length; i++) if (list[i].state !== "operational") n++;
      return n;
    }
    var line = "", issues = 0;
    if (cfg.brands) {
      var names = [], hit = [];
      for (var b = 0; b < cfg.brands.length; b++) {
        var list = pick([cfg.brands[b][1]]);
        if (!list.length) continue;
        names.push(cfg.brands[b][0]);
        if (bad(list)) hit.push(cfg.brands[b][0]);
      }
      if (!names.length) return { line: "", ok: true };
      issues = hit.length;
      line = issues ? "Issues: " + hit.join(", ") : names.join(" \u00b7 ") + ": all operational";
    } else {
      var mine = pick(cfg.groups || [], cfg.ids);
      if (!mine.length) return { line: "", ok: true };
      issues = bad(mine);
      if (cfg.one) line = cfg.name + (issues ? " has issues" : " is operational");
      else line = issues ? issues + " " + cfg.name + (issues === 1 ? " service has issues" : " services have issues") : "All " + cfg.name + " services operational";
    }
    if (j.stale === true) return { line: "Status may be out of date", ok: false };
    return { line: line, ok: !issues };
  }
  /** The one line for a site (see statusRead), or "". */
  function statusLine(j, site) { return statusRead(j, site).line; }

  // ── Each site's content ───────────────────────────────────────────────────
  // liveStatus: the status endpoint's CORS allows this site's address (n1kk1andie/Ops,
  // app/api/public/status/route.ts: www.tumblehillholdings.com, pulsus.tech,
  // home.geoatm.app, home.geoev.app). status: which of its groups and services
  // the line counts, how it words them (statusRead) and the status page's
  // the brand's own services. trust, statusPage: the site's own Trust Center
  // and status pages, same site, same tab (none: the Tumblehill Trust Center
  // and its status page, every service). analytics: what the switch covers, if
  // more than the visit counter.
  var COUNTER_ONLY = "Our own visit counter counts page views and where visits come from. It sets no cookies and does not store your IP address.";
  var COUNTER_AND_VERCEL = "Our own visit counter and Vercel Web Analytics count page views and where visits come from. Neither sets cookies or stores your IP address.";
  var SITES = {
    pulsus: {
      privacy: "/privacy/",
      scope: "all Pulsus websites",
      liveStatus: true,
      perf: { brand: "pulsus", name: "Pulsus" },
      status: { name: "Pulsus", groups: ["pulsus"], ids: ["pulsus-site"] },
      trust: "/trust/",
      statusPage: "/status/",
      essential: [
        ["pz_analytics", "Cookie", "Remembers that you turned Analytics off. Set only if you do, for all pulsus.tech websites, for 1 year."],
        ["pz_demo", "Cookie", "Set by the Pulsus Platform when you register for the demos, so demo links open straight away. 180 days."],
        ["pulsus-cl-autorotate", "Local storage", "Remembers the auto-rotate switch on the product map, if you use it."]
      ],
      services: [
        ["Google Fonts", "Typefaces. Your browser connects to Google to fetch them."],
        ["Vercel", "Hosts these pages."],
        ["Resend", "Emails us your demo request, if you send one."]
      ]
    },
    tumblehill: {
      privacy: "https://www.tumblehillholdings.com/privacy",
      scope: "this website",
      liveStatus: true,
      status: { brands: [["Pulsus", "pulsus"], ["Geo", "geo"], ["Websites", "websites"]] },
      essential: [
        ["pz_analytics", "Cookie", "Remembers that you turned Analytics off. Set only if you do, for 1 year."],
        ["th_access", "Cookie", "Unlocks the SIGNAL reports you have bought."],
        ["__Host-trust_admin", "Cookie", "Keeps Trust Center administrators signed in."]
      ],
      services: [
        ["Vercel", "Hosts this website."],
        ["Resend", "Emails us what you send through the contact form."]
      ]
    },
    geoatm: {
      privacy: "https://www.geoatm.app/privacy",
      scope: "all geoatm.app websites",
      liveStatus: true,
      perf: { brand: "geo", only: "GeoATM" },
      status: { name: "GeoATM", one: true, ids: ["geoatm", "geoatm-home"] },
      trust: "/trust",
      statusPage: "/status",
      analytics: COUNTER_AND_VERCEL,
      essential: [
        ["pz_analytics", "Cookie", "Remembers that you turned Analytics off. Set only if you do, for all geoatm.app websites, for 1 year."],
        ["tl-lang", "Cookie and local storage", "Remembers the language you pick. Set only if you pick one, for all geoatm.app websites, for 1 year."]
      ]
    },
    geoev: {
      privacy: "https://www.geoev.app/privacy",
      scope: "all geoev.app websites",
      liveStatus: true,
      perf: { brand: "geo", only: "GeoEV" },
      status: { name: "GeoEV", one: true, ids: ["geoev", "geoev-home"] },
      trust: "/trust",
      statusPage: "/status",
      analytics: COUNTER_AND_VERCEL,
      essential: [
        ["pz_analytics", "Cookie", "Remembers that you turned Analytics off. Set only if you do, for all geoev.app websites, for 1 year."],
        ["tl-lang", "Cookie and local storage", "Remembers the language you pick. Set only if you pick one, for all geoev.app websites, for 1 year."]
      ]
    }
  };

  // ── Styles ────────────────────────────────────────────────────────────────
  var CSS = [
    ":host{all:initial;position:fixed;z-index:900;left:0;bottom:0;font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased}",
    ":host([data-site=pulsus]){--f:'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;--fh:'Sora',var(--f);",
    "--bg:#fff;--tx:#1c1416;--dim:#5e5350;--ac:#b80022;--ac-ink:#fff;--ln:#8a7f7b;--soft:#f3ede9;--ck:#e4012b;--chip:#fff;--ring:#fff;--tip:#071a33;--tip-tx:#fff;--ok:#1e7a3c;--warn:#8a4b00}",
    ":host([data-site=tumblehill]){--f:var(--font-syne),system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;--fh:var(--f);",
    "--bg:#fff;--tx:#0d1b2a;--dim:#3d5163;--ac:#006b51;--ac-ink:#fff;--ln:#7d8e9c;--soft:#eef2f4;--ck:#00c896;--chip:#0d1b2a;--ring:#0d1b2a;--tip:#0d1b2a;--tip-tx:#fff;--ok:#006b51;--warn:#8a4b00}",
    // GeoATM: navy and red. GeoEV: green. Both pages use IBM Plex Sans and Sora.
    ":host([data-site=geoatm]),:host([data-site=geoev]){--f:'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;--fh:'Sora',var(--f)}",
    ":host([data-site=geoatm]){--bg:#fff;--tx:#122036;--dim:#525c6b;--ac:#b80022;--ac-ink:#fff;--ln:#7b8494;--soft:#eef0f4;--ck:#e4012b;--chip:#fff;--ring:#fff;--tip:#122036;--tip-tx:#fff;--ok:#1e7a3c;--warn:#8a4b00}",
    ":host([data-site=geoev]){--bg:#fff;--tx:#0b1626;--dim:#4f5c66;--ac:#076326;--ac-ink:#fff;--ln:#768680;--soft:#eaf3ee;--ck:#0a7a2f;--chip:#fff;--ring:#fff;--tip:#0b1626;--tip-tx:#fff;--ok:#0a7a2f;--warn:#8a4b00}",
    "@media (prefers-color-scheme:dark){",
    ":host([data-site=pulsus]){--bg:#0c2748;--tx:#eaf1fa;--dim:#a9bdd4;--ac:#ff8fa0;--ac-ink:#0c2748;--ln:#6b7f99;--soft:#12305a;--ck:#e4012b;--chip:#fff;--ring:#fff;--tip:#eaf1fa;--tip-tx:#071a33;--ok:#4ec98a;--warn:#f2b25c}",
    ":host([data-site=tumblehill]){--bg:#0f2030;--tx:#fff;--dim:#a9bfcc;--ac:#00c896;--ac-ink:#0d1b2a;--ln:#5d7487;--soft:#14283c;--ck:#00c896;--chip:#0d1b2a;--ring:#fff;--tip:#fff;--tip-tx:#0d1b2a;--ok:#00c896;--warn:#f2b25c}",
    ":host([data-site=geoatm]){--bg:#0e1a2e;--tx:#eef2f8;--dim:#abb6c6;--ac:#ff8fa0;--ac-ink:#0e1a2e;--ln:#6c7b92;--soft:#18263f;--ck:#e4012b;--chip:#fff;--ring:#fff;--tip:#eef2f8;--tip-tx:#0e1a2e;--ok:#4ec98a;--warn:#f2b25c}",
    ":host([data-site=geoev]){--bg:#0b1626;--tx:#eef5f1;--dim:#a8bab1;--ac:#3ddc6e;--ac-ink:#0b1626;--ln:#5f7a6d;--soft:#13261f;--ck:#0a7a2f;--chip:#fff;--ring:#fff;--tip:#eef5f1;--tip-tx:#0b1626;--ok:#3ddc6e;--warn:#f2b25c}}",
    "*{box-sizing:border-box}",
    "button,a{font:inherit}",
    ":focus-visible{outline:3px solid var(--ac);outline-offset:2px}",
    // The button: a round cookie icon, 44px on phones and 48px from 640px up, bottom-left.
    ".fab{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:44px;height:44px;padding:0;border:0;border-radius:50%;",
    "background:transparent;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.28),0 0 0 2px var(--ring);transition:opacity .15s ease,transform .15s ease}",
    ".fab svg{display:block;width:100%;height:100%}",
    ".fab:hover{transform:scale(1.06)}",
    ".fab:focus-visible{outline:3px solid var(--ck);outline-offset:3px}",
    "@media (min-width:640px){.fab{left:20px;bottom:20px;width:48px;height:48px}}",
    // While something is under the button (see place()), it fades out and lets clicks through; focus brings it back.
    ".fab.away:not(:focus){opacity:0;pointer-events:none}",
    // The tooltip: shown on hover and keyboard focus; Esc hides it.
    ".tip{position:absolute;left:calc(100% + 10px);top:50%;transform:translateY(-50%);white-space:nowrap;background:var(--tip);color:var(--tip-tx);",
    "font-family:var(--f);font-size:13px;font-weight:600;line-height:1;padding:8px 10px;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,.25);opacity:0;visibility:hidden;transition:opacity .12s ease}",
    ".fab:hover .tip,.fab:focus-visible .tip{opacity:1;visibility:visible}",
    ".fab.notip .tip,.fab[aria-expanded=true] .tip{opacity:0;visibility:hidden}",
    // The panel.
    ".panel{position:fixed;left:8px;right:8px;bottom:calc(68px + env(safe-area-inset-bottom,0px));max-height:calc(100vh - 96px);max-height:calc(100dvh - 96px);overflow:auto;overscroll-behavior:contain;",
    "background:var(--bg);color:var(--tx);border:1px solid var(--ln);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.3);font-family:var(--f);padding:16px 16px 12px}",
    "@media (min-width:640px){.panel{left:20px;right:auto;bottom:80px;width:370px}}",
    ".panel[hidden]{display:none}",
    ".hd{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 6px}",
    "h2{font-family:var(--fh);font-size:17px;font-weight:700;margin:0;color:var(--tx)}",
    "h3{font-family:var(--fh);font-size:15px;font-weight:700;margin:0 0 10px;color:var(--tx);display:flex;align-items:center;gap:8px}",
    "h3 .ic{flex:none;width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:var(--ac);color:var(--ac-ink)}",
    "h3 .ic svg{width:16px;height:16px}",
    "h4{font-size:13px;font-weight:700;margin:12px 0 4px;color:var(--tx)}",
    "p{margin:0 0 6px}",
    ".x{width:36px;height:36px;border:1px solid var(--ln);border-radius:8px;background:transparent;color:var(--tx);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}",
    ".x svg{width:16px;height:16px}",
    "section{border:1px solid var(--ln);border-radius:10px;padding:12px 12px 10px;margin:10px 0 0;background:color-mix(in srgb,var(--tx) 4%,var(--bg))}",
    ".sub{border-top:1px solid var(--ln);margin-top:10px;padding-top:10px}",
    ".dim{color:var(--dim);font-size:13px}",
    ".row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0 2px}",
    ".nm{font-weight:700}",
    ".tag{font-size:12px;font-weight:700;color:var(--dim);border:1px solid var(--ln);border-radius:999px;padding:1px 8px;white-space:nowrap}",
    "ul{list-style:none;margin:4px 0 0;padding:0}",
    "li{padding:5px 0;font-size:13px;color:var(--dim);border-bottom:1px dashed var(--soft)}",
    "li:last-child{border-bottom:0}",
    "li b{color:var(--tx);font-weight:600}",
    "code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;color:var(--tx);background:var(--soft);border-radius:4px;padding:0 4px;word-break:break-all}",
    "details{margin:2px 0 0}",
    "summary{cursor:pointer;font-size:13px;font-weight:600;color:var(--ac);padding:4px 0;min-height:24px}",
    // The switch: a native button with role=switch.
    ".sw{position:relative;flex:none;width:48px;height:28px;border-radius:14px;border:2px solid var(--ln);background:transparent;cursor:pointer;padding:0}",
    ".sw::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:var(--ln);transition:transform .15s ease}",
    ".sw[aria-checked=true]{background:var(--ac);border-color:var(--ac)}",
    ".sw[aria-checked=true]::after{transform:translateX(20px);background:var(--ac-ink)}",
    ".sw .st{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}",
    ".note{font-size:13px;color:var(--tx);font-weight:600;min-height:0;margin:4px 0 0}",
    ".note:empty{display:none}",
    "a{color:var(--ac);text-decoration:underline;text-underline-offset:3px}",
    "a:hover{text-decoration-thickness:2px}",
    ".go{display:inline-block;margin-top:2px;font-weight:600;padding:2px 0}",
    ".live{display:flex;align-items:center;gap:8px;font-size:13px;margin:0 0 6px}",
    ".live[hidden]{display:none}",
    ".dot{width:10px;height:10px;border-radius:50%;background:var(--ok);flex:none}",
    ".live.bad .dot{background:var(--warn)}",
    "@media (prefers-reduced-motion:reduce){.sw::after,.fab,.tip{transition:none}.fab:hover{transform:none}}",
    "@media (forced-colors:active){.fab{border:2px solid ButtonText}.panel,.sw{border:2px solid CanvasText}.sw[aria-checked=true]::after{background:Highlight}}"
  ].join("");

  // A cookie: a round biscuit with a bite and five chips, in the site's colours.
  var COOKIE_ICON = '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
    '<path fill="var(--ck)" d="M24 2a22 22 0 1 0 21.6 17.9 5.5 5.5 0 0 1-6.9-5.6 5.5 5.5 0 0 1-6.3-6.4A5.5 5.5 0 0 1 28.2 2.4 22 22 0 0 0 24 2z"/>' +
    '<g fill="var(--chip)"><circle cx="15" cy="17" r="3.2"/><circle cx="27" cy="22" r="2.6"/><circle cx="16" cy="31" r="2.8"/><circle cx="30" cy="34" r="3.2"/><circle cx="37" cy="26" r="2"/></g></svg>';
  var CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }

  function html(cfg, on) {
    var ess = cfg.essential.map(function (e) {
      return "<li><code>" + esc(e[0]) + "</code> <span>(" + esc(e[1]) + ")</span>: " + esc(e[2]) + "</li>";
    }).join("");
    return '<button class="fab" type="button" aria-label="Privacy &amp; Trust" aria-expanded="false" aria-controls="pt-panel" aria-haspopup="dialog">' + COOKIE_ICON +
      '<span class="tip" aria-hidden="true">Privacy &amp; Trust</span></button>' +
      '<div class="panel" id="pt-panel" role="dialog" aria-modal="true" aria-labelledby="pt-title" hidden>' +
      '<div class="hd"><h2 id="pt-title">Privacy &amp; Trust</h2><button class="x" type="button" aria-label="Close">' + CROSS + "</button></div>" +
      '<section aria-labelledby="pt-s1"><h3 id="pt-s1"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>Privacy preferences</h3>' +
      '<div class="row"><span class="nm" id="pt-ess">Essential</span><span class="tag">Always on</span></div>' +
      '<p class="dim">Needed for the site to work. Some are set only when you sign in, buy or change a setting.</p>' +
      "<details><summary>What is stored (" + cfg.essential.length + ")</summary><ul>" + ess + "</ul></details>" +
      '<div class="sub"><div class="row"><span class="nm" id="pt-an">Analytics</span>' +
      '<button class="sw" type="button" role="switch" aria-checked="' + on + '" aria-labelledby="pt-an" aria-describedby="pt-an-d"></button></div>' +
      '<p class="dim" id="pt-an-d">' + esc(cfg.analytics || COUNTER_ONLY) + "</p>" +
      '<p class="note" role="status" aria-live="polite"></p></div>' +
      '<p class="sub"><a class="go" href="' + esc(cfg.privacy) + '">Read the privacy notice</a></p></section>' +
      '<section aria-labelledby="pt-s2"><h3 id="pt-s2"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></span>Trust Center</h3>' +
      '<p class="dim">How Tumblehill keeps your data secure, private and available.</p>' +
      '<a class="go" href="' + esc(cfg.trust || TRUST) + '">Visit the Trust Center</a></section>' +
      '<section aria-labelledby="pt-s5"><h3 id="pt-s5"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19h16"/><path d="M7 16V9M12 16V5M17 16v-4"/></svg></span>Performance &amp; Quality Assurance</h3>' +
      '<p class="dim">How the products hold up when many people use them at once.</p>' +
      '<div class="perf" hidden></div>' +
      '<a class="go" href="' + esc((cfg.trust || TRUST) + "#performance") + '">See performance results</a></section>' +
      '<section aria-labelledby="pt-s3"><h3 id="pt-s3"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg></span>System Status</h3>' +
      '<p class="live" hidden><span class="dot" aria-hidden="true"></span><span class="lt"></span></p>' +
      '<a class="go" href="' + esc(cfg.statusPage || STATUS_PAGE) + '">See system status</a></section>' +
      "</div>";
  }

  // ── Mounting ──────────────────────────────────────────────────────────────
  var host = null, root = null, opener = null, statusDone = false, perfDone = false;

  function q(sel) { return root.querySelector(sel); }
  function focusables() {
    return Array.prototype.filter.call(
      q(".panel").querySelectorAll("button,a[href],summary,[tabindex]:not([tabindex='-1'])"),
      function (el) { return el.offsetParent !== null || el === root.activeElement; }
    );
  }
  function isOpen() { return root && !q(".panel").hidden; }

  function open() {
    var p = q(".panel");
    opener = d.activeElement;
    p.hidden = false;
    q(".fab").setAttribute("aria-expanded", "true");
    q(".x").focus();
    loadStatus();
    loadPerf();
    d.addEventListener("keydown", onKey, true);
    d.addEventListener("pointerdown", onOutside, true);
    d.addEventListener("focusin", onFocusIn, true);
  }
  function close(restore) {
    if (!isOpen()) return;
    q(".panel").hidden = true;
    q(".fab").setAttribute("aria-expanded", "false");
    d.removeEventListener("keydown", onKey, true);
    d.removeEventListener("pointerdown", onOutside, true);
    d.removeEventListener("focusin", onFocusIn, true);
    if (restore !== false) q(".fab").focus();
  }
  function onKey(e) {
    if (e.key === "Escape" || e.key === "Esc") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    var f = focusables();
    if (!f.length) return;
    var a = root.activeElement, first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (a === first || !a)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !a)) { e.preventDefault(); first.focus(); }
  }
  // Focus that leaves the panel (a click elsewhere, a screen reader jump) is brought back.
  function onFocusIn(e) {
    if (e.target !== host) q(".x").focus();
  }
  function onOutside(e) {
    var path = e.composedPath ? e.composedPath() : [];
    if (path.indexOf(host) === -1) close(false);
  }

  function loadStatus() {
    var site = host.getAttribute("data-site");
    if (statusDone || !SITES[site].liveStatus || !w.fetch) return;
    statusDone = true;
    var live = q(".live");
    var ctl = w.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 5000);
    fetch(STATUS_API, { mode: "cors", credentials: "omit", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        clearTimeout(t);
        var st = statusRead(j, site);
        if (!st.line || !root) return;
        q(".lt").textContent = st.line;
        if (!st.ok) live.className = "live bad";
        live.hidden = false;
      })
      .catch(function () { clearTimeout(t); });
  }


  // The reliability table from the Trust Center's "performance" section, read
  // for this site: one product's row on a product site, every row on Pulsus.
  // Only what the table says, in plain words; nothing shown if it can't be read.
  function perfRead(j, cfg) {
    var parts = (j && j.parts) || [], sec = null, i, k;
    for (i = 0; i < parts.length && !sec; i++) {
      var ss = parts[i].sections || [];
      for (k = 0; k < ss.length; k++) if (ss[k] && ss[k].id === "performance") { sec = ss[k]; break; }
    }
    if (!sec) return null;
    var table = null, when = "";
    (sec.blocks || []).forEach(function (b) {
      if (b && b.type === "heading" && /under load/i.test(String(b.text || b.title || ""))) {
        var m = String(b.text || b.title || "").match(/\(([^)]+)\)/); if (m) when = m[1];
      }
      if (b && b.type === "table" && /under load/i.test(String(b.caption || ""))) table = b;
    });
    if (!table || !table.rows || !table.rows.length) return null;
    var rows = table.rows.map(function (r) { return r.cells || []; }).filter(function (c) {
      return c.length >= 3 && (!cfg.only || String(c[0]).toLowerCase() === cfg.only.toLowerCase());
    });
    return rows.length ? { rows: rows, when: when } : null;
  }
  function perfLine(c) {
    var lost = /^none$/i.test(String(c[3] || "")) ? ", no data lost" : "";
    return esc(c[1]) + " simultaneous users, " + esc(c[2]) + " of requests succeeded" + lost;
  }
  function loadPerf() {
    var site = host.getAttribute("data-site"), cfg = SITES[site] && SITES[site].perf;
    if (perfDone || !cfg || !w.fetch) return;
    perfDone = true;
    var box = q(".perf");
    var ctl = w.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 5000);
    fetch(FEED_API + "?for=" + cfg.brand + "&rev=2", { mode: "cors", credentials: "omit", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        clearTimeout(t);
        var pr = perfRead(j, cfg);
        if (!pr || !root) return;
        var out = "", note = "Tested on a test server" + (pr.when ? ", " + esc(pr.when) : "") + ". Hosted performance may differ." +
          " Tested in line with ISO/IEC 25010 performance and reliability criteria; test process based on ISO/IEC/IEEE 29119.";
        if (pr.rows.length === 1) {
          out = '<p class="live"><span class="dot" aria-hidden="true"></span><span><b>' + esc(pr.rows[0][0]) + ":</b> " + perfLine(pr.rows[0]) + ".</span></p>";
        } else {
          var all = pr.rows.every(function (c) { return /^100%/.test(String(c[2]).trim()); });
          var users = pr.rows.every(function (c) { return c[1] === pr.rows[0][1]; }) ? pr.rows[0][1] : "";
          out = '<p class="live"><span class="dot" aria-hidden="true"></span><span>' +
            (all && users ? "All " + pr.rows.length + " " + esc(cfg.name || "") + " apps: " + esc(users) + " simultaneous users, 100% of requests succeeded."
                          : esc(cfg.name || "") + " apps tested under load.") + "</span></p>" +
            "<details><summary>Each app (" + pr.rows.length + ")</summary><ul>" +
            pr.rows.map(function (c) { return "<li><b>" + esc(c[0]) + "</b>: " + perfLine(c) + "</li>"; }).join("") + "</ul></details>";
        }
        box.innerHTML = out + '<p class="dim">' + note + "</p>";
        box.hidden = false;
      })
      .catch(function () { clearTimeout(t); });
  }

  // ── Never cover the page ──────────────────────────────────────────────────
  // After each scroll or resize, and once a second (pages also move without
  // scrolling: web fonts arriving, animations), the button looks at what is
  // under its corner. On a phone that is any text, link, button, field or
  // picture; on a wider screen, links, buttons and fields (pictures in them too). If its home spot is
  // taken, it moves up to the nearest clear spot; if there is none, it steps
  // aside (fades out, taps pass through) until the corner is clear again.
  var placeTimer = 0, placeTick = 0;
  /** Rectangles of the things in a vertical band of the page that the button must not cover. */
  function blockers(left, right, top, bottom, text) {
    var seen = [], out = [], xs = [];
    for (var x = left + 1; x < right; x += 7) xs.push(x);
    xs.push(right - 1);
    for (var y = Math.max(0, top); y <= Math.min(w.innerHeight - 1, bottom); y += 5) {
      for (var i = 0; i < xs.length; i++) {
        var stack = d.elementsFromPoint ? d.elementsFromPoint(xs[i], y) : [];
        for (var k = 0; k < stack.length; k++) {
          var el = stack[k];
          if (el === host || seen.indexOf(el) >= 0) continue;
          seen.push(el);
          if (el.closest && el.closest("[aria-hidden=true]")) continue;
          var tag = el.tagName;
          if (/^(A|BUTTON|INPUT|SELECT|TEXTAREA|IMG|VIDEO|SVG|LABEL|SUMMARY)$/i.test(tag) || el.getAttribute("role") === "button") {
            // Pictures count on a phone; on a wider screen only when they are part of a link or button.
            if (text || !/^(IMG|VIDEO|SVG)$/i.test(tag) || (el.closest && el.closest("a[href],button"))) out.push(el.getBoundingClientRect());
          }
          if (!text) continue;
          for (var n = el.firstChild; n; n = n.nextSibling) {
            if (n.nodeType !== 3 || !/\S/.test(n.nodeValue)) continue;
            var rg = d.createRange();
            rg.selectNodeContents(n);
            var rs = rg.getClientRects();
            for (var j = 0; j < rs.length; j++) out.push(rs[j]);
          }
        }
      }
    }
    return out;
  }
  function place() {
    placeTimer = 0;
    if (!root) return;
    var fab = q(".fab");
    if (isOpen()) return;
    var phone = w.innerWidth < 640;
    var up = parseFloat(fab.style.marginBottom) || 0;
    var r = fab.getBoundingClientRect();
    var top = r.top + up, bottom = r.bottom + up; // the home spot
    var reach = phone ? Math.round(w.innerHeight * 0.35) : 180;
    var list = blockers(r.left, r.right, top - reach - 4, bottom + 4, phone);
    var free = function (dy) {
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (b.width > 0 && b.height > 0 && b.left < r.right + 4 && b.right > r.left - 4 && b.top < bottom - dy + 4 && b.bottom > top - dy - 4) return false;
      }
      return true;
    };
    for (var dy = 0; dy <= reach; dy += 8) {
      if (free(dy)) {
        fab.style.marginBottom = dy ? dy + "px" : "";
        fab.classList.remove("away");
        return;
      }
    }
    fab.classList.add("away");
  }
  function schedulePlace() {
    if (placeTimer) clearTimeout(placeTimer);
    placeTimer = setTimeout(place, 120);
  }

  function mount(opts) {
    var site = (opts && opts.site) || "pulsus";
    var cfg = SITES[site];
    if (!cfg || host || !d.body) return;
    host = d.createElement("div");
    host.setAttribute("data-site", site);
    host.setAttribute("data-privacy-trust", "");
    root = host.attachShadow({ mode: "open" });
    var on = !analyticsOff(d.cookie);
    root.innerHTML = "<style>" + CSS + "</style>" + html(cfg, on);
    d.body.appendChild(host);
    var fab = q(".fab");
    fab.addEventListener("click", function () { if (isOpen()) close(); else open(); });
    fab.addEventListener("keydown", function (e) { if (e.key === "Escape" || e.key === "Esc") fab.classList.add("notip"); });
    fab.addEventListener("mouseleave", function () { fab.classList.remove("notip"); });
    fab.addEventListener("blur", function () { fab.classList.remove("notip"); });
    q(".x").addEventListener("click", function () { close(); });
    w.addEventListener("scroll", schedulePlace, { passive: true });
    w.addEventListener("resize", schedulePlace);
    placeTick = setInterval(function () { if (!d.hidden && !placeTimer) place(); }, 1000);
    schedulePlace();
    var sw = q(".sw");
    sw.addEventListener("click", function () {
      var now = sw.getAttribute("aria-checked") !== "true";
      setAnalytics(now);
      sw.setAttribute("aria-checked", String(now));
      q(".note").textContent = now
        ? "Analytics is on. Saved for " + cfg.scope + "."
        : "Analytics is off. Saved for " + cfg.scope + ".";
    });
  }
  function unmount() {
    if (!host) return;
    close(false);
    w.removeEventListener("scroll", schedulePlace);
    w.removeEventListener("resize", schedulePlace);
    if (placeTimer) clearTimeout(placeTimer);
    clearInterval(placeTick);
    placeTimer = placeTick = 0;
    host.remove();
    host = root = null;
    statusDone = false;
    perfDone = false;
  }

  w.PrivacyTrust = {
    mount: mount,
    unmount: unmount,
    // For tests and the page loaders: the cookie rules in one place.
    cookieName: COOKIE,
    cookieDomain: cookieDomain,
    cookieString: cookieString,
    analyticsOff: analyticsOff,
    statusLine: statusLine
  };

  var me = d.currentScript;
  var auto = me && me.getAttribute("data-site");
  if (auto) {
    if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", function () { mount({ site: auto }); });
    else mount({ site: auto });
  }
})();
