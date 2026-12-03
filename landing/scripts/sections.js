(function () {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hex = { coral: "#ff5e57", sun: "#ffc53d", mint: "#2ee6a6", sky: "#3da9ff", grape: "#9b7bff", pink: "#ff6fcf", orange: "#ff8a3d" };
  var shapes = {
    circle: '<circle cx="50" cy="52" r="38"/>',
    squircle: '<rect x="13" y="15" width="74" height="74" rx="28"/>',
    arch: '<path d="M14 90V54a36 36 0 0 1 72 0v36z"/>',
    pill: '<rect x="6" y="26" width="88" height="58" rx="29"/>',
    egg: '<path d="M50 12c21 0 38 17 38 40 0 23-17 38-38 38S12 75 12 52c0-23 17-40 38-40z"/>',
    tilt: '<rect x="15" y="17" width="70" height="70" rx="20" transform="rotate(-9 50 52)"/>'
  };
  function mascot(color, shape) {
    return '<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><g fill="' + hex[color] + '">' + shapes[shape] + '</g><rect x="35.5" y="38" width="8.5" height="15" rx="4.25" fill="#0a0a0a"/><rect x="56" y="38" width="8.5" height="15" rx="4.25" fill="#0a0a0a"/></svg>';
  }
  function whenSeen(el, fn, once) {
    if (!el) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { fn(); if (once !== false) io.disconnect(); } });
    }, { threshold: 0.35 });
    io.observe(el);
  }
  function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  var studio = document.getElementById("studio");
  if (studio) {
    var preview = document.getElementById("studioPreview");
    var group = function () { return preview.querySelector("svg g"); };
    var state = { color: "mint", shape: "squircle" };
    var name = document.getElementById("studioName");
    function setShape(s) {
      if (s === state.shape) return;
      state.shape = s;
      if (reduce) { group().innerHTML = shapes[s]; }
      else { restart(preview, "squash"); setTimeout(function () { group().innerHTML = shapes[s]; }, 120); }
      document.querySelectorAll("#studioShapes button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.shape === s)); });
    }
    function setColor(c) {
      if (c === state.color) return;
      state.color = c;
      group().setAttribute("fill", hex[c]);
      studio.style.setProperty("--pick", hex[c]);
      if (!reduce) restart(preview, "hop");
      document.querySelectorAll("#studioShapes button svg g").forEach(function (g) { g.setAttribute("fill", hex[c]); });
      document.querySelectorAll("#studioColors button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.color === c)); });
    }
    document.querySelectorAll("#studioShapes button").forEach(function (b) { b.addEventListener("click", function () { setShape(b.dataset.shape); stopAuto(); }); });
    document.querySelectorAll("#studioColors button").forEach(function (b) { b.addEventListener("click", function () { setColor(b.dataset.color); stopAuto(); }); });
    var names = ["Leena", "Ravi", "Momo", "Juno", "Kiki", "Nova", "Taro"], ni = 0;
    function typeName(n) {
      if (reduce) { name.textContent = n; return; }
      var cur = name.textContent, i = cur.length;
      var del = setInterval(function () {
        i--; name.textContent = cur.slice(0, Math.max(0, i));
        if (i <= 0) {
          clearInterval(del);
          var j = 0, add = setInterval(function () { j++; name.textContent = n.slice(0, j); if (j >= n.length) clearInterval(add); }, 70);
        }
      }, 45);
    }
    var auto = 0;
    function stopAuto() { clearInterval(auto); auto = 0; }
    whenSeen(studio, function () {
      if (reduce) return;
      var order = [["pink", "egg"], ["sky", "circle"], ["sun", "arch"], ["grape", "tilt"], ["coral", "pill"], ["mint", "squircle"]], k = 0;
      auto = setInterval(function () {
        var o = order[k++ % order.length];
        setColor(o[0]);
        setTimeout(function () { setShape(o[1]); }, 450);
        ni = (ni + 1) % names.length;
        typeName(names[ni]);
      }, 2600);
    });
  }

  var log = document.getElementById("teamLog");
  if (log) {
    var msgs = Array.prototype.slice.call(log.querySelectorAll(".tmsg"));
    function play() {
      msgs.forEach(function (m) { m.classList.remove("in"); });
      if (reduce) { msgs.forEach(function (m) { m.classList.add("in"); }); return; }
      msgs.forEach(function (m, i) { setTimeout(function () { m.classList.add("in"); }, 400 + i * 1500); });
      setTimeout(play, 400 + msgs.length * 1500 + 4000);
    }
    whenSeen(document.getElementById("teamChat"), play);
  }

  var tiers = [
    { tier: "Light", color: "#2ee6a6", model: "Mistral Small", logo: "mistral", text: "The second one. It's ₹8,000 cheaper and has the same chip." },
    { tier: "Balanced", color: "#3da9ff", model: "Gemini Flash", logo: "google", text: "The second one: same chip, ₹8,000 cheaper, and it's on sale until Sunday. The first has a better screen, if that matters to you." },
    { tier: "Smart", color: "#9b7bff", model: "Claude Opus 5.5", logo: "anthropic", text: "The second one. Same chip and battery, ₹8,000 cheaper. The first only wins on screen brightness, and the third has a weaker warranty. If you edit photos, it's worth the extra ₹8,000; otherwise go with the second." }
  ];
  var ti = 0, smarter = document.getElementById("routeSmarter");
  if (smarter) {
    smarter.addEventListener("click", function () {
      ti = (ti + 1) % tiers.length;
      var t = tiers[ti], reply = document.getElementById("routeReply");
      reply.style.opacity = 0.2;
      setTimeout(function () {
        reply.textContent = t.text;
        reply.style.opacity = 1;
        document.getElementById("routeTier").textContent = t.tier;
        document.getElementById("routeTier").style.color = t.color;
        document.getElementById("routeModel").textContent = t.model;
        document.getElementById("routeLogo").src = "/logos/providers/" + t.logo + ".svg";
        smarter.textContent = ti === tiers.length - 1 ? "↺ Back to Light" : "✦ Try a smarter model";
      }, reduce ? 0 : 260);
    });
  }
  document.querySelectorAll(".seg").forEach(function (seg) {
    seg.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () { seg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); });
    });
  });
  whenSeen(document.getElementById("quotaCard"), function () {
    document.querySelectorAll("#quotaCard .bar i").forEach(function (i) { i.style.width = i.dataset.w + "%"; });
  });

  var steps = document.getElementById("browserSteps");
  if (steps && !reduce) {
    var s = 0, spans = steps.querySelectorAll("span");
    setInterval(function () { s = (s + 1) % spans.length; spans.forEach(function (x, i) { x.classList.toggle("on", i === s); }); }, 1800);
  }
  var grid = document.getElementById("appsGrid");
  if (grid) whenSeen(grid, function () {
    grid.querySelectorAll("span").forEach(function (x, i) { setTimeout(function () { x.classList.add("on"); }, reduce ? 0 : 250 + i * 220); });
  });

  var teams = {
    student: [["grape", "egg", "Learn anything", "Teaches you any topic step by step, at your pace."], ["sky", "circle", "Flashcards", "Turns your notes into flashcards and quizzes you on the hard ones."], ["pink", "tilt", "Quiz maker", "Makes practice tests in your exam's style and marks them."], ["orange", "circle", "Caffeine time", "The night before the exam: a revision plan, summaries and rapid-fire questions."]],
    marketer: [["pink", "egg", "Content", "Plans the week's posts for LinkedIn, X and Instagram, and drafts them in your voice."], ["grape", "tilt", "Creatives", "Makes images and short videos for each post, ready for your yes."], ["sky", "circle", "Campaigns", "Pulls campaign numbers every Monday and says what worked."], ["mint", "squircle", "Community", "Drafts replies to comments and DMs so nobody waits."]],
    manager: [["sky", "circle", "Standups", "Collects everyone's updates from Slack and Linear before the morning."], ["grape", "egg", "1:1s", "Prepares each 1:1 with notes, wins and open questions."], ["orange", "circle", "Status report", "Writes the weekly update for your boss on Friday."], ["sun", "arch", "Inbox", "Sorts requests and drafts replies for you to approve."]],
    founder: [["coral", "pill", "Investors", "Tracks every investor conversation and drafts the monthly update."], ["mint", "squircle", "Customers", "Reads feedback and support emails and sums up what matters."], ["grape", "egg", "Hiring", "Posts roles, screens applicants and books interviews."], ["sun", "arch", "Finance", "Keeps an eye on burn, runway and invoices that are due."]],
    jobseeker: [["mint", "squircle", "Job hunt", "Finds new roles that fit you every morning and skips the ones that don't."], ["sky", "circle", "Applications", "Tailors your CV and cover letter for each role and applies once you say yes."], ["sun", "arch", "Follow-ups", "Nudges recruiters politely when they go quiet."], ["pink", "egg", "Interviews", "Books interviews into your calendar and preps you with likely questions."]],
    recruiter: [["grape", "egg", "Sourcing", "Finds candidates that match the role and shortlists them."], ["sky", "circle", "Inbox", "Answers candidate questions and books interviews."], ["sun", "arch", "Notes", "Turns interview notes into a clean scorecard."], ["coral", "pill", "Follow-ups", "Chases feedback from hiring managers on time."]],
    office: [["sky", "circle", "Inbox", "Sorts email and drafts replies for you to approve."], ["grape", "egg", "Meetings", "Finds times that work and writes the notes."], ["orange", "circle", "Expenses", "Collects receipts into a sheet every Monday."], ["mint", "squircle", "Reports", "Pulls the weekly numbers together on Friday."]],
    freelancer: [["coral", "pill", "Invoices", "Sends invoices and chases late payments politely."], ["sky", "circle", "Clients", "Replies to leads and books discovery calls."], ["sun", "arch", "Taxes", "Keeps receipts and quarterly dates in order."], ["pink", "tilt", "Portfolio", "Updates your profile when a project ships."]],
    parent: [["pink", "egg", "School", "Reads school emails and fills permission forms."], ["mint", "squircle", "Family calendar", "Keeps everyone's activities and doctor visits in sync."], ["orange", "circle", "Bills", "Gets bills ready so you just tap approve."], ["sun", "arch", "Groceries", "Plans the week's meals and the shopping list."]]
  };
  var tabs = document.getElementById("roleTabs"), team = document.getElementById("roleTeam");
  function showRole(r) {
    team.innerHTML = teams[r].map(function (h, i) {
      return '<div class="rh" style="animation-delay:' + (i * 90) + 'ms"><span>' + mascot(h[0], h[1]) + '</span><b>' + h[2] + '</b><small>' + h[3] + '</small></div>';
    }).join("");
    tabs.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.role === r)); });
  }
  if (tabs) {
    tabs.querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { showRole(b.dataset.role); }); });
    showRole("marketer");
  }
})();

