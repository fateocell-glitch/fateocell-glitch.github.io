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
  var EMAIL = "jason@jasonwu-studio.com";
  var API = "https://prototype-api.fateocell.workers.dev/";
  var MAX_AI_CALLS = 20;   // per dialog session
  var REQUEST_TIMEOUT = 130000;
  // The preview is isolated: no scripts, no network, only inline styles and data: images.
  var HEAD_ADD = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">' +
    "<style>*{box-sizing:border-box}html,body{max-width:100%;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:#aab4c8 #f4f7fe}::-webkit-scrollbar{width:9px}::-webkit-scrollbar-track{background:#f4f7fe}::-webkit-scrollbar-thumb{background:#aab4c8;border:2px solid #f4f7fe;border-radius:999px}img,svg{max-width:100%}</style>";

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
  function askInput(placeholder, chips, maxLen, initialValue) {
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
      if (initialValue) t.value = initialValue;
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
    var bar = el("div", "proto-bar");
    var label = el("span", "proto-label", "Draft preview");
    var expand = el("button", "proto-expand", "Open full-size preview");
    expand.type = "button";
    expand.addEventListener("click", function () { openPreview(html); });
    bar.appendChild(label);
    bar.appendChild(expand);
    var f = document.createElement("iframe");
    f.setAttribute("sandbox", "");
    f.title = "Draft prototype";
    f.srcdoc = withHead(html);
    m.appendChild(bar);
    m.appendChild(f);
    log.appendChild(m);
    log.scrollTop += m.getBoundingClientRect().top - log.getBoundingClientRect().top - 12;
  }
  function openPreview(html) {
    var preview = el("dialog", "preview-dialog");
    preview.setAttribute("aria-label", "Full-size prototype preview");
    var bar = el("div", "preview-bar");
    var title = el("span", "preview-title", "Full-size prototype preview");
    var close = el("button", "preview-close", "← Back to conversation · Request changes");
    close.type = "button";
    close.addEventListener("click", function () { preview.close(); });
    var frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "");
    frame.title = "Full-size draft prototype";
    frame.srcdoc = withHead(html);
    bar.appendChild(title);
    bar.appendChild(close);
    preview.appendChild(bar);
    preview.appendChild(frame);
    preview.addEventListener("close", function () { preview.remove(); });
    document.body.appendChild(preview);
    preview.showModal();
  }

  /* ---------- AI request ---------- */
  async function callAI(build, phase) {
    if (S.calls >= MAX_AI_CALLS) throw new Error("limit");
    S.calls++;
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, REQUEST_TIMEOUT);
    try {
      var body = { messages: S.msgs, build: !!build, phase: phase };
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
    var a = el("a", "go big", "Email your brief and request a call");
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
    S = { msgs: [], html: "", calls: 0, errors: 0, discussionTurns: 0, reviewTurns: 0 };
    log.textContent = "";
    clearInput();

    say("Hi! Let's explore your idea together. I'll ask a few questions, then we can create a first draft. What kind of website or app would you like?", "bot");
    say("To draw it, what you type is sent to an AI service (OpenAI). We do not store it on our side. Please don't include personal or confidential details. This is a rough draft, not a quote.", "bot");
    var ok = await askChips(["OK, let's start", "No thanks, email us instead"]);
    if (!live()) return;
    say(ok, "user");
    if (ok.indexOf("No") === 0) {
      say("No problem. Email us what you have in mind and we will reply within one business day.", "bot");
      return emailInstead();
    }

    var next = await askInput("Tell me about your idea", null);
    while (live()) {
      var text = next;
      var build = !S.html && text === "Create my draft";
      if (S.html && HAPPY.test(text.trim())) break;

      say(text, "user");
      if (build) text = "Please create my draft based on the details above.";
      S.msgs.push({ role: "user", content: text });

      // Stop gathering after six visitor answers, without asking another AI question.
      if (!S.html && !build && S.discussionTurns >= 5) {
        say("Thank you — I have a good picture of your idea. Let's create a first draft; we can refine it together after you see it.", "bot");
        next = await askChips(["Create my draft"]);
        if (!live()) return;
        continue;
      }

      var res = null;
      try {
        var phase = S.html ? (S.reviewTurns === 0 ? "review" : "revise") : "discussion";
        res = await withProgress(phase === "revise" ? "Updating your draft..." : build ? "Creating your draft..." : "Thinking about your idea...", function () { return callAI(build, phase); });
      } catch (e) {
        if (!live()) return;
        S.msgs.pop(); // so the same message can be sent again
        S.errors++;
        if (window.console) console.warn("prototype assistant: AI request failed", e);
        if (e && e.message === "limit") {
          S.msgs.push({ role: "user", content: text });
          say("That is the AI limit for now. Email us your brief and we will take it from here.", "bot");
          return showHandoff();
        }
        if (S.errors >= 3) {
          S.msgs.push({ role: "user", content: text });
          say("We're sorry, we couldn't connect after several attempts. You can email your project brief to us instead.", "bot");
          return showHandoff();
        }
        say("Sorry, we couldn't reach the assistant. Your message is still below; please try sending it again. You can also email us if the connection keeps failing.", "bot");
        next = await askInput(S.html ? "Describe a change" : "Tell me more about your project", !S.html && S.msgs.length ? ["Create my draft"] : null, 600, build ? "" : text);
        continue;
      }
      if (!live()) return;
      S.errors = 0;
      if (!S.html && !build) S.discussionTurns++;
      if (phase === "review") S.reviewTurns++;
      S.msgs.push({ role: "assistant", content: res.reply });
      say(res.reply, "bot");

      if (res.type === "build") {
        var revised = !!S.html;
        S.html = res.html;
        showPrototype(res.html);
        if (revised) {
          say("I've updated your draft. For a deeper conversation about your project, email us your brief and a good time to talk; our team will follow up.", "bot");
          showHandoff();
          openPreview(res.html);
          return;
        }
        say("Here's your first draft, with placeholder content. How does it feel? Tell me what you like or what you'd change.", "bot");
        var nextInput = askInput("Describe what you'd like to change", null);
        openPreview(res.html);
        next = await nextInput;
      } else {
        if (S.html) {
          next = await askInput("Tell me what matters most to you", null);
        } else {
          if (S.discussionTurns >= 4) say("We can create your first draft now, or you can share a little more first.", "bot");
          next = await askInput("Share more about your idea", ["Create my draft"]);
        }
      }
    }
    if (!live()) return;

    say("Looks good", "user");
    say("Great. A short call with our team turns this draft into a fixed-price plan. Booking calendar is coming soon, so for now the button emails your brief to us. Your email app opens and you choose whether to send it.", "bot");
    showHandoff();
  }

  /* ---------- open / close ---------- */
  function open() {
    if (!dlg.open) {
      dlg.showModal();
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: "assistant_open" });
    }
    if (!log.hasChildNodes()) start();
  }
  document.querySelectorAll("[data-open-assistant]").forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); open(); });
  });
  dlg.querySelector(".as-close").addEventListener("click", function () { dlg.close(); });
  dlg.querySelector(".as-restart").addEventListener("click", start);
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
})();
