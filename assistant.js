/* Prototype assistant (beta). AI writes the copy, a fixed template renders the page. */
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
  var CSP_TAG = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">';

  var TYPES = {
    "Business website": { kind: "web", features: ["Services", "About us", "Gallery", "Pricing", "Testimonials", "Contact form", "Blog"] },
    "Online store": { kind: "web", features: ["Product catalog", "Search and filters", "Cart and checkout", "Reviews", "Discount codes", "Order tracking"] },
    "Booking site": { kind: "web", features: ["Online booking", "Staff profiles", "Services", "Payments", "Reminders", "Reviews"] },
    "Web app / SaaS": { kind: "app", features: ["Sign up and login", "Dashboard", "Billing", "Team roles", "Notifications", "Admin panel"] },
    "Mobile app": { kind: "phone", features: ["Sign up and login", "Push notifications", "Payments", "Maps", "Chat", "Profile"] }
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

  /* ---------- prototype: AI writes copy, a fixed template renders it ---------- */
  function briefOf() {
    return { type: S.type, name: S.name, audience: S.audience, features: S.features, style: S.style };
  }
  function defaultCopy() {
    var aud = S.audience || "your customers";
    var kind = TYPES[S.type].kind;
    var cta = S.type === "Booking site" ? "Book now" : S.type === "Online store" ? "Shop now" : kind === "web" ? "Get in touch" : "Get started";
    return {
      headline: S.name || "Your brand",
      subhead: "One clear sentence about what you offer " + aud + ".",
      cta: cta,
      nav: ["Home", "About", "Contact"],
      itemsTitle: kind === "web" ? "What we offer" : "Key features",
      items: S.features.slice(0, 3).map(function (f) { return { title: f, text: "Short description of this feature goes here." }; }),
      steps: [{ title: "Tell us", text: "Share what you need." }, { title: "We build", text: "A first version, fast." }, { title: "You launch", text: "Go live and grow." }],
      faq: [{ q: "How long does it take?", a: "Answer goes here." }, { q: "What does it cost?", a: "Answer goes here." }],
      closing: "Ready when you are"
    };
  }
  var rendererPromise = null;
  function ensureRenderer() {
    if (window.ProtoRender) return Promise.resolve();
    if (!rendererPromise) {
      rendererPromise = new Promise(function (resolve, reject) {
        var sc = document.createElement("script");
        sc.src = "prototype.js?v=" + Date.now();
        sc.onload = function () { window.ProtoRender ? resolve() : reject(new Error("renderer")); };
        sc.onerror = function () { rendererPromise = null; reject(new Error("renderer")); };
        document.head.appendChild(sc);
      });
    }
    return rendererPromise;
  }
  function renderHtml() {
    return window.ProtoRender.build(briefOf(), S.copy || defaultCopy(), { style: S.style, bold: S.bold, level: S.level });
  }

  async function generateAI(change) {
    if (S.aiCalls >= MAX_AI_CALLS) throw new Error("limit");
    S.aiCalls++;
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 60000);
    try {
      var body = briefOf();
      if (change) {
        body.change = change;
        if (S.copy) body.previous = S.copy;
      }
      var res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctl.signal
      });
      if (!res.ok) throw new Error("http " + res.status);
      var data = await res.json();
      if (!data || !data.copy || typeof data.copy.headline !== "string") throw new Error("empty");
      return data.copy;
    } finally {
      clearTimeout(timer);
    }
  }

  function showPrototype(caption) {
    var m = el("div", "proto");
    var f = document.createElement("iframe");
    f.setAttribute("sandbox", "");
    f.title = "Draft prototype";
    f.srcdoc = CSP_TAG + renderHtml();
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
  function reason(e) {
    var m = e && e.name === "AbortError" ? "timeout" : (e && e.message) || "unknown";
    return String(m).slice(0, 40);
  }
  function fail() {
    clearInput();
    var wrap = el("div", "chips");
    var a = el("a", "go big", "Email us instead");
    a.href = "mailto:" + EMAIL;
    var again = el("button", "chip", "Try again");
    again.type = "button";
    again.addEventListener("click", start);
    wrap.appendChild(again);
    inputBox.appendChild(a);
    inputBox.appendChild(wrap);
  }
  var run = 0; // cancels a stale flow after restart/close

  var CHIP_ACTIONS = { "Simpler": "simpler", "Bolder": "bolder", "Change style": "style", "More sections": "more", "Looks good": "done" };
  function parseRevision(txt) {
    var t = txt.trim();
    if (CHIP_ACTIONS[t]) return { a: CHIP_ACTIONS[t] };
    var s = t.toLowerCase();
    // Free text. With AI on, only a short "I am happy" phrase is handled here; everything else goes to the AI.
    if (/^(looks good|good|great|perfect|done|yes|ok|okay|love it|all good|that.?s (good|great|perfect))[.! ]*$/.test(s)) return { a: "done" };
    if (S.ai) return null;
    // Offline mode only: simple keyword matching
    var hit = null;
    STYLE_ORDER.forEach(function (n) { if (s.indexOf(n.toLowerCase()) >= 0) hit = n; });
    if (/\bdark\b|night/.test(s)) hit = "Dark";
    if (/\bwarm\b|cozy/.test(s)) hit = "Warm";
    if (hit) return { a: "style", v: hit };
    if (/simpl|less|minimal|fewer/.test(s)) return { a: "simpler" };
    if (/bold|bigger|stronger|louder|punch/.test(s)) return { a: "bolder" };
    if (/\bmore\b|\badd\b|extra/.test(s)) return { a: "more" };
    if (/style|colou?r|differ/.test(s)) return { a: "style" };
    return null;
  }

  async function start() {
    var me = ++run;
    var live = function () { return me === run; };
    S = { type: "", name: "", audience: "", features: [], style: "Clean", bold: false, level: 0, ai: false, copy: null, aiCalls: 0 };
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
      await bot("Writing your draft. This usually takes about 10 seconds.");
      inputBox.textContent = "";
      try {
        S.copy = await generateAI("");
      } catch (e) {
        if (!live()) return;
        S.ai = false;
        S.copy = null;
        if (window.console) console.warn("prototype assistant: AI request failed", e);
        await bot("The AI service is not available right now (" + reason(e) + "), so here is the offline sketch instead.");
      }
      if (!live()) return;
      if (S.ai) {
        try {
          await ensureRenderer();
          showPrototype("AI-written rough draft with placeholder visuals, not a quote. What would you change?");
          first = true;
        } catch (e) {
          if (!live()) return;
          if (window.console) console.warn("prototype assistant: render failed", e);
          await bot("The AI wrote your copy, but the page preview could not load (" + reason(e) + "). Please reload the page (Ctrl+F5) and try again.");
          return fail();
        }
      }
    }
    if (!first) {
      await bot("Sketching a draft now. Placeholder content only.");
      if (!live()) return;
      try {
        await ensureRenderer();
        showPrototype("This is a rough draft, not a quote. What would you change?");
      } catch (e) {
        await bot("The page preview could not load. Please reload the page (Ctrl+F5) and try again.");
        return fail();
      }
    }

    while (live()) {
      var ans = await askRevision();
      if (!live()) return;
      say(ans, "user");
      var r = parseRevision(ans);
      var note = "";
      if (r && r.a === "done") break;
      if (r && r.a === "simpler") { S.level = Math.max(-1, S.level - 1); S.bold = false; note = S.level < 0 ? "Simplified: fewer sections." : "Back to the standard layout."; }
      else if (r && r.a === "bolder") { S.bold = true; note = "Bigger type and a stronger look."; }
      else if (r && r.a === "more") { S.level = Math.min(1, S.level + 1); note = S.level > 0 ? "Added more sections." : "Restored all sections."; }
      else if (r && r.a === "style") {
        S.style = r.v || STYLE_ORDER[(STYLE_ORDER.indexOf(S.style) + 1) % STYLE_ORDER.length];
        note = "Switched to the " + S.style + " style.";
      } else if (S.ai) {
        // free-text change request: ask the AI to rewrite the copy
        await bot("Rewriting the copy. This usually takes about 10 seconds.");
        inputBox.textContent = "";
        try {
          S.copy = await generateAI(ans);
          if (!live()) return;
          await ensureRenderer();
          showPrototype("Updated draft.");
        } catch (e) {
          if (!live()) return;
          var limited = e && e.message === "limit";
          await bot(limited ? "That is the AI limit for one session. You can still change the layout and style, or restart for more." : "The AI service did not respond. The draft is unchanged; you can still change the layout and style.");
        }
        continue;
      } else {
        await bot("In offline mode I understand: simpler, bolder, a different style, more sections, or looks good. Try one of those.");
        continue;
      }
      await bot(note);
      try { await ensureRenderer(); showPrototype("Updated draft."); }
      catch (e) { await bot("The page preview could not load. Please reload the page (Ctrl+F5)."); return fail(); }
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
