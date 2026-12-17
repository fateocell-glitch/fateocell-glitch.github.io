/* Prototype assistant (beta). The visitor describes a project in their own words; an AI model asks
   a short question or designs a draft page. The draft is shown in a sandboxed iframe. */
(function () {
  "use strict";
  var dlg = document.getElementById("assistant");
  if (!dlg || typeof dlg.showModal !== "function") {
    document.querySelectorAll("[data-open-assistant]").forEach(function (b) { b.hidden = true; });
    return;
  }
  var log = dlg.querySelector(".as-log");
  var inputBox = dlg.querySelector(".as-input");
  var EMAIL = "jasonwu.vc@gmail.com";
  var API = "https://prototype-api.fateocell.workers.dev/";
  var MAX_AI_CALLS = 10;   // per dialog session
  var REQUEST_TIMEOUT = 130000;
  // The preview is isolated: no scripts, no network, only inline styles and data: images.
  var HEAD_ADD = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">' +
    "<style>*{box-sizing:border-box}html,body{max-width:100%;overflow-x:hidden}img,svg{max-width:100%}</style>";

  var EXAMPLES = ["A BBQ restaurant in Austin", "A booking app for a dental clinic", "A dashboard for freelancers"];
  var REVISIONS = {
    "Simpler": "Make it simpler: fewer sections and less text.",
    "Bolder": "Make it bolder: larger headlines, stronger contrast and more striking visuals, same blue style.",
    "More sections": "Add two more useful sections for this business.",
    "Different layout": "Try a noticeably different layout and visual concept for the same content, same blue style."
  };
  var HAPPY = /^(looks good|good|great|perfect|done|yes|ok|okay|love it|all good|that.?s (good|great|perfect))[.! ]*$/i;

  var S;       // state
  var run = 0; // cancels a stale flow after restart or close

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function scrollEnd() { log.scrollTop = log.scrollHeight; }
  function say(text, cls) {
    var m = el("div", "m " + (cls || "bot"), text);
    log.appendChild(m);
    scrollEnd();
    return m;
  }
  function clearInput() { inputBox.textContent = ""; }

  /* ---------- input: optional chips plus a text box ---------- */
  function askInput(placeholder, chips, maxLen) {
    return new Promise(function (resolve) {
      clearInput();
      if (chips && chips.length) {
        var wrap = el("div", "chips");
        chips.forEach(function (o) {
          var b = el("button", "chip", o);
          b.type = "button";
          b.addEventListener("click", function () { clearInput(); resolve(o); });
          wrap.appendChild(b);
        });
        inputBox.appendChild(wrap);
      }
      var f = el("form", "tf");
      if (chips && chips.length) f.style.marginTop = "12px";
      var t = document.createElement("textarea");
      t.rows = 2;
      t.maxLength = maxLen || 600;
      t.placeholder = placeholder;
      t.setAttribute("aria-label", placeholder);
      var go = el("button", "go", "Send");
      go.type = "submit";
      f.appendChild(t);
      f.appendChild(go);
      function send() {
        var v = t.value.trim();
        if (!v) { t.focus(); return; }
        clearInput();
        resolve(v);
      }
      f.addEventListener("submit", function (e) { e.preventDefault(); send(); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
      });
      inputBox.appendChild(f);
      t.focus({ preventScroll: true });
    });
  }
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

  /* ---------- preview ---------- */
  function withHead(html) {
    if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, function (m) { return m + HEAD_ADD; });
    return "<!doctype html><html><head>" + HEAD_ADD + "</head><body>" + html + "</body></html>";
  }
  function showPrototype(html) {
    var m = el("div", "proto");
    var f = document.createElement("iframe");
    f.setAttribute("sandbox", "");
    f.title = "Draft prototype";
    f.srcdoc = withHead(html);
    m.appendChild(f);
    log.appendChild(m);
    log.scrollTop += m.getBoundingClientRect().top - log.getBoundingClientRect().top - 12;
  }

  /* ---------- AI request ---------- */
  async function callAI() {
    if (S.calls >= MAX_AI_CALLS) throw new Error("limit");
    S.calls++;
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, REQUEST_TIMEOUT);
    try {
      var body = { messages: S.msgs };
      if (S.html && S.html.length <= 40000) body.html = S.html;
      var res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctl.signal
      });
      if (res.status === 429) throw new Error("limit");
      if (!res.ok) throw new Error("http " + res.status);
      var data = await res.json();
      if (!data || (data.type !== "ask" && data.type !== "build") || typeof data.reply !== "string") throw new Error("empty");
      if (data.type === "build" && (typeof data.html !== "string" || data.html.length < 500)) throw new Error("empty");
      return data;
    } finally {
      clearTimeout(timer);
    }
  }
  function reason(e) {
    var m = e && e.name === "AbortError" ? "timeout" : (e && e.message) || "unknown";
    return String(m).slice(0, 40);
  }

  // Shows "Designing... 12s" while a request runs.
  async function withProgress(label, fn) {
    var m = say(label + " 0s", "bot");
    var t0 = Date.now();
    var tick = setInterval(function () { m.textContent = label + " " + Math.round((Date.now() - t0) / 1000) + "s"; }, 1000);
    try { return await fn(); }
    finally { clearInterval(tick); m.remove(); }
  }

  /* ---------- handoff ---------- */
  function briefText() {
    var parts = S.msgs.filter(function (m) { return m.role === "user"; }).map(function (m) { return m.content; });
    return parts.join("\n- ").slice(0, 1400);
  }
  function mailHref() {
    var body = "Hi Jason Wu Studio,\n\nI used the prototype assistant on your site. What I asked for:\n\n- " + briefText() +
      "\n\nA good time to talk: \n\nThanks,\n";
    return "mailto:" + EMAIL + "?subject=" + encodeURIComponent("Project brief from the prototype assistant") + "&body=" + encodeURIComponent(body);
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
  function emailInstead() {
    clearInput();
    var a = el("a", "go big", "Email us");
    a.href = "mailto:" + EMAIL;
    var again = el("button", "chip", "Start over");
    again.type = "button";
    again.addEventListener("click", start);
    var wrap = el("div", "chips");
    wrap.appendChild(again);
    inputBox.appendChild(a);
    inputBox.appendChild(wrap);
  }

  /* ---------- flow ---------- */
  async function start() {
    var me = ++run;
    var live = function () { return me === run; };
    S = { msgs: [], html: "", calls: 0, errors: 0 };
    log.textContent = "";
    clearInput();

    say("Hi! Tell me about the website or app you want, in your own words. I will ask a question if I need one, then design a first draft for you.", "bot");
    say("To draw it, what you type is sent to an AI service (OpenAI). We do not store it on our side. Please don't include personal or confidential details. This is a rough draft, not a quote.", "bot");
    var ok = await askChips(["OK, let's start", "No thanks, email us instead"]);
    if (!live()) return;
    say(ok, "user");
    if (ok.indexOf("No") === 0) {
      say("No problem. Email us what you have in mind and we will reply within one business day.", "bot");
      return emailInstead();
    }

    var next = await askInput("e.g. A website for my BBQ restaurant in Austin, with a menu and online ordering", EXAMPLES);
    while (live()) {
      var text = next;
      var chipLabel = null;
      if (S.html && REVISIONS[text]) { chipLabel = text; text = REVISIONS[text]; }
      if (S.html && (text === "Looks good" || HAPPY.test(text.trim()))) break;

      say(chipLabel || text, "user");
      S.msgs.push({ role: "user", content: text });

      var res = null;
      try {
        res = await withProgress(S.html ? "Updating your draft..." : "Thinking...", callAI);
      } catch (e) {
        if (!live()) return;
        S.msgs.pop(); // so the same message can be sent again
        S.errors++;
        if (window.console) console.warn("prototype assistant: AI request failed", e);
        if (e && e.message === "limit") {
          say("That is the AI limit for now. Email us your brief and we will take it from here.", "bot");
          return S.html ? showHandoff() : emailInstead();
        }
        if (S.errors >= 3) {
          say("The AI service is not responding (" + reason(e) + "). Please email us instead.", "bot");
          return S.html ? showHandoff() : emailInstead();
        }
        say("That did not work (" + reason(e) + "). Please send it again.", "bot");
        next = await askInput(S.html ? "Describe a change, e.g. make it feel more premium" : "Describe your project", S.html ? Object.keys(REVISIONS).concat(["Looks good"]) : EXAMPLES);
        continue;
      }
      if (!live()) return;
      S.errors = 0;
      S.msgs.push({ role: "assistant", content: res.reply });
      say(res.reply, "bot");

      if (res.type === "build") {
        S.html = res.html;
        showPrototype(res.html);
        say("Draft only, with placeholder content. Tell me what to change, or pick one.", "bot");
        next = await askInput("e.g. make it feel more premium, add a menu section", Object.keys(REVISIONS).concat(["Looks good"]));
      } else {
        next = await askInput("Your answer", null);
      }
    }
    if (!live()) return;

    say("Looks good", "user");
    say("Great. A short call with our team turns this draft into a fixed-price plan. Booking calendar is coming soon, so for now the button emails your brief to us. Your email app opens and you choose whether to send it.", "bot");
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