(function () {
  var bar = document.querySelector(".video-bar i"), pct = document.getElementById("videoPct");
  if (!bar || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var v = 0;
  setInterval(function () {
    v = v >= 100 ? 0 : Math.min(100, v + 2 + Math.random() * 5);
    bar.style.width = v + "%";
    pct.textContent = v >= 100 ? "Ready" : Math.round(v) + "%";
  }, 220);
})();

(function () {
  var A = window.anime;
  if (typeof A !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  ["compare", "make", "team", "models", "creative", "powers", "roles", "languages"].forEach(function (id) {
    var section = document.getElementById(id);
    if (!section) return;
    var items = section.querySelectorAll(".reveal-up");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.disconnect();
        A({ targets: items, opacity: [0, 1], translateY: [50, 0], scale: [0.97, 1], duration: 1200, delay: A.stagger(110), easing: "easeOutExpo" });
      });
    }, { threshold: 0.12 });
    io.observe(section);
  });
})();

(function () {
  var langs = [
    ["en", "English"], ["hi", "हिन्दी", "Hindi"], ["hinglish", "Hinglish"], ["bn", "বাংলা", "Bengali"], ["ta", "தமிழ்", "Tamil"], ["te", "తెలుగు", "Telugu"],
    ["mr", "मराठी", "Marathi"], ["gu", "ગુજરાતી", "Gujarati"], ["kn", "ಕನ್ನಡ", "Kannada"], ["ml", "മലയാളം", "Malayalam"], ["pa", "ਪੰਜਾਬੀ", "Punjabi"], ["ur", "اردو", "Urdu"],
    ["es", "Español", "Spanish"], ["fr", "Français", "French"], ["de", "Deutsch", "German"], ["pt", "Português", "Portuguese"], ["it", "Italiano", "Italian"], ["nl", "Nederlands", "Dutch"],
    ["pl", "Polski", "Polish"], ["tr", "Türkçe", "Turkish"], ["ru", "Русский", "Russian"], ["uk", "Українська", "Ukrainian"], ["ar", "العربية", "Arabic"], ["he", "עברית", "Hebrew"],
    ["fa", "فارسی", "Persian"], ["zh", "简体中文", "Chinese"], ["zh-tw", "繁體中文", "Chinese (Traditional)"], ["ja", "日本語", "Japanese"], ["ko", "한국어", "Korean"], ["vi", "Tiếng Việt", "Vietnamese"],
    ["th", "ไทย", "Thai"], ["id", "Bahasa Indonesia", "Indonesian"], ["ms", "Bahasa Melayu", "Malay"], ["fil", "Filipino"], ["sv", "Svenska", "Swedish"], ["no", "Norsk", "Norwegian"],
    ["da", "Dansk", "Danish"], ["fi", "Suomi", "Finnish"], ["cs", "Čeština", "Czech"], ["ro", "Română", "Romanian"], ["hu", "Magyar", "Hungarian"], ["el", "Ελληνικά", "Greek"],
    ["bg", "Български", "Bulgarian"], ["hr", "Hrvatski", "Croatian"], ["sk", "Slovenčina", "Slovak"], ["sw", "Kiswahili", "Swahili"], ["ne", "नेपाली", "Nepali"], ["si", "සිංහල", "Sinhala"]
  ];
  var demos = [
    ["en", "English", "ltr", "Remind me about the dentist tomorrow at 9.", "Got it! I'll remind you tomorrow at 9:00."],
    ["hi", "हिन्दी", "ltr", "कल सुबह 9 बजे डेंटिस्ट की याद दिलाना।", "ठीक है! कल सुबह 9 बजे याद दिला दूँगा।"],
    ["es", "Español", "ltr", "Paga la factura de la luz antes del viernes.", "Hecho. Te pediré un sí antes de pagar."],
    ["ja", "日本語", "ltr", "金曜日までに家賃を払うのを思い出させて。", "了解です！木曜日の夜にお知らせします。"],
    ["ar", "العربية", "rtl", "احجز لي موعدًا مع الطبيب يوم الثلاثاء.", "حسنًا، سأبحث عن موعد وأسألك قبل الحجز."],
    ["fr", "Français", "ltr", "Réponds poliment à mon propriétaire.", "Voici un brouillon. Je l'envoie ?"],
    ["de", "Deutsch", "ltr", "Kündige mein altes Fitnessstudio-Abo.", "Mach ich. Ich zeige dir die Kündigung vorher."]
  ];
  var a = document.getElementById("langTrackA"), b = document.getElementById("langTrackB");
  if (!a || !b) return;
  var prefs = (navigator.languages || [navigator.language || "en"]).map(function (l) { return l.toLowerCase(); });
  var yours = null;
  prefs.some(function (p) {
    return langs.some(function (l) { if (p === l[0] || p.split("-")[0] === l[0]) { yours = l; return true; } return false; });
  });
  function pill(l) {
    var el = document.createElement("span");
    el.className = "lang-pill" + (yours && l[0] === yours[0] ? " yours" : "");
    el.textContent = l[1];
    if (l[2] && l[2] !== l[1]) { var s = document.createElement("small"); s.textContent = l[2]; el.appendChild(s); }
    el.setAttribute("lang", l[0] === "hinglish" ? "hi-Latn" : l[0]);
    return el;
  }
  var half = Math.ceil(langs.length / 2);
  [[a, langs.slice(0, half)], [b, langs.slice(half)]].forEach(function (pair) {
    pair[1].concat(pair[1]).forEach(function (l, i) {
      var el = pill(l);
      if (i >= pair[1].length) el.setAttribute("aria-hidden", "true");
      pair[0].appendChild(el);
    });
  });
  var hello = document.getElementById("langHello");
  if (yours && yours[0] !== "en") hello.textContent = "Yours is " + (yours[2] || yours[1]) + ".";
  var chat = document.getElementById("langChat"), ask = document.getElementById("langAsk"), reply = document.getElementById("langReply"), name = document.getElementById("langName");
  var order = demos.slice();
  if (yours) {
    var mine = order.findIndex(function (d) { return d[0] === yours[0]; });
    if (mine > 0) order.unshift(order.splice(mine, 1)[0]);
  }
  var i = 0;
  function show(d) {
    chat.setAttribute("dir", d[2]);
    name.textContent = d[1];
    ask.textContent = d[3]; ask.setAttribute("lang", d[0]);
    reply.textContent = d[4]; reply.setAttribute("lang", d[0]);
  }
  show(order[0]);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var visible = false;
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0.3 }).observe(chat);
  setInterval(function () {
    if (!visible || document.hidden) return;
    chat.classList.add("swap");
    setTimeout(function () {
      i = (i + 1) % order.length;
      show(order[i]);
      chat.classList.remove("swap");
    }, 360);
  }, 3200);
})();
