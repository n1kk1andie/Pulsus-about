/* Pulsus Trust Center (/trust/) and service status (/status/).
 *
 * Both pages are filled from the one central source, so nothing here is
 * written by hand:
 *   - the Trust Center's content, edited once on the Tumblehill website:
 *     https://www.tumblehillholdings.com/api/trust/content?for=pulsus
 *     (kemar2019/tumblehill-holdings, src/lib/trust/feed.ts);
 *   - the service status, from the monitor the Tumblehill status page reads:
 *     https://executive.pulsus.tech/api/public/status?for=pulsus
 *     (only the Pulsus applications and the Pulsus website are shown).
 * Every answer is read field by field, and the page is built with text nodes
 * only (never HTML from the answer). Links must be https, mailto or a place on
 * the page. If an answer can't be read, the page says so and links the
 * Tumblehill page instead; without JavaScript, the <noscript> note does.
 * No dependencies; nothing is stored in the browser.
 */
(function () {
  "use strict";
  var root = document.getElementById("tc-root");
  if (!root) return;
  var BRAND = "pulsus";
  var FEED = "https://www.tumblehillholdings.com/api/trust/content?for=" + BRAND;
  var STATUS = "https://executive.pulsus.tech/api/public/status?for=" + BRAND;
  var TRUST = "https://www.tumblehillholdings.com/trust";
  var BRAND_STATUS = TRUST + "/status?for=" + BRAND;
  // The same services as the Tumblehill status page's ?for=pulsus view.
  var STATUS_IDS = ["pulsus-site"];
  var STATUS_GROUPS = ["pulsus"];
  var HREF = { "request-access": "#request-access", status: "/status/" };

  // ── Reading an answer ─────────────────────────────────────────────────────
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : null; }
  function arr(v, max) { return Array.isArray(v) ? v.slice(0, max || 200) : []; }
  function str(v, n) {
    return typeof v === "string" && v.trim() ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim().slice(0, n || 2000) : null;
  }
  var ASSURANCE = { internal: 1, independent: 1, planned: 1 };
  function assurance(v) { return typeof v === "string" && ASSURANCE[v] ? v : null; }
  function safeHref(v) {
    var s = str(v, 500);
    if (!s) return null;
    if (/^#[a-z0-9-]{1,60}$/.test(s)) return s;
    if (/^mailto:[^\s<>"]+$/i.test(s)) return s;
    try {
      var u = new URL(s);
      return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
    } catch (e) {
      return null;
    }
  }
  var sid = function (v) { return typeof v === "string" && /^[a-z0-9-]{1,40}$/.test(v) ? v : null; };

  // ── Building the page ─────────────────────────────────────────────────────
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { if (c !== null && c !== undefined) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function rich(text) {
    var out = [];
    arr(text, 40).forEach(function (t) {
      if (typeof t === "string") { out.push(t.slice(0, 2000)); return; }
      var o = obj(t), label = o && str(o.text, 200);
      if (!label) return;
      var href = typeof o.to === "string" && HREF[o.to] ? HREF[o.to] : safeHref(o.href);
      out.push(href ? el("a", { href: href }, [label]) : label);
    });
    return out;
  }
  var LABELS = { internal: "Internally assessed", independent: "Independently verified", planned: "Not yet verified" };
  var ICON = {
    internal: '<path d="M2 7.5 8 2.5l6 5V14H2Z" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    independent: '<circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m5.2 8.2 2 2 3.8-4" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    planned: '<circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.4 2.2"/>'
  };
  function badge(a) {
    var b = el("span", { class: "tc-badge tc-badge-" + a });
    // The icon is this file's own constant markup, never the answer's.
    b.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' + ICON[a] + "</svg>";
    b.appendChild(document.createTextNode(LABELS[a]));
    return b;
  }
  function withBadge(kids, a) { return a ? kids.concat([" ", badge(a)]) : kids; }

  function block(b) {
    var o = obj(b);
    if (!o) return null;
    switch (o.type) {
      case "text": {
        var t = rich(o.text);
        return t.length ? el("p", { class: "tc-p" }, withBadge(t, assurance(o.assurance))) : null;
      }
      case "callout": {
        var c = rich(o.text);
        return c.length ? el("div", { class: "tc-callout" }, [el("p", null, c)]) : null;
      }
      case "heading": {
        var h = str(o.text, 200);
        return h ? el("h4", { class: "tc-h4" }, [h]) : null;
      }
      case "claims": {
        var items = arr(o.claims).map(obj).filter(function (x) { return x && str(x.text) && assurance(x.assurance); });
        return items.length ? el("ul", { class: "tc-claims" }, items.map(function (x) {
          return el("li", null, [el("span", null, [str(x.text)]), badge(assurance(x.assurance))]);
        })) : null;
      }
      case "cards": {
        var cards = arr(o.cards, 20).map(obj).filter(function (x) { return x && str(x.title, 200); });
        return cards.length ? el("ul", { class: "tc-cards" }, cards.map(function (x) {
          return el("li", { class: "tc-card" }, [
            str(x.meta, 100) ? el("span", { class: "tc-meta" }, [str(x.meta, 100)]) : null,
            el("span", { class: "tc-card-title" }, [str(x.title, 200)]),
            str(x.text) ? el("p", null, [str(x.text)]) : null,
            assurance(x.assurance) ? badge(assurance(x.assurance)) : null
          ]);
        })) : null;
      }
      case "table": {
        var cols = arr(o.columns, 8).map(function (x) { return str(x, 100); }).filter(Boolean);
        var cap = str(o.caption, 200);
        var rows = arr(o.rows).map(obj).filter(function (r) { return r && arr(r.cells, 8).length && str(arr(r.cells)[0]); });
        if (!cap || !cols.length || !rows.length) return null;
        var extra = rows.some(function (r) { return assurance(r.assurance); }) && cols.length > arr(rows[0].cells, 8).length;
        var body = rows.map(function (r) {
          var cells = arr(r.cells, 8).map(function (x) { return str(x) || ""; });
          var a = assurance(r.assurance);
          var tds = cells.slice(1).map(function (x, j) {
            return el("td", null, !extra && a && j === cells.length - 2 ? withBadge([x], a) : [x]);
          });
          if (extra) tds.push(el("td", null, [a ? badge(a) : null]));
          return el("tr", null, [el("th", { scope: "row" }, [cells[0]])].concat(tds));
        });
        return el("div", { class: "tc-table-wrap", role: "region", "aria-label": cap, tabindex: "0" }, [
          // A caption shows only when the feed asks for it (showCaption: true).
          // Otherwise the table is named by aria-label, not a visually hidden
          // <caption>: some browsers ignore positioning on table captions, so
          // the "hidden" caption showed twice under the section heading.
          el("table", o.showCaption === true ? { class: "tc-table" } : { class: "tc-table", "aria-label": cap }, [
            o.showCaption === true ? el("caption", null, [cap]) : null,
            el("thead", null, [el("tr", null, cols.map(function (x) { return el("th", { scope: "col" }, [x]); }))]),
            el("tbody", null, body)
          ])
        ]);
      }
      case "legal": {
        var prods = arr(o.products, 40).map(obj).filter(function (p) { return p && str(p.name, 100); });
        var lis = prods.map(function (p) {
          var name = str(p.name, 100);
          var links = arr(p.links, 10).map(obj).filter(function (l) { return l && str(l.label, 100) && safeHref(l.href); }).map(function (l) {
            return el("a", { href: safeHref(l.href) }, [str(l.label, 100), el("span", { class: "tc-sr" }, [" for " + name])]);
          });
          return links.length ? el("li", null, [el("span", { class: "tc-legal-name" }, [name]), el("span", { class: "tc-legal-links" }, links)]) : null;
        }).filter(Boolean);
        return lis.length ? el("ul", { class: "tc-legal" }, lis) : null;
      }
      case "list": {
        var li = arr(o.items, 20).map(obj).filter(function (x) { return x && str(x.title, 200); });
        return li.length ? el("ul", { class: "tc-list" }, li.map(function (x) {
          return el("li", null, [el("strong", null, [str(x.title, 200) + "."]), " " + (str(x.text) || "")]);
        })) : null;
      }
      case "button": {
        var bt = str(o.text, 100);
        return bt && HREF[o.to] ? el("p", { class: "tc-p" }, [el("a", { class: "btn btn-primary tc-button", href: HREF[o.to] }, [bt])]) : null;
      }
    }
    return null;
  }

  function notice(title, body, href, label) {
    return el("div", { class: "tc-notice", role: "status" }, [
      el("h2", null, [title]), el("p", null, [body]),
      el("p", null, [el("a", { class: "btn btn-primary tc-button", href: href }, [label])])
    ]);
  }

  function fill(nodes) {
    while (root.firstChild) root.removeChild(root.firstChild);
    nodes.forEach(function (n) { if (n) root.appendChild(n); });
  }

  function getJson(url) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : null;
    return fetch(url, { headers: { accept: "application/json" }, credentials: "omit", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (j) { if (timer) clearTimeout(timer); return j; });
  }

  // ── The Trust Center ──────────────────────────────────────────────────────
  function feedOk(f) {
    var ra = f && obj(f.requestAccess);
    return f && f.version === 1 && f.brand === BRAND && arr(f.parts).length && ra && str(ra.email, 200) && /^mailto:/.test(safeHref(ra.href) || "");
  }

  function renderTrust(f) {
    if (!feedOk(f)) {
      fill([el("div", { class: "wrap tc-body" }, [notice(
        "The Trust Center can't be shown right now",
        "Its content comes from the Tumblehill Trust Center, which could not be reached just now. Please try again shortly, or read it there.",
        TRUST, "Open the Tumblehill Trust Center")])]);
      return;
    }
    var labels = obj(f.assuranceLabels) || {};
    for (var k in LABELS) if (str(labels[k], 60)) LABELS[k] = str(labels[k], 60);
    var legend = obj(f.legend) || {};
    var reviewed = obj(f.reviewed) || {};
    var intro = el("div", { class: "tc-intro" }, [
      str(f.intro) ? el("p", { class: "tc-p tc-big" }, [str(f.intro)]) : null,
      el("div", { class: "tc-legend", role: "note", "aria-label": "How to read the labels" }, [
        el("span", null, [str(legend.intro, 200) || ""]),
        el("span", null, [badge("internal"), " " + (str(legend.internal, 200) || "")]),
        el("span", null, [badge("independent"), " " + (str(legend.independent, 200) || "")]),
        str(legend.planned, 200) ? el("span", null, [badge("planned"), " " + str(legend.planned, 200)]) : null
      ]),
      el("p", { class: "tc-small" }, [(str(f.verificationNote, 300) ? str(f.verificationNote, 300) + " " : "") + "Last reviewed ",
        el("time", { datetime: typeof reviewed.iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(reviewed.iso) ? reviewed.iso : null }, [str(reviewed.text, 40) || ""]), "."])
    ]);

    var toc = el("nav", { class: "tc-toc", "aria-label": "On this page" }, [el("p", { class: "tc-toc-title" }, ["On this page"])]);
    var content = el("div", { class: "tc-content" });
    arr(f.parts, 4).map(obj).forEach(function (p, pi) {
      var pid = p && sid(p.id), heading = p && str(p.heading, 200);
      if (!pid || !heading) return;
      var list = el("ol");
      toc.appendChild(el("div", { class: "tc-toc-part" }, [
        el("a", { class: "tc-toc-head", href: "#" + pid }, [str(p.entity, 100) || "", el("span", null, [str(p.title, 100) || ""])]), list]));
      var part = el("section", { id: pid, class: "tc-part", "aria-labelledby": pid + "-title" }, [
        el("header", { class: "tc-part-head" }, [
          el("p", { class: "tc-kicker" }, ["Part " + String.fromCharCode(65 + pi)]),
          el("h2", { id: pid + "-title" }, [heading]),
          str(p.intro) ? el("p", { class: "tc-p" }, [str(p.intro)]) : null
        ])
      ]);
      arr(p.sections, 20).map(obj).forEach(function (s) {
        var id = s && sid(s.id), title = s && str(s.title, 100);
        if (!id || !title) return;
        var n = typeof s.number === "number" ? Math.max(0, Math.min(99, Math.round(s.number))) : 0;
        list.appendChild(el("li", null, [el("a", { href: "#" + id }, [title])]));
        part.appendChild(el("section", { id: id, class: "tc-section", "aria-labelledby": id + "-title" },
          [el("p", { class: "tc-kicker" }, [(n < 10 ? "0" : "") + n]), el("h3", { id: id + "-title" }, [title])].concat(arr(s.blocks, 40).map(block))));
      });
      content.appendChild(part);
    });
    toc.appendChild(el("a", { class: "tc-toc-req", href: "#request-access" }, ["Request access"]));

    var ra = obj(f.requestAccess);
    var raHref = safeHref(ra.href);
    content.appendChild(el("section", { id: "request-access", class: "tc-section tc-request", "aria-labelledby": "request-access-title" }, [
      el("h2", { id: "request-access-title" }, [str(ra.heading, 200) || "Request access"]),
      el("p", { class: "tc-p" }, ["Email ", el("a", { href: raHref }, [str(ra.email, 200)]), " to request these documents. " + (str(ra.howTo, 500) || "")]),
      el("ul", { class: "tc-list" }, arr(ra.documents, 20).map(obj).filter(function (d) { return d && str(d.title, 200); }).map(function (d) {
        return el("li", null, [el("strong", null, [str(d.title, 200) + "."]), " " + (str(d.description, 500) || "")]);
      })),
      str(ra.review, 500) ? el("p", { class: "tc-p" }, [str(ra.review, 500)]) : null,
      el("p", { class: "tc-p" }, [el("a", { class: "btn btn-primary tc-button", href: raHref }, ["Email a request"])])
    ]));
    fill([el("div", { class: "wrap tc-body" }, [intro]), el("div", { class: "wrap tc-layout" }, [toc, content])]);
    if (location.hash) {
      var target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
    }
  }

  // ── The status ────────────────────────────────────────────────────────────
  var STATES = { operational: 1, degraded: 1, down: 1 };
  var WORD = { operational: "Operational", degraded: "Degraded", down: "Unavailable", unknown: "Unknown" };
  var OVERALL = { operational: "All services operational", degraded: "Some services are degraded", down: "Some services are unavailable", unknown: "Status not known right now" };
  function sstate(v) { return typeof v === "string" && STATES[v] ? v : null; }
  function pctv(v) { return typeof v === "number" && isFinite(v) && v >= 0 && v <= 100 ? Math.floor(v * 100) / 100 : null; }
  function iso(v) { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(v) && !isNaN(Date.parse(v)) ? new Date(Date.parse(v)).toISOString() : null; }
  function pct(n) { return n === null ? "No data" : n.toFixed(2) + "%"; }
  function fmt(i) { return i ? i.slice(0, 16).replace("T", " ") + " UTC" : "not yet"; }
  function duration(min) {
    if (min < 60) return min + " min";
    var h = Math.floor(min / 60), m = min % 60;
    if (h < 48) return m ? h + " h " + m + " min" : h + " h";
    return Math.round(h / 24) + " days";
  }
  function worst(list) {
    if (list.indexOf("down") >= 0) return "down";
    if (list.indexOf("degraded") >= 0) return "degraded";
    if (list.indexOf("unknown") >= 0) return "unknown";
    return "operational";
  }

  /** The monitor's answer, rebuilt from known fields, with the Pulsus services only. */
  function parseStatus(raw) {
    var o = obj(raw);
    if (!o || o.version !== 1 || !Array.isArray(o.components) || !Array.isArray(o.dates)) return null;
    var dates = o.dates.filter(function (d) { return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d); }).slice(-90);
    if (dates.length !== o.dates.length) return null;
    var groups = arr(o.groups, 10).map(obj).filter(function (g) { return g && sid(g.id) && str(g.name, 40); }).map(function (g) { return { id: g.id, name: str(g.name, 40) }; });
    var comps = [];
    arr(o.components, 60).map(obj).forEach(function (x) {
      if (!x || !sid(x.id) || !sid(x.group) || !str(x.name, 60)) return;
      if (!groups.some(function (g) { return g.id === x.group; })) return;
      if (STATUS_IDS.indexOf(x.id) < 0 && STATUS_GROUPS.indexOf(x.group) < 0) return;
      var u = obj(x.uptime) || {}, d = obj(x.daily) || {};
      var du = arr(d.uptime, 90), ds = arr(d.state, 90);
      comps.push({ id: x.id, name: str(x.name, 60), group: x.group, state: sstate(x.state) || "unknown",
        uptime: { h24: pctv(u.h24), d7: pctv(u.d7), d90: pctv(u.d90) },
        daily: dates.map(function (_, i) { return { u: pctv(du[i]), s: sstate(ds[i]) }; }) });
    });
    if (!comps.length) return null;
    var names = {};
    comps.forEach(function (c) { names[c.id] = c.name; });
    var incidents = [];
    arr(o.incidents, 50).map(obj).forEach(function (x) {
      var st = x && sstate(x.state), start = x && iso(x.start);
      if (!x || !names[x.component] || (st !== "degraded" && st !== "down") || !start) return;
      var end = x.end === null ? null : iso(x.end);
      if (x.end !== null && !end) return;
      incidents.push({ name: names[x.component], state: st, start: start, end: end,
        minutes: typeof x.minutes === "number" && isFinite(x.minutes) && x.minutes >= 0 ? Math.round(x.minutes) : 0 });
    });
    return {
      checkedAt: iso(o.checkedAt), stale: o.stale === true,
      interval: typeof o.intervalMinutes === "number" && o.intervalMinutes > 0 && o.intervalMinutes <= 1440 ? Math.round(o.intervalMinutes) : 15,
      overall: o.stale === true ? "unknown" : worst(comps.map(function (c) { return c.state; })),
      dates: dates, groups: groups.filter(function (g) { return comps.some(function (c) { return c.group === g.id; }); }),
      components: comps, incidents: incidents
    };
  }

  function stateTag(s) {
    return el("span", { class: "st-state st-" + s }, [el("span", { class: "st-dot", "aria-hidden": "true" }), WORD[s]]);
  }

  function renderStatus(v, f) {
    var body = el("div", { class: "wrap tc-body" });
    if (!v) {
      body.appendChild(notice("The status can't be shown right now",
        "Our status service could not be reached just now. Please try again shortly, or see the same status on the Tumblehill status page.",
        BRAND_STATUS, "Open the Tumblehill status page"));
    } else {
      body.appendChild(el("div", { class: "st-banner" }, [
        el("p", { class: "st-overall" }, [stateTag(v.overall), el("span", { class: "tc-sr" }, [": "]), el("span", null, [OVERALL[v.overall]])]),
        el("p", { class: "tc-small" }, ["Last scheduled check ", el("time", { datetime: v.checkedAt }, [fmt(v.checkedAt)]), " · checked every " + v.interval + " minutes"])
      ]));
      if (v.stale) body.appendChild(el("p", { class: "tc-notice tc-p" }, ["The scheduled checks have not reported for over an hour, so current states are shown as unknown. The history below is still accurate up to the last check."]));
      v.groups.forEach(function (g) {
        body.appendChild(el("section", { class: "st-group", "aria-labelledby": "grp-" + g.id }, [
          el("h2", { id: "grp-" + g.id }, [g.name]),
          el("ul", { class: "st-list" }, v.components.filter(function (c) { return c.group === g.id; }).map(function (c) {
            var bad = 0, warn = 0, none = 0;
            c.daily.forEach(function (d) { if (d.s === "down") bad++; else if (d.s === "degraded") warn++; else if (d.s === null) none++; });
            var summary = "Last " + v.dates.length + " days: " + pct(c.uptime.d90) + " uptime. " + bad + " day" + (bad === 1 ? "" : "s") + " with an outage, " + warn + " with problems" + (none ? ", " + none + " without data." : ".");
            return el("li", { class: "st-item" }, [
              el("div", { class: "st-head" }, [el("span", { class: "st-name" }, [c.name]), stateTag(c.state)]),
              el("dl", { class: "st-uptime" }, [["24 hours", c.uptime.h24], ["7 days", c.uptime.d7], ["90 days", c.uptime.d90]].map(function (x) {
                return el("div", null, [el("dt", null, [x[0]]), el("dd", null, [pct(x[1])])]);
              })),
              el("div", { class: "st-bars", role: "img", "aria-label": summary }, c.daily.map(function (d, i) {
                return el("span", { class: "st-bar st-bar-" + (d.s || "none"), title: v.dates[i] + ": " + (d.u === null ? "no data" : d.u.toFixed(2) + "% uptime") });
              })),
              el("div", { class: "st-axis", "aria-hidden": "true" }, [el("span", { class: "st-from" }, [v.dates[0]]), el("span", { class: "st-from30" }, ["30 days ago"]), el("span", null, ["Today"])])
            ]);
          }))
        ]));
      });
      body.appendChild(el("p", { class: "st-legend" }, [
        el("span", { class: "st-key st-bar-operational", "aria-hidden": "true" }), " No problems",
        el("span", { class: "st-key st-bar-degraded", "aria-hidden": "true" }), " Slow or partly working",
        el("span", { class: "st-key st-bar-down", "aria-hidden": "true" }), " Outage",
        el("span", { class: "st-key st-bar-none", "aria-hidden": "true" }), " No data"
      ]));
      body.appendChild(el("p", { class: "tc-p" }, ["Uptime is the share of checks in which the service answered. A slow or partly working answer counts as up; no answer or a server error counts as down. Each bar is one day (UTC), " + v.dates[0] + " to " + v.dates[v.dates.length - 1] + "."]));
      body.appendChild(el("section", { class: "st-group", "aria-labelledby": "incidents-title" }, [
        el("h2", { id: "incidents-title" }, ["Recent incidents"]),
        v.incidents.length ? el("ul", { class: "st-incidents" }, v.incidents.map(function (x) {
          return el("li", null, [el("strong", null, [x.name]), " · ", stateTag(x.state), el("br"),
            el("span", { class: "tc-small" }, x.end ? [el("time", { datetime: x.start }, [fmt(x.start)]), " – ", el("time", { datetime: x.end }, [fmt(x.end)]), " · " + duration(x.minutes)]
              : ["Since ", el("time", { datetime: x.start }, [fmt(x.start)]), " · ongoing (" + duration(x.minutes) + " so far)"])]);
        })) : el("p", { class: "tc-p" }, ["No incidents in the last 90 days."]),
        el("p", { class: "tc-p" }, ["An incident is two or more failed checks in a row. A single failed check is not listed."])
      ]));
    }
    var st = feedOk(f) ? obj(f.status) : null;
    if (st) {
      var m = arr(st.maintenance, 20).map(obj).filter(function (x) { return x && str(x.title, 200); });
      body.appendChild(el("section", { class: "st-group", "aria-labelledby": "maintenance-title" }, [
        el("h2", { id: "maintenance-title" }, ["Scheduled maintenance"]),
        m.length ? el("ul", { class: "tc-list" }, m.map(function (x) {
          return el("li", null, [el("strong", null, [str(x.title, 200)]), " · " + (str(x.window, 200) || "") + " · " + (str(x.products, 300) || ""), el("br"), str(x.detail, 1000) || ""]);
        })) : el("p", { class: "tc-p" }, [str(st.noMaintenance, 300) || ""])
      ]));
      if (str(st.serviceLevels, 1000)) body.appendChild(el("section", { class: "st-group", "aria-labelledby": "sla-title" }, [
        el("h2", { id: "sla-title" }, ["Service levels"]), el("p", { class: "tc-p" }, [str(st.serviceLevels, 1000)])
      ]));
    }
    fill([body]);
  }

  var page = root.getAttribute("data-page");
  if (page === "trust") getJson(FEED).then(renderTrust);
  else if (page === "status") Promise.all([getJson(STATUS), getJson(FEED)]).then(function (r) { renderStatus(parseStatus(r[0]), r[1]); });

  // For the tests (tests/trust-pages.test.mjs).
  window.PulsusTrustCenter = { parseStatus: parseStatus, safeHref: safeHref, feedOk: feedOk };
})();
