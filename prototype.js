/* Polished prototype renderer.
   Input: the visitor's brief + plain-text copy (from the AI or defaults).
   Output: one self-contained HTML string. Every dynamic value is escaped here,
   and no scripts or external resources are ever emitted. */
(function (g) {
  "use strict";

  var SYS = "'Segoe UI',system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif";
  var THEMES = {
    Clean: { bg: "#ffffff", alt: "#f4f6fb", fg: "#0f172a", muted: "#566074", card: "#ffffff", line: "#e3e8f1", acc: "#2563eb", acc2: "#7c3aed", ink: "#ffffff", r: "14px", fh: SYS, fb: SYS, hw: 750, upper: 0, sh: "0 12px 32px -14px rgba(15,23,42,.22)" },
    Bold: { bg: "#0a0a0a", alt: "#131313", fg: "#ffffff", muted: "#bdbdbd", card: "#171717", line: "#2e2e2e", acc: "#facc15", acc2: "#fb923c", ink: "#0a0a0a", r: "4px", fh: "Impact,Haettenschweiler,'Arial Black',sans-serif", fb: SYS, hw: 900, upper: 1, sh: "none" },
    Warm: { bg: "#fbf5ec", alt: "#f3e8d8", fg: "#3a2a1d", muted: "#715b49", card: "#fffaf2", line: "#e6d5bc", acc: "#c2613a", acc2: "#a63d2f", ink: "#ffffff", r: "20px", fh: "Georgia,'Times New Roman',serif", fb: SYS, hw: 700, upper: 0, sh: "0 14px 30px -16px rgba(90,50,20,.35)" },
    Dark: { bg: "#0b1220", alt: "#0f1a2e", fg: "#e8eefb", muted: "#9eacc8", card: "#122038", line: "#22334f", acc: "#22d3ee", acc2: "#818cf8", ink: "#04222b", r: "14px", fh: SYS, fb: SYS, hw: 750, upper: 0, sh: "0 14px 34px -16px rgba(0,0,0,.7)" }
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function cut(s, n) {
    s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  }
  function arr(a, n) { return Array.isArray(a) ? a.slice(0, n) : []; }
  function bars(ws) {
    return ws.map(function (w) { return '<i class="b" style="width:' + w + '%"></i>'; }).join("");
  }
  function fill(tpl, t) {
    return tpl.replace(/\$(\w+)\$/g, function (m, k) { return t[k] != null ? t[k] : m; });
  }

  /* ---------- copy: clean and fill gaps ---------- */
  function norm(brief, c) {
    c = c && typeof c === "object" ? c : {};
    var name = cut(brief.name, 60) || "Your brand";
    var items = arr(c.items, 4).map(function (x) {
      return { title: cut(x && x.title, 40), text: cut(x && x.text, 150) };
    }).filter(function (x) { return x.title; });
    if (!items.length) {
      items = arr(brief.features, 3).map(function (f) { return { title: cut(f, 40), text: "" }; });
    }
    var nav = arr(c.nav, 4).map(function (x) { return cut(x, 16); }).filter(Boolean);
    if (!nav.length) nav = ["Home", "About", "Contact"];
    return {
      headline: cut(c.headline, 90) || name,
      subhead: cut(c.subhead, 200),
      cta: cut(c.cta, 28) || "Get started",
      nav: nav,
      itemsTitle: cut(c.itemsTitle, 40) || "What we offer",
      items: items,
      steps: arr(c.steps, 3).map(function (x) { return { title: cut(x && x.title, 30), text: cut(x && x.text, 110) }; }).filter(function (x) { return x.title; }),
      faq: arr(c.faq, 3).map(function (x) { return { q: cut(x && x.q, 90), a: cut(x && x.a, 200) }; }).filter(function (x) { return x.q; }),
      closing: cut(c.closing, 90) || "Ready when you are"
    };
  }

  /* ---------- css ---------- */
  var BASE =
    "*{box-sizing:border-box}body{margin:0;background:$bg$;color:$fg$;font:16px/1.6 $fb$;-webkit-font-smoothing:antialiased}" +
    "h1,h2,h3{font-family:$fh$;margin:0;line-height:1.1;font-weight:$hw$;$hcase$}p{margin:0}i{font-style:normal}" +
    ".wrap{max-width:1040px;margin:0 auto;padding:0 24px}" +
    ".b{display:block;height:8px;margin:8px 0;border-radius:4px;background:$line$}" +
    ".btn{display:inline-block;padding:12px 22px;border-radius:$r$;background:$acc$;color:$ink$;font-weight:700;font-size:15px}" +
    ".btn.ghost{background:transparent;color:$fg$;border:1px solid $line$}.btn.sm{padding:8px 16px;font-size:14px}" +
    ".logo{font-family:$fh$;font-weight:800;font-size:19px}" +
    ".card{background:$card$;border:1px solid $line$;border-radius:$r$;padding:22px;box-shadow:$sh$}" +
    ".card h3{font-size:19px;margin:14px 0 6px}.card p{color:$muted$;font-size:15px}" +
    ".ic{width:44px;height:44px;border-radius:calc($r$*.8);display:grid;place-items:center;background:linear-gradient(135deg,$acc$,$acc2$);color:$ink$;font-weight:800}";

  var WEB =
    "nav .wrap{display:flex;align-items:center;gap:26px;height:68px}nav .logo{margin-right:auto}nav .l{color:$muted$;font-size:14px}" +
    ".hero{padding:60px 0 54px}.hero .wrap{display:grid;grid-template-columns:1.05fr .95fr;gap:40px;align-items:center}" +
    ".hero h1{font-size:$H$}.hero p.sub{color:$muted$;font-size:18px;margin:18px 0 26px;max-width:32em}.btns{display:flex;gap:12px;flex-wrap:wrap}" +
    ".art{position:relative;aspect-ratio:4/3.2;border-radius:calc($r$ + 8px);background:linear-gradient(135deg,$acc$,$acc2$);overflow:hidden;box-shadow:$sh$}" +
    ".art .c1{position:absolute;width:56%;aspect-ratio:1;border-radius:50%;background:rgba(255,255,255,.2);right:-14%;top:-20%}" +
    ".art .c2{position:absolute;width:62%;aspect-ratio:1;border-radius:50%;background:rgba(0,0,0,.12);left:-16%;bottom:-26%}" +
    ".art .mock{position:absolute;left:11%;right:11%;top:20%;bottom:16%;background:rgba(255,255,255,.94);border-radius:$r$;padding:18px}" +
    ".mock .b{background:#dbe1ee}.mock .pill{width:38%;height:22px;border-radius:999px;background:$acc$;margin-top:14px}" +
    "section{padding:56px 0}section.alt{background:$alt$}" +
    "h2{font-size:clamp(24px,3.4vw,34px);margin-bottom:26px}" +
    ".grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:18px}" +
    ".tier .price{font:800 34px/1.1 $fh$;margin:10px 0 12px;color:$acc$}.tier.hi{border-color:$acc$;box-shadow:0 0 0 2px $acc$}" +
    ".gal{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.gal i{display:block;aspect-ratio:1;border-radius:$r$;background:linear-gradient(135deg,$acc$,$acc2$);opacity:.85}.gal i:nth-child(even){opacity:.4}" +
    ".stars{color:$acc$;letter-spacing:3px;font-size:15px}.ph{color:$muted$;font-style:italic;margin:10px 0 6px}" +
    ".form{max-width:460px}.field{height:44px;border-radius:calc($r$*.7);background:$bg$;border:1px solid $line$;margin-bottom:12px;padding:10px 14px;color:$muted$;font-size:14px}.field.tall{height:92px}" +
    ".steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:22px}.step .n{font:800 42px/1 $fh$;color:$acc$;margin-bottom:8px}.step h3{font-size:19px;margin-bottom:6px}.step p{color:$muted$;font-size:15px}" +
    "details{border:1px solid $line$;border-radius:$r$;padding:14px 18px;margin-bottom:10px;background:$card$}summary{cursor:pointer;font-weight:600}details p{color:$muted$;margin-top:8px;font-size:15px}" +
    ".band{padding:20px 24px 56px}.band .in{max-width:1040px;margin:0 auto;border-radius:calc($r$ + 8px);padding:46px 28px;text-align:center;background:linear-gradient(135deg,$acc$,$acc2$);color:$ink$}" +
    ".band h2{margin:0 0 20px}.band .btn{background:$ink$;color:$acc$}" +
    "footer{padding:26px 0;color:$muted$;font-size:13px;border-top:1px solid $line$}footer .wrap{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}" +
    "@media(max-width:640px){.hero{padding:34px 0}.hero .wrap{grid-template-columns:1fr}nav .l{display:none}section{padding:40px 0}.gal{grid-template-columns:repeat(2,1fr)}}";

  var APP =
    ".app{display:grid;grid-template-columns:210px 1fr;min-height:560px}" +
    ".side{background:$alt$;border-right:1px solid $line$;padding:22px 14px}.side .logo{display:block;margin:0 8px 20px}" +
    ".it{padding:9px 12px;border-radius:calc($r$*.7);font-size:14px;color:$muted$;margin-bottom:4px}.it.on{background:$acc$;color:$ink$;font-weight:700}" +
    ".main{padding:28px}.main h1{font-size:clamp(24px,3.4vw,36px)}.main p.sub{color:$muted$;margin-top:8px;max-width:36em}" +
    ".stats{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:22px 0}.stat{padding:18px}.stat .v{font:800 28px/1.2 $fh$;color:$acc$}.stat .l{color:$muted$;font-size:13px}" +
    ".chart{display:flex;align-items:flex-end;gap:10px;height:150px;padding:18px;margin-bottom:22px}.chart i{flex:1;border-radius:6px 6px 0 0;background:linear-gradient(180deg,$acc$,$acc2$)}" +
    ".row{display:flex;align-items:center;gap:14px;padding:14px 18px;margin-bottom:10px}.row .t{flex:1}.row .t b{display:block;font-size:15px}.row .t span{color:$muted$;font-size:13.5px}" +
    ".tag{font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:$acc$;color:$ink$}" +
    "@media(max-width:640px){.app{grid-template-columns:1fr}.side{display:none}.stats{grid-template-columns:1fr}.main{padding:20px}}";

  var PHONE =
    ".top{text-align:center;padding:42px 24px 6px}.top h1{font-size:$H$}.top p{color:$muted$;max-width:34em;margin:14px auto 0;font-size:17px}" +
    ".phones{display:flex;gap:24px;justify-content:center;flex-wrap:wrap;padding:30px 16px 52px}" +
    ".phone{width:205px;height:410px;border-radius:calc($r$ + 18px);border:7px solid $fg$;background:$bg$;overflow:hidden;display:flex;flex-direction:column;box-shadow:$sh$}" +
    ".notch{height:24px;display:flex;justify-content:center;align-items:center}.notch i{width:58px;height:6px;border-radius:3px;background:$line$}" +
    ".pb{flex:1;padding:6px 12px 10px;overflow:hidden}.pb h3{font-size:16px;margin-bottom:10px}" +
    ".hm{height:96px;border-radius:$r$;background:linear-gradient(135deg,$acc$,$acc2$);margin-bottom:10px}" +
    ".pr{background:$card$;border:1px solid $line$;border-radius:calc($r$*.8);padding:9px 10px;margin-bottom:8px}.pr b{display:block;font-size:12.5px}.pr span{display:block;font-size:11.5px;color:$muted$;line-height:1.35;margin-top:2px}" +
    ".pbtn{display:block;text-align:center;padding:9px;border-radius:$r$;background:$acc$;color:$ink$;font-weight:700;font-size:13px;margin-top:6px}" +
    ".tabs{display:flex;justify-content:space-around;padding:11px;border-top:1px solid $line$}.tabs i{width:18px;height:18px;border-radius:50%;background:$line$}.tabs i:first-child{background:$acc$}" +
    ".cap{text-align:center;color:$muted$;font-size:13px;margin-top:-30px;padding-bottom:30px}";

  /* ---------- web (business site, store, booking) ---------- */
  function webBody(b, c, o) {
    var feats = arr(b.features, 10);
    var kinds = [];
    feats.forEach(function (f) {
      var s = String(f).toLowerCase(), k = null;
      if (/pricing/.test(s)) k = "pricing";
      else if (/gallery/.test(s)) k = "gallery";
      else if (/testimonial|review/.test(s)) k = "reviews";
      else if (/contact form/.test(s)) k = "contact";
      else if (/online booking/.test(s)) k = "booking";
      if (k && kinds.indexOf(k) < 0) kinds.push(k);
    });
    kinds = kinds.slice(0, 3);

    var n = 0;
    function sec(inner) {
      n++;
      return '<section class="' + (n % 2 === 0 ? "alt" : "") + '"><div class="wrap">' + inner + "</div></section>";
    }

    var h = '<nav><div class="wrap"><span class="logo">' + esc(b.name || "Your brand") + "</span>" +
      c.nav.map(function (x) { return '<span class="l">' + esc(x) + "</span>"; }).join("") +
      '<span class="btn sm">' + esc(c.cta) + "</span></div></nav>";

    h += '<div class="hero"><div class="wrap"><div><h1>' + esc(c.headline) + "</h1>" +
      (c.subhead ? '<p class="sub">' + esc(c.subhead) + "</p>" : "") +
      '<div class="btns"><span class="btn">' + esc(c.cta) + '</span><span class="btn ghost">Learn more</span></div></div>' +
      '<div class="art"><i class="c1"></i><i class="c2"></i><div class="mock">' + bars([55, 90, 80, 65]) + '<div class="pill"></div></div></div></div></div>';

    if (c.items.length) {
      h += sec("<h2>" + esc(c.itemsTitle) + '</h2><div class="grid">' + c.items.map(function (x, i) {
        return '<div class="card"><div class="ic">' + (i + 1) + "</div><h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div>";
      }).join("") + "</div>");
    }

    if (o.level >= 0) {
      kinds.forEach(function (k) {
        if (k === "pricing") {
          h += sec("<h2>Pricing</h2><div class=\"grid\">" + ["Basic", "Standard", "Premium"].map(function (nm, i) {
            return '<div class="card tier' + (i === 1 ? " hi" : "") + '"><h3 style="margin-top:0">' + nm + '</h3><div class="price">$ - -</div>' + bars([80, 62, 72]) + '<span class="btn sm" style="margin-top:10px">Choose</span></div>';
          }).join("") + "</div>");
        } else if (k === "gallery") {
          h += sec("<h2>Gallery</h2><div class=\"gal\"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>");
        } else if (k === "reviews") {
          h += sec("<h2>What customers say</h2><div class=\"grid\">" + [1, 2, 3].map(function () {
            return '<div class="card"><div class="stars">★★★★★</div><p class="ph">Customer review goes here.</p>' + bars([40]) + "</div>";
          }).join("") + "</div>");
        } else if (k === "contact" || k === "booking") {
          h += sec("<h2>" + (k === "booking" ? "Book an appointment" : "Get in touch") + '</h2><div class="card form"><div class="field">Name</div><div class="field">Email</div>' +
            (k === "booking" ? '<div class="field">Preferred date and time</div>' : '<div class="field tall">Message</div>') +
            '<span class="btn">' + (k === "booking" ? "Book now" : "Send") + "</span></div>");
        }
      });
    }

    if (o.level >= 0 && c.steps.length) {
      h += sec("<h2>How it works</h2><div class=\"steps\">" + c.steps.map(function (x, i) {
        return '<div class="step"><div class="n">' + (i + 1) + "</div><h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div>";
      }).join("") + "</div>");
    }
    if (o.level > 0 && c.faq.length) {
      h += sec("<h2>Questions</h2>" + c.faq.map(function (x, i) {
        return "<details" + (i === 0 ? " open" : "") + "><summary>" + esc(x.q) + "</summary><p>" + esc(x.a) + "</p></details>";
      }).join(""));
    }

    h += '<div class="band"><div class="in"><h2>' + esc(c.closing) + '</h2><span class="btn">' + esc(c.cta) + "</span></div></div>";
    h += '<footer><div class="wrap"><span>' + esc(b.name || "Your brand") + "</span><span>Draft prototype, placeholder content</span></div></footer>";
    return h;
  }

  /* ---------- web app / SaaS ---------- */
  function appBody(b, c, o) {
    var names = arr(b.features, 5);
    var items = c.items;
    var side = '<div class="side"><span class="logo">' + esc(b.name || "Your app") + '</span><div class="it on">Overview</div>' +
      names.map(function (f) { return '<div class="it">' + esc(cut(f, 24)) + "</div>"; }).join("") + "</div>";
    var stats = items.slice(0, 3).map(function (x) {
      return '<div class="card stat"><div class="v">- -</div><div class="l">' + esc(x.title) + "</div></div>";
    }).join("");
    var rows = o.level < 0 ? "" : items.map(function (x, i) {
      return '<div class="card row"><div class="ic">' + (i + 1) + '</div><div class="t"><b>' + esc(x.title) + "</b><span>" + esc(x.text) + '</span></div><span class="tag">Active</span></div>';
    }).join("");
    var chart = o.level < 0 ? "" : '<div class="card chart">' + [40, 62, 48, 80, 58, 94, 72].map(function (v) { return '<i style="height:' + v + '%"></i>'; }).join("") + "</div>";
    return '<div class="app">' + side + '<div class="main"><h1>' + esc(c.headline) + "</h1>" +
      (c.subhead ? '<p class="sub">' + esc(c.subhead) + "</p>" : "") +
      '<div class="stats">' + stats + "</div>" + chart + rows +
      '<span class="btn" style="margin-top:8px">' + esc(c.cta) + "</span></div></div>";
  }

  /* ---------- mobile app ---------- */
  function phoneBody(b, c, o) {
    var tabs = '<div class="tabs"><i></i><i></i><i></i><i></i></div>';
    function phone(inner) { return '<div class="phone"><div class="notch"><i></i></div><div class="pb">' + inner + "</div>" + tabs + "</div>"; }
    var home = phone('<h3>' + esc(cut(b.name || "Your app", 22)) + '</h3><div class="hm"></div><div class="pr"><b>' + esc(cut(c.headline, 40)) + "</b><span>" + esc(cut(c.subhead, 70)) + '</span></div><span class="pbtn">' + esc(cut(c.cta, 20)) + "</span>");
    var count = o.level < 0 ? 1 : o.level > 0 ? 4 : 3;
    var screens = c.items.slice(0, count).map(function (x) {
      return phone("<h3>" + esc(cut(x.title, 24)) + '</h3><div class="hm" style="height:70px"></div><div class="pr"><b>' + esc(cut(x.title, 30)) + "</b><span>" + esc(cut(x.text, 90)) + '</span></div><div class="pr">' + bars([80, 55]) + '</div><div class="pr">' + bars([70, 45]) + "</div>");
    }).join("");
    return '<div class="top"><h1>' + esc(c.headline) + "</h1>" + (c.subhead ? "<p>" + esc(c.subhead) + "</p>" : "") + '</div><div class="phones">' + home + screens + "</div>";
  }

  function build(brief, content, opts) {
    brief = brief || {};
    opts = opts || {};
    var t = {};
    var base = THEMES[opts.style] || THEMES.Clean;
    Object.keys(base).forEach(function (k) { t[k] = base[k]; });
    t.H = opts.bold ? "clamp(40px,8vw,78px)" : "clamp(30px,5vw,52px)";
    t.hcase = t.upper ? "text-transform:uppercase;letter-spacing:.01em" : "letter-spacing:-.02em";
    var o = { level: typeof opts.level === "number" ? opts.level : 0 };
    var c = norm(brief, content);
    var kind = brief.type === "Web app / SaaS" ? "app" : brief.type === "Mobile app" ? "phone" : "web";
    var css = fill(BASE + (kind === "web" ? WEB : kind === "app" ? APP : PHONE), t);
    var body = kind === "web" ? webBody(brief, c, o) : kind === "app" ? appBody(brief, c, o) : phoneBody(brief, c, o);
    return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + esc(brief.name || "Draft") + "</title><style>" + css + "</style></head><body>" + body + "</body></html>";
  }

  g.ProtoRender = { build: build, themes: Object.keys(THEMES) };
})(window);
