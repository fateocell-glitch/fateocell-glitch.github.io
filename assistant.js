/* Prototype assistant: DEMO. Scripted questions, no AI, nothing leaves the browser. */
(function () {
  "use strict";
  var dlg = document.getElementById("assistant");
  if (!dlg || typeof dlg.showModal !== "function") {
    document.querySelectorAll("[data-open-assistant]").forEach(function (b) { b.hidden = true; });
    return;
  }
  var log = dlg.querySelector(".as-log");
  var inputBox = dlg.querySelector(".as-input");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var EMAIL = "jasonwu.vc@gmail.com";
  var API = "https://prototype-api.fateocell.workers.dev/";
  var MAX_AI_CALLS = 8; // per dialog session, to protect the free quota
  var FIT = "<style>*{box-sizing:border-box}html,body{max-width:100%;overflow-x:hidden}img,svg,table{max-width:100%}</style>";
  var CSP ='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">';

  var TYPES = {
    "Business website": { kind: "web", features: ["Services", "About us", "Gallery", "Pricing", "Testimonials", "Contact form", "Blog"] },
    "Online store": { kind: "web", features: ["Product catalog", "Search and filters", "Cart and checkout", "Reviews", "Discount codes", "Order tracking"] },
    "Booking site": { kind: "web", features: ["Online booking", "Staff profiles", "Services", "Payments", "Reminders", "Reviews"] },
    "Web app / SaaS": { kind: "app", features: ["Sign up and login", "Dashboard", "Billing", "Team roles", "Notifications", "Admin panel"] },
    "Mobile app": { kind: "phone", features: ["Sign up and login", "Push notifications", "Payments", "Maps", "Chat", "Profile"] }
  };
  var STYLES = {
    Clean: { bg: "#ffffff", fg: "#111827", soft: "#f3f4f6", bar: "#d1d5db", accent: "#2563eb", on: "#ffffff", font: "system-ui,Segoe UI,Arial,sans-serif", r: "10px" },
    Bold: { bg: "#111111", fg: "#ffffff", soft: "#1f1f1f", bar: "#444444", accent: "#facc15", on: "#111111", font: "Impact,Haettenschweiler,'Arial Black',sans-serif", r: "2px" },
    Warm: { bg: "#fbf6ee", fg: "#3b2a1e", soft: "#f1e6d6", bar: "#dac7ad", accent: "#c2613a", on: "#ffffff", font: "Georgia,'Times New Roman',serif", r: "16px" },
    Dark: { bg: "#0b1220", fg: "#e6edf7", soft: "#142038", bar: "#2a3b5e", accent: "#22d3ee", on: "#06222a", font: "system-ui,Segoe UI,Arial,sans-serif", r: "12px" }
  };
  var STYLE_ORDER = ["Clean", "Bold", "Warm", "Dark"];

  var S; // state

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, reduce ? 0 : ms); }); }

  function scrollEnd() { log.scrollTop = log.scrollHeight; }
  function say(text, cls) {
    var m = el("div", "m " + (cls || "bot"), text);
    log.appendChild(m);
    scrollEnd();
    return m;
  }
  function clearInput() { inputBox.textContent = ""; }

  async function bot(text) { await wait(350); return say(text, "bot"); }

  /* ---------- input widgets ---------- */
  function askChips(options) {
    return new Promise(function (resolve) {
      clearInput();
      var wrap = el("div", "chips");
      options.forEach(function (o) {
        var b = el("button", "chip", o);
        b.type = "button";
        b.addEventListener("click", function () { clearInput(); resolve(o); });
        wrap.appendChild(b);
      });
      inputBox.appendChild(wrap);
      wrap.firstChild.focus({ preventScroll: true });
    });
  }
  function askMulti(options) {
    return new Promise(function (resolve) {
      clearInput();
      var wrap = el("div", "chips");
      options.forEach(function (o) {
        var b = el("button", "chip", o);
        b.type = "button";
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", function () {
          var on = b.classList.toggle("on");
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        wrap.appendChild(b);
      });
      var go = el("button", "go", "Continue");
      go.type = "button";
      go.addEventListener("click", function () {
        var picked = [].slice.call(wrap.querySelectorAll(".chip.on")).map(function (b) { return b.textContent; });
        clearInput();
        resolve(picked);
      });
      inputBox.appendChild(wrap);
      inputBox.appendChild(go);
      wrap.firstChild.focus({ preventScroll: true });
    });
  }
  function askText(placeholder, optional) {
    return new Promise(function (resolve) {
      clearInput();
      var f = el("form", "tf");
      var i = el("input");
      i.type = "text";
      i.maxLength = 80;
      i.placeholder = placeholder;
      i.setAttribute("aria-label", placeholder);
      var go = el("button", "go", "Send");
      go.type = "submit";
      f.appendChild(i);
      f.appendChild(go);
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var v = i.value.trim();
        if (!v && !optional) { i.focus(); return; }
        clearInput();
        resolve(v);
      });
      inputBox.appendChild(f);
      i.focus({ preventScroll: true });
    });
  }
  function askRevision() {
    return new Promise(function (resolve) {
      clearInput();
      var wrap = el("div", "chips");
      ["Simpler", "Bolder", "Change style", "More sections", "Looks good"].forEach(function (o) {
        var b = el("button", "chip", o);
        b.type = "button";
        b.addEventListener("click", function () { clearInput(); resolve(o); });
        wrap.appendChild(b);
      });
      var f = el("form", "tf");
      f.style.marginTop = "12px";
      var i = el("input");
      i.type = "text";
      i.maxLength = 120;
      i.placeholder = "Or type a change, e.g. darker, less text";
      i.setAttribute("aria-label", "Type a change");
      var go = el("button", "go", "Send");
      go.type = "submit";
      f.appendChild(i);
      f.appendChild(go);
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var v = i.value.trim();
        if (!v) { i.focus(); return; }
        clearInput();
        resolve(v);
      });
      inputBox.appendChild(wrap);
      inputBox.appendChild(f);
      wrap.firstChild.focus({ preventScroll: true });
    });
  }

  /* ---------- prototype builder (wireframe, placeholder content only) ---------- */
  function bars(widths) {
    return widths.map(function (w) { return '<i class="b" style="width:' + w + '%"></i>'; }).join("");
  }
  function kindOf(f) {
    f = f.toLowerCase();
    if (/pricing|billing|payments|discount/.test(f)) return "pricing";
    if (/contact|booking|sign up|reminders/.test(f)) return "form";
    if (/testimonial|review/.test(f)) return "quotes";
    if (/gallery|catalog|services|staff|profile/.test(f)) return "cards";
    return "feature";
  }
  function section(f, bold) {
    var k = kindOf(f), h = "<section><h2>" + esc(f) + "</h2>";
    if (k === "cards") {
      h += '<div class="g3">' + [1, 2, 3].map(function () { return '<div class="card"><div class="img"></div>' + bars([70, 45]) + "</div>"; }).join("") + "</div>";
    } else if (k === "pricing") {
      h += '<div class="g3">' + ["Basic", "Standard", "Premium"].map(function (n, i) {
        return '<div class="card' + (i === 1 ? " hi" : "") + '"><strong>' + n + '</strong><span class="price">$ - -</span>' + bars([80, 60, 70]) + '<span class="btn sm">Choose</span></div>';
      }).join("") + "</div>";
    } else if (k === "form") {
      h += '<div class="card form">' + '<div class="field"></div><div class="field"></div>' + (/booking/i.test(f) ? '<div class="field"></div>' : '<div class="field tall"></div>') + '<span class="btn">Submit</span></div>';
    } else if (k === "quotes") {
      h += '<div class="g3">' + [1, 2, 3].map(function () { return '<div class="card"><span class="stars">&#9733;&#9733;&#9733;&#9733;&#9733;</span>' + bars([95, 80, 50]) + "</div>"; }).join("") + "</div>";
    } else {
      h += '<div class="g3">' + [1, 2, 3].map(function () { return '<div class="card"><div class="dot"></div>' + bars([65, 90, 55]) + "</div>"; }).join("") + "</div>";
    }
    return h + "</section>";
  }

  function pageCss(t, bold) {
    var hs = bold ? "clamp(34px,7vw,64px)" : "clamp(24px,4.4vw,40px)";
    var bw = bold ? "3px" : "1px";
    return "*{box-sizing:border-box}body{margin:0;background:" + t.bg + ";color:" + t.fg + ";font-family:" + t.font + ";font-size:15px}" +
      "h1,h2{margin:0;font-weight:" + (bold ? 900 : 700) + ";" + (bold ? "text-transform:uppercase;letter-spacing:.01em;" : "") + "}" +
      "h1{font-size:" + hs + ";line-height:1.05}h2{font-size:" + (bold ? "26px" : "20px") + ";margin-bottom:16px}" +
      ".b{display:block;height:8px;margin:8px 0;border-radius:4px;background:" + t.bar + "}" +
      "nav{display:flex;align-items:center;gap:18px;padding:14px 24px;border-bottom:" + bw + " solid " + t.bar + "}" +
      ".logo{font-weight:800;margin-right:auto}nav .b{width:44px;margin:0}" +
      ".btn{display:inline-block;padding:10px 20px;border-radius:" + t.r + ";background:" + t.accent + ";color:" + t.on + ";font-weight:700;font-size:14px}" +
      ".btn.sm{padding:6px 14px;font-size:13px;margin-top:8px}" +
      ".hero{display:grid;grid-template-columns:1.1fr .9fr;gap:28px;align-items:center;padding:" + (bold ? "52px" : "36px") + " 24px}" +
      ".hero p{margin:14px 0 20px;opacity:.75;max-width:30em}" +
      ".img{height:" + (bold ? "190px" : "150px") + ";border-radius:" + t.r + ";background:linear-gradient(135deg," + t.soft + "," + t.bar + ");border:" + bw + " solid " + t.bar + "}" +
      ".card .img{height:84px;margin-bottom:10px}" +
      "section{padding:26px 24px;border-top:" + bw + " solid " + t.bar + "}" +
      ".g3{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}" +
      ".card{padding:14px;border-radius:" + t.r + ";background:" + t.soft + ";border:" + bw + " solid " + t.bar + "}" +
      ".card.hi{outline:2px solid " + t.accent + "}.price{display:block;font-size:22px;font-weight:800;margin:6px 0;color:" + t.accent + "}" +
      ".dot{width:30px;height:30px;border-radius:50%;background:" + t.accent + ";margin-bottom:8px}.stars{color:" + t.accent + ";letter-spacing:2px}" +
      ".form{max-width:420px}.field{height:36px;border-radius:" + t.r + ";background:" + t.bg + ";border:" + bw + " solid " + t.bar + ";margin-bottom:10px}.field.tall{height:70px}" +
      "footer{padding:22px 24px;border-top:" + bw + " solid " + t.bar + ";display:flex;justify-content:space-between;opacity:.7;font-size:13px}" +
      ".dash{display:grid;grid-template-columns:170px 1fr;min-height:420px}.side{padding:16px;background:" + t.soft + ";border-right:" + bw + " solid " + t.bar + "}" +
      ".side .item{padding:8px 10px;border-radius:" + t.r + ";font-size:13px;margin-bottom:4px}.side .item.on{background:" + t.accent + ";color:" + t.on + ";font-weight:700}" +
      ".main{padding:18px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:14px 0}.stat strong{font-size:22px}" +
      ".chart{display:flex;align-items:flex-end;gap:8px;height:120px;padding:12px;border-radius:" + t.r + ";background:" + t.soft + ";border:" + bw + " solid " + t.bar + "}" +
      ".chart i{flex:1;background:" + t.accent + ";border-radius:3px 3px 0 0}" +
      ".phones{display:flex;gap:18px;justify-content:center;flex-wrap:wrap;padding:26px 16px}" +
      ".phone{width:170px;height:330px;border-radius:" + (bold ? "14px" : "26px") + ";border:" + (bold ? "5px" : "3px") + " solid " + t.fg + ";background:" + t.bg + ";padding:12px;overflow:hidden}" +
      ".phone h3{margin:2px 0 10px;font-size:14px}.phone .img{height:70px;margin-bottom:8px}.phone .card{padding:8px;margin-bottom:8px}" +
      ".tabs{display:flex;justify-content:space-around;margin-top:10px}.tabs i{width:16px;height:16px;border-radius:50%;background:" + t.bar + "}.tabs i:first-child{background:" + t.accent + "}" +
      "@media(max-width:560px){.hero,.g3,.dash{grid-template-columns:1fr}.side{display:none}nav .b{display:none}}";
  }

  function buildPrototype() {
    var t = STYLES[S.style], ty = TYPES[S.type], bold = S.bold;
    var feats = S.level < 0 ? S.features.slice(0, 2) : S.features.slice();
    var name = S.name || "Your brand";
    var aud = S.audience || "your customers";
    var body = "";
    if (ty.kind === "web") {
      body += "<nav><span class='logo'>" + esc(name) + "</span>" + bars([100, 100, 100]).replace(/<i/g, "<i") + "<span class='btn sm' style='margin:0'>" + (S.type === "Booking site" ? "Book now" : S.type === "Online store" ? "Cart (0)" : "Contact") + "</span></nav>";
      body += "<div class='hero'><div><h1>" + esc(name) + "</h1><p>A short headline about what you offer " + esc(aud) + ". One clear sentence here.</p><span class='btn'>" + (S.type === "Booking site" ? "Book an appointment" : S.type === "Online store" ? "Shop now" : "Get started") + "</span></div><div class='img'></div></div>";
      feats.forEach(function (f) { body += section(f, bold); });
      if (S.level > 0) {
        body += "<section><h2>How it works</h2><div class='g3'>" + [1, 2, 3].map(function (n) { return "<div class='card'><span class='price'>" + n + "</span>" + bars([70, 90]) + "</div>"; }).join("") + "</div></section>";
        body += "<section><h2>Questions</h2>" + [1, 2, 3].map(function () { return "<div class='card' style='margin-bottom:10px'>" + bars([60]) + "</div>"; }).join("") + "</section>";
      }
      body += "<footer><span>" + esc(name) + "</span><span>Contact &middot; Privacy</span></footer>";
    } else if (ty.kind === "app") {
      var items = ["Overview"].concat(feats);
      body += "<div class='dash'><div class='side'><div class='logo' style='margin-bottom:14px'>" + esc(name) + "</div>" +
        items.map(function (f, i) { return "<div class='item" + (i === 0 ? " on" : "") + "'>" + esc(f) + "</div>"; }).join("") + "</div>" +
        "<div class='main'><h1>Overview</h1><div class='stats'>" + [1, 2, 3].map(function () { return "<div class='card stat'><strong>- -</strong>" + bars([60]) + "</div>"; }).join("") + "</div>" +
        "<div class='chart'>" + [40, 65, 50, 80, 60, 95, 75].map(function (h) { return "<i style='height:" + h + "%'></i>"; }).join("") + "</div>" +
        (S.level >= 0 ? "<div class='card' style='margin-top:12px'>" + bars([90, 80, 85, 70]) + "</div>" : "") +
        (S.level > 0 ? "<div class='card' style='margin-top:12px'>" + bars([85, 60, 75]) + "</div>" : "") +
        "</div></div>";
    } else {
      var scr = feats.slice(0, S.level < 0 ? 2 : 3);
      body += "<div style='text-align:center;padding-top:22px'><h1>" + esc(name) + "</h1><p style='opacity:.7;margin:8px 0 0'>App screens for " + esc(aud) + "</p></div><div class='phones'>";
      body += "<div class='phone'><h3>Home</h3><div class='img'></div><div class='card'>" + bars([80, 55]) + "</div><div class='card'>" + bars([70, 45]) + "</div><div class='tabs'><i></i><i></i><i></i></div></div>";
      scr.forEach(function (f) {
        body += "<div class='phone'><h3>" + esc(f) + "</h3><div class='card'>" + bars([85, 60]) + "</div><div class='card'>" + bars([75, 50]) + "</div>" + (S.level > 0 ? "<div class='card'>" + bars([65, 80]) + "</div>" : "") + "<div class='tabs'><i></i><i></i><i></i></div></div>";
      });
      body += "</div>";
    }
    return "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><style>" + pageCss(t, bold) + "</style></head><body>" + body + "</body></html>";
  }

  function withCsp(html) {
    var head = CSP + FIT;
    if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, function (m) { return m + head; });
    return "<!doctype html><html><head>" + head + "</head><body>" + html + "</body></html>";
  }

  async function generateAI(change) {
    if (S.aiCalls >= MAX_AI_CALLS) throw new Error("limit");
    S.aiCalls++;
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 60000);
    try {
      var body = { type: S.type, name: S.name, audience: S.audience, features: S.features, style: S.style };
      if (change) {
        body.change = change;
        if (S.html && S.html.length <= 24000) body.previous = S.html;
      }
      var res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctl.signal
      });
      if (!res.ok) throw new Error("http " + res.status);
      var data = await res.json();
      if (!data || typeof data.html !== "string" || data.html.length < 200) throw new Error("empty");
      return data.html;
    } finally {
      clearTimeout(timer);
    }
  }

  function showPrototype(caption, html) {
    var m = el("div", "proto");
    var f = document.createElement("iframe");
    f.setAttribute("sandbox", "");
    f.title = "Draft prototype";
    f.srcdoc = html ? withCsp(html) : buildPrototype();
    m.appendChild(f);
    log.appendChild(m);
    var cap = say(caption, "bot");
    log.scrollTop += m.getBoundingClientRect().top - log.getBoundingClientRect().top - 12;
    return cap;
  }

  /* ---------- summary / handoff ---------- */
  function summaryLines() {
    return [
      ["Type", S.type],
      ["Name", S.name || "(not given)"],
      ["Audience", S.audience || "(not given)"],
      ["Features", S.features.length ? S.features.join(", ") : "(none picked)"],
      ["Style", S.style + (S.bold ? ", bolder" : "") + (S.level < 0 ? ", simplified" : S.level > 0 ? ", extra sections" : "")]
    ];
  }
  function showSummary() {
    var m = el("div", "m bot sum");
    summaryLines().forEach(function (r) {
      var p = el("div");
      var b = el("b", null, r[0] + ": ");
      p.appendChild(b);
      p.appendChild(document.createTextNode(r[1]));
      m.appendChild(p);
    });
    log.appendChild(m);
    scrollEnd();
  }
  function mailHref() {
    var body = "Hi Jason Wu Studio,\n\nI used the prototype assistant on your site. My brief:\n\n" +
      summaryLines().map(function (r) { return r[0] + ": " + r[1]; }).join("\n") +
      "\n\nA good time to talk: \n\nThanks,\n";
    return "mailto:" + EMAIL + "?subject=" + encodeURIComponent("Project brief: " + S.type) + "&body=" + encodeURIComponent(body);
  }
  function showHandoff() {
    clearInput();
    var a = el("a", "go big", "Book a call: email this brief");
    a.href = mailHref();
    var close = el("button", "chip", "Back to the page");
    close.type = "button";
    close.addEventListener("click", function () { dlg.close(); });
    var again = el("button", "chip", "Start over");
    again.type = "button";
    again.addEventListener("click", start);
    var wrap = el("div", "chips");
    wrap.appendChild(close);
    wrap.appendChild(again);
    inputBox.appendChild(a);
    inputBox.appendChild(wrap);
    a.focus({ preventScroll: true });
  }

  /* ---------- flow ---------- */
  var run = 0; // cancels a stale flow after restart/close

  function parseRevision(txt) {
    var s = txt.toLowerCase(), hit = null;
    if (/looks good|good|great|love|perfect|done|^yes|^ok|satisf/.test(s) && !/not good|bad/.test(s)) return { a: "done" };
    STYLE_ORDER.forEach(function (n) { if (s.indexOf(n.toLowerCase()) >= 0) hit = n; });
    if (/dark|night/.test(s)) hit = "Dark";
    if (/warm|cozy|friendly/.test(s)) hit = "Warm";
    if (hit) return { a: "style", v: hit };
    if (/simpl|less|minimal|fewer|clean up/.test(s)) return { a: "simpler" };
    if (/bold|big|stronger|louder|punch/.test(s)) return { a: "bolder" };
    if (/more|add|extra/.test(s)) return { a: "more" };
    if (/style|color|colour|look|differ/.test(s)) return { a: "style" };
    return null;
  }

  async function start() {
    var me = ++run;
    var live = function () { return me === run; };
    S = { type: "", name: "", audience: "", features: [], style: "Clean", bold: false, level: 0, ai: false, html: "", aiCalls: 0 };
    log.textContent = "";
    clearInput();

    await bot("Hi! I'll ask a few quick questions, then sketch a draft of your product. What do you want to build?");
    var type = await askChips(Object.keys(TYPES));
    if (!live()) return;
    S.type = type;
    say(type, "user");

    await bot("What is it called? A working name is fine.");
    var name = await askText("e.g. Bluebonnet Bakery");
    if (!live()) return;
    S.name = name;
    say(name, "user");

    await bot("Who is it for? You can skip this.");
    var aud = await askText("e.g. busy parents in Austin (optional)", true);
    if (!live()) return;
    S.audience = aud;
    say(aud || "Skip", "user");

    await bot("Which features matter most? Pick any, then continue.");
    var feats = await askMulti(TYPES[type].features);
    if (!live()) return;
    S.features = feats.length ? feats : TYPES[type].features.slice(0, 3);
    say(feats.length ? feats.join(", ") : "Not sure yet", "user");

    await bot("What look are you after?");
    var st = await askChips(STYLE_ORDER);
    if (!live()) return;
    S.style = st;
    say(st, "user");

    await bot("Here is what I have:");
    showSummary();
    await bot("I can draw the draft with AI. That sends the answers above to an AI model (Cloudflare Workers AI) to generate the page. Our server does not save them. Please don't include personal or confidential details. Or I can use a simple offline sketch that sends nothing.");
    var consent = await askChips(["Yes, draw it with AI", "No, offline sketch"]);
    if (!live()) return;
    say(consent, "user");
    S.ai = consent.indexOf("Yes") === 0;

    var first = false;
    if (S.ai) {
      await bot("Drawing your draft. This can take up to a minute.");
      inputBox.textContent = "";
      try {
        S.html = await generateAI("");
        if (!live()) return;
        first = true;
        showPrototype("AI-generated rough draft with placeholder content, not a quote. What would you change?", S.html);
      } catch (e) {
        if (!live()) return;
        S.ai = false;
        await bot("The AI service is not available right now, so here is the offline sketch instead.");
      }
    }
    if (!first) {
      await bot("Sketching a draft now. Placeholder content only.");
      if (!live()) return;
      showPrototype("This is a rough draft, not a quote. What would you change?");
    }

    while (live()) {
      var ans = await askRevision();
      if (!live()) return;
      say(ans, "user");
      if (S.ai) {
        if (/^(looks good|good|great|perfect|done|yes|ok|okay|love it)[.! ]*$/i.test(ans.trim())) break;
        var change = ans;
        if (ans === "Simpler") change = "Make it simpler with fewer sections.";
        else if (ans === "Bolder") change = "Make it bolder: larger headings, stronger contrast.";
        else if (ans === "More sections") change = "Add two more relevant sections.";
        else if (ans === "Change style") {
          S.style = STYLE_ORDER[(STYLE_ORDER.indexOf(S.style) + 1) % STYLE_ORDER.length];
          change = "Restyle the whole page in the " + S.style + " style.";
        }
        await bot("Updating the draft. This can take up to a minute.");
        inputBox.textContent = "";
        try {
          S.html = await generateAI(change);
          if (!live()) return;
          showPrototype("Updated draft.", S.html);
        } catch (e) {
          if (!live()) return;
          var limited = e && e.message === "limit";
          S.ai = false;
          await bot(limited ? "That is the AI limit for one session. I'll switch to the offline sketch; you can restart for more." : "The AI service did not respond, so I'll switch to the offline sketch.");
          showPrototype("Offline sketch.");
        }
        continue;
      }
      var r = parseRevision(ans);
      var note;
      if (!r) {
        await bot("In offline mode I understand: simpler, bolder, a different style, more sections, or looks good. Try one of those.");
        continue;
      }
      if (r.a === "done") break;
      if (r.a === "simpler") { S.level = Math.max(-1, S.level - 1); S.bold = false; note = S.level < 0 ? "Simplified: fewer sections." : "Back to the standard layout."; }
      if (r.a === "bolder") { S.bold = true; note = "Bigger type and heavier lines."; }
      if (r.a === "more") { S.level = Math.min(1, S.level + 1); note = S.level > 0 ? "Added more sections." : "Restored all sections."; }
      if (r.a === "style") {
        S.style = r.v || STYLE_ORDER[(STYLE_ORDER.indexOf(S.style) + 1) % STYLE_ORDER.length];
        note = "Switched to the " + S.style + " style.";
      }
      await bot(note);
      showPrototype("Updated draft.");
    }

    await bot("Great. Here is your brief:");
    showSummary();
    await bot("Next step is a short call with our team to turn this draft into a fixed-price plan. Booking calendar is coming soon, so for now the button emails this brief to us. Your email app opens and you choose whether to send it.");
    showHandoff();
  }

  /* ---------- open / close ---------- */
  function open() {
    if (!dlg.open) dlg.showModal();
    if (!log.hasChildNodes()) start();
  }
  document.querySelectorAll("[data-open-assistant]").forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); open(); });
  });
  dlg.querySelector(".as-close").addEventListener("click", function () { dlg.close(); });
  dlg.querySelector(".as-restart").addEventListener("click", start);
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
})();
