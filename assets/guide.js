/* GridGuard Interactive Student Guide — Client-Side Labs & Learning Engine */
(function () {
  "use strict";

  const $ = function (id) { return document.getElementById(id); };
  const MASTERY_KEY = "gg_student_defense_mastery_v1";
  const VISITED_KEY = "gg_student_visited_tabs_v1";

  // =========================================================================
  // 0. MULTI-TAB / PAGE VIEW ROUTER + LESSON PAGER + PROGRESS
  // =========================================================================
  const VIEWS = [
    { id: "home", panel: "view-home", hash: "home", label: "Home" },
    { id: "sec-1", panel: "sec-1", hash: "simulator", label: "1. Theft Simulator" },
    { id: "sec-2", panel: "sec-2", hash: "overview", label: "2. System Overview" },
    { id: "sec-3", panel: "sec-3", hash: "scenarios", label: "3. Detection Scenarios" },
    { id: "sec-4", panel: "sec-4", hash: "units", label: "4. Units & Parts" },
    { id: "sec-5", panel: "sec-5", hash: "wiring", label: "5. Wiring & Demo" },
    { id: "sec-6", panel: "sec-6", hash: "portal", label: "6. Live Web Portal" },
    { id: "sec-7", panel: "sec-7", hash: "fixes", label: "7. Troubleshooting" },
    { id: "sec-8", panel: "sec-8", hash: "defense", label: "8. Defense Q&A" }
  ];

  const scrollFill = $("scrollProgress");
  let visitedTabs = new Set();
  try {
    const savedV = JSON.parse(localStorage.getItem(VISITED_KEY) || "[]");
    if (Array.isArray(savedV)) visitedTabs = new Set(savedV);
  } catch (_) {}

  function updateExplorationUI() {
    const count = visitedTabs.size;
    const pct = Math.round((count / 8) * 100);
    if (scrollFill) scrollFill.style.width = pct + "%";
    const txt = $("heroExploredText");
    const bar = $("heroExploredBar");
    if (txt) txt.textContent = count + " / 8 Tabs";
    if (bar) bar.style.width = pct + "%";
    document.querySelectorAll("[data-visit-badge]").forEach(function (el) {
      const vid = el.getAttribute("data-visit-badge");
      el.textContent = visitedTabs.has(vid) ? "✓ Visited" : "";
    });
  }

  function resolveViewId(raw) {
    const clean = String(raw || "").replace(/^#/, "").trim().toLowerCase();
    if (!clean || clean === "top" || clean === "home") return "home";
    const found = VIEWS.find(function (v) { return v.id === clean || v.hash === clean; });
    return found ? found.id : "home";
  }

  function showView(viewId, updateHash) {
    const target = VIEWS.find(function (v) { return v.id === viewId; }) || VIEWS[0];
    document.body.classList.toggle("on-home", target.id === "home");

    VIEWS.forEach(function (v) {
      const panel = $(v.panel);
      if (panel) panel.classList.toggle("active", v.id === target.id);
    });

    document.querySelectorAll(".topnav a[data-view]").forEach(function (a) {
      const isAct = a.getAttribute("data-view") === target.id;
      a.classList.toggle("active", isAct);
      a.setAttribute("aria-selected", String(isAct));
    });

    if (target.id !== "home") {
      visitedTabs.add(target.id);
      try { localStorage.setItem(VISITED_KEY, JSON.stringify(Array.from(visitedTabs))); } catch (_) {}
    }
    updateExplorationUI();

    if (updateHash !== false) {
      const desired = "#" + target.hash;
      if (window.location.hash !== desired) {
        if (window.history && window.history.pushState) {
          window.history.pushState(null, "", desired);
        } else {
          window.location.hash = target.hash;
        }
      }
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  // Inject clean Previous / Next lesson pager at the bottom of Modules 1..8
  VIEWS.slice(1).forEach(function (v, idx) {
    const sec = $(v.panel);
    if (!sec) return;
    const prev = VIEWS[idx];
    const next = VIEWS[idx + 2] || VIEWS[0];
    const pager = document.createElement("nav");
    pager.className = "view-pager";
    pager.setAttribute("aria-label", "Module navigation");
    pager.innerHTML =
      '<a class="btn btn-outline btn-sm js-nav-link" href="#' + prev.hash + '" data-view="' + prev.id + '">← ' + (prev.id === "home" ? "Back to Home" : prev.label) + "</a>" +
      '<span class="pager-mid">Module ' + (idx + 1) + " of 8</span>" +
      '<a class="btn btn-primary btn-sm js-nav-link" href="#' + next.hash + '" data-view="' + next.id + '">' + (next.id === "home" ? "Finish · Back to Home 🏠" : ("Next: " + next.label + " →")) + "</a>";
    sec.appendChild(pager);
  });

  document.addEventListener("click", function (e) {
    const link = e.target && e.target.closest ? e.target.closest(".js-nav-link[data-view]") : null;
    if (!link) return;
    e.preventDefault();
    showView(link.getAttribute("data-view"), true);
  });

  window.addEventListener("hashchange", function () {
    showView(resolveViewId(window.location.hash), false);
  });

  showView(resolveViewId(window.location.hash), false);

  // =========================================================================
  // 1. SECTION 1 — INTERACTIVE "WATER PIPE" THEFT & SURGE SIMULATOR
  // =========================================================================
  const slHouse = $("slHouse");
  const slTap = $("slTap");
  const slThresh = $("slThresh");
  const chkBreakerOff = $("chkBreakerOff");
  const chkSlaveCut = $("chkSlaveCut");
  const chkOutage = $("chkOutage");

  let simSurgeAmps = 0;
  let simConfirmChecks = 0;
  let simLastFault = false;
  let simTimer = null;

  function computeSimValues() {
    const outage = chkOutage.checked;
    const breakerOff = chkBreakerOff.checked;
    const slaveCut = chkSlaveCut.checked;
    const thresh = Number(slThresh.value);

    const houseLoad = (outage || breakerOff) ? 0 : Number(slHouse.value);
    const tapLoad = outage ? 0 : Number(slTap.value);
    const surge = (outage || breakerOff) ? 0 : simSurgeAmps;

    const actualHouse = houseLoad + surge;
    const poleSees = outage ? 0 : Number((actualHouse + tapLoad + (actualHouse > 0 ? 0.03 : 0)).toFixed(2));
    const slaveOnline = !outage && !slaveCut;
    const houseSees = slaveOnline ? Number(actualHouse.toFixed(2)) : 0;
    const missing = Number(Math.max(0, poleSees - houseSees).toFixed(2));

    let instantFault = "NORMAL";
    if (!slaveOnline) {
      instantFault = poleSees >= 0.30 ? "TAMPER" : "OFFLINE";
    } else if (missing > thresh) {
      instantFault = "THEFT";
    }
    return {
      outage: outage,
      breakerOff: breakerOff,
      slaveCut: slaveCut,
      slaveOnline: slaveOnline,
      thresh: thresh,
      tapLoad: tapLoad,
      actualHouse: actualHouse,
      poleSees: poleSees,
      houseSees: houseSees,
      missing: missing,
      instantFault: instantFault
    };
  }

  function renderSim() {
    const s = computeSimValues();

    $("lblHouseVal").textContent = Number(slHouse.value).toFixed(2) + " A";
    $("lblTapVal").textContent = Number(slTap.value).toFixed(2) + " A";
    $("lblThreshVal").textContent = s.thresh.toFixed(2) + " A";

    $("svgPoleTxt").textContent = s.poleSees.toFixed(2) + " A";
    $("svgTapTxt").textContent = s.tapLoad.toFixed(2) + " A";
    $("svgSlaveTxt").textContent = s.slaveOnline ? (s.houseSees.toFixed(2) + " A") : "--";
    $("svgSlaveState").textContent = s.slaveOnline ? "ONLINE" : (s.outage ? "NO POWER" : "SILENT!");
    $("svgHouseTxt").textContent = s.actualHouse.toFixed(2) + " A";
    $("svgBreakerTxt").textContent = s.breakerOff ? "OFF" : "ON";
    $("svgBreakerTxt").setAttribute("fill", s.breakerOff ? "#f87171" : "#34d399");

    // Wire animations
    const setFlow = function (id, amps, stroke) {
      const el = $(id);
      if (!el) return;
      el.setAttribute("stroke", stroke);
      if (amps > 0.05) {
        el.setAttribute("class", "flow-line");
        const dur = Math.max(0.28, 1.5 - Math.min(1.15, amps * 0.11));
        el.style.animationDuration = dur.toFixed(2) + "s";
      } else {
        el.setAttribute("class", "flow-stopped");
      }
    };
    setFlow("svgWirePole", s.poleSees, s.instantFault === "THEFT" || s.instantFault === "TAMPER" ? "#f87171" : "#38bdf8");
    setFlow("svgWireTap", s.tapLoad, "#ef4444");
    setFlow("svgWireMeter", s.actualHouse, "#38bdf8");
    setFlow("svgWireHouse", s.actualHouse, "#10b981");

    const slaveBox = $("svgSlaveBox");
    slaveBox.setAttribute("fill", s.slaveOnline ? "#064e3b" : "#450a0a");
    slaveBox.setAttribute("stroke", s.slaveOnline ? "#34d399" : "#ef4444");
    $("svgRfArc").setAttribute("stroke", s.slaveOnline ? "#a78bfa" : "#ef4444");
    $("svgRfLabel").textContent = s.slaveOnline ? "433 MHz Radio Reply: " + s.houseSees.toFixed(2) + " A" : "433 MHz Radio: NO REPLY";
    $("svgRfLabel").setAttribute("fill", s.slaveOnline ? "#c4b5fd" : "#fca5a5");

    // Readouts
    $("roPole").textContent = s.poleSees.toFixed(2) + " A";
    $("roHouse").textContent = s.slaveOnline ? (s.houseSees.toFixed(2) + " A") : "0.00 A";
    $("roDiff").textContent = s.missing.toFixed(2) + " A";
    $("roConfirm").textContent = simConfirmChecks + " / 3";

    const confirmedAlert = (s.instantFault === "THEFT" || s.instantFault === "TAMPER") && simConfirmChecks >= 3;
    const confirming = (s.instantFault === "THEFT" || s.instantFault === "TAMPER") && simConfirmChecks > 0 && simConfirmChecks < 3;

    const pill = $("simStatusPill");
    const buzz = $("simBuzzerBadge");
    const diffBox = $("roDiffBox");
    const smsCard = $("simSmsCard");
    const smsTitle = $("simSmsTitle");
    const smsBody = $("simSmsBody");
    const explain = $("simExplain");

    if (s.instantFault === "OFFLINE") {
      pill.textContent = "OFFLINE (NO ALARM)";
      pill.className = "pill pill-muted";
      buzz.textContent = "🔇 Buzzer Quiet";
      buzz.className = "pill pill-muted";
      diffBox.className = "readout-box";
      smsCard.className = "sms-preview";
      smsTitle.textContent = "4G LTE Alert Monitor — Outage Recognized (Zero SMS Spam)";
      smsBody.textContent = "Pole sees 0.00 A and Slave is powered off -> Cleanly marked OFFLINE.";
      explain.innerHTML = "<strong>Real Power Outage / Line Disconnected:</strong> Because Pole current is <strong>0.00 A</strong> while the Slave box has no power, GridGuard knows it is a normal blackout — <strong>no false alarm and no wasted SMS load</strong>.";
    } else if (confirmedAlert && s.instantFault === "THEFT") {
      pill.textContent = "THEFT ALERT";
      pill.className = "pill pill-err";
      buzz.textContent = "🔊 BUZZER ALARMING!";
      buzz.className = "pill pill-err pulse-dot";
      diffBox.className = "readout-box is-err";
      smsCard.className = "sms-preview is-alert";
      smsTitle.textContent = "4G LTE SMS SENT → Utility Hotline (+639171234567)";
      smsBody.textContent = "[GRIDGUARD POLE-01] THEFT ALERT: MTR-0001 (Juan Dela Cruz) | Pole " + s.poleSees.toFixed(2) + "A vs House " + s.houseSees.toFixed(2) + "A | Missing " + s.missing.toFixed(2) + "A (Limit " + s.thresh.toFixed(2) + "A)";
      explain.innerHTML = "<strong>Illegal Tap Confirmed (3/3 Checks):</strong> " + s.missing.toFixed(2) + " A disappeared before the official kWh meter! Buzzer sounds, DS3231 saves a date-stamped event record, and 4G LTE sends the SMS above (then waits 5 min cooldown).";
    } else if (confirmedAlert && s.instantFault === "TAMPER") {
      pill.textContent = "TAMPER ALERT";
      pill.className = "pill pill-err";
      buzz.textContent = "🔊 BUZZER ALARMING!";
      buzz.className = "pill pill-err pulse-dot";
      diffBox.className = "readout-box is-err";
      smsCard.className = "sms-preview is-alert";
      smsTitle.textContent = "4G LTE SMS SENT → Utility Hotline (+639171234567)";
      smsBody.textContent = "[GRIDGUARD POLE-01] TAMPER ALERT: MTR-0001 silent while Pole carries " + s.poleSees.toFixed(2) + "A (>0.30A min load). Possible unplugged/jammed Slave box!";
      explain.innerHTML = "<strong>Tamper Alert Confirmed:</strong> Someone unplugged, cut, or blocked the Slave box while <strong>" + s.poleSees.toFixed(2) + " A</strong> is still flowing from the street pole (> 0.30 A minimum load). Turning off the Slave box cannot hide theft!";
    } else if (confirming) {
      pill.textContent = "CONFIRMING (" + simConfirmChecks + "/3)...";
      pill.className = "pill pill-warn";
      buzz.textContent = "⏳ Waiting (~10s)";
      buzz.className = "pill pill-warn";
      diffBox.className = "readout-box is-err";
      smsCard.className = "sms-preview";
      smsTitle.textContent = "4G LTE Alert Monitor — Verifying Sustained Anomaly...";
      smsBody.textContent = "Checking consecutive readings (" + simConfirmChecks + "/3) before sounding buzzer or sending SMS so brief spikes never cause false alarms.";
      explain.innerHTML = "<strong>Wait-and-Confirm Timer Active (" + simConfirmChecks + "/3):</strong> GridGuard checks several consecutive rounds (~10s real world; accelerated here) before alerting to prevent false alarms.";
    } else {
      pill.textContent = "NORMAL";
      pill.className = "pill pill-ok";
      buzz.textContent = "🔇 Buzzer Quiet";
      buzz.className = "pill pill-muted";
      diffBox.className = "readout-box is-ok";
      smsCard.className = "sms-preview";
      smsTitle.textContent = "4G LTE Alert Monitor — Standby (No SMS Sent)";
      smsBody.textContent = "Pole (" + s.poleSees.toFixed(2) + " A) and House (" + s.houseSees.toFixed(2) + " A) match within " + s.thresh.toFixed(2) + " A allowance.";
      if (s.breakerOff) {
        explain.innerHTML = "<strong>House Breaker Turned OFF — Still NORMAL:</strong> Because the sealed Slave box is wired <strong>strictly BEFORE</strong> the homeowner's breaker, flipping off the house breaker keeps Slave powered on reporting <strong>0.00 A (NORMAL)</strong>!";
      } else if (simSurgeAmps > 0) {
        explain.innerHTML = "<strong>Fridge / Motor Startup Surge Ignored Safely!</strong> Notice how BOTH Pole and House sensors jump by +7.0 A together — the <em>difference</em> stays ~0.03 A, so zero false alarm triggers!";
      } else {
        explain.innerHTML = "<strong>Why it's NORMAL:</strong> Pole sends " + s.poleSees.toFixed(2) + " A and the house meter receives " + s.houseSees.toFixed(2) + " A. The " + s.missing.toFixed(2) + " A difference is safely under the " + s.thresh.toFixed(2) + " A allowance.";
      }
    }
  }

  function stepConfirmTicker() {
    const s = computeSimValues();
    const isFault = s.instantFault === "THEFT" || s.instantFault === "TAMPER";
    if (isFault) {
      if (simConfirmChecks < 3) simConfirmChecks += 1;
    } else {
      simConfirmChecks = 0;
    }
    simLastFault = isFault;
    renderSim();
  }

  function onSimInput() {
    const s = computeSimValues();
    const isFault = s.instantFault === "THEFT" || s.instantFault === "TAMPER";
    if (!isFault) {
      simConfirmChecks = 0;
    } else if (!simLastFault) {
      simConfirmChecks = 1;
    }
    simLastFault = isFault;
    renderSim();
  }

  [slHouse, slTap, slThresh].forEach(function (el) { el.addEventListener("input", onSimInput); });
  chkBreakerOff.addEventListener("change", function () {
    if (chkBreakerOff.checked) chkOutage.checked = false;
    onSimInput();
  });
  chkSlaveCut.addEventListener("change", function () {
    if (chkSlaveCut.checked) chkOutage.checked = false;
    onSimInput();
  });
  chkOutage.addEventListener("change", function () {
    if (chkOutage.checked) { chkBreakerOff.checked = false; chkSlaveCut.checked = false; }
    onSimInput();
  });

  document.querySelectorAll("[data-house]").forEach(function (b) {
    b.addEventListener("click", function () {
      chkOutage.checked = false;
      chkBreakerOff.checked = false;
      slHouse.value = b.getAttribute("data-house");
      onSimInput();
    });
  });
  document.querySelectorAll("[data-tap]").forEach(function (b) {
    b.addEventListener("click", function () {
      chkOutage.checked = false;
      slTap.value = b.getAttribute("data-tap");
      onSimInput();
    });
  });

  $("btnSimSurge").addEventListener("click", function () {
    if (chkOutage.checked || chkBreakerOff.checked) {
      chkOutage.checked = false;
      chkBreakerOff.checked = false;
    }
    simSurgeAmps = 7.0;
    $("simSurgeBadge").classList.remove("hidden");
    renderSim();
    clearTimeout(window._ggSurgeT);
    window._ggSurgeT = setTimeout(function () {
      simSurgeAmps = 0;
      $("simSurgeBadge").classList.add("hidden");
      renderSim();
    }, 1800);
  });

  simTimer = setInterval(stepConfirmTicker, 1100);
  renderSim();

  // =========================================================================
  // 2. SECTION 2 — CLICKABLE TOPOLOGY INSPECTOR & 433 MHz ROLL-CALL LAB
  // =========================================================================
  const TOPO_DATA = {
    pole: {
      tag: "Upstream Sensor",
      title: "Street Electric Pole (Clip-On Pole Sensors)",
      desc: "Non-invasive SCT-013 split-core clamps snap around the RED Live service-drop wire leaving the street pole toward each customer house.",
      bullets: [
        "Measures total current (Amps) leaving the pole without cutting 220V wires.",
        "Supports 30A, 50A, or 100A clamps with K -> L arrow pointing toward the house.",
        "Reads 4 houses natively on Master, scaling up to 16 houses via Expansion add-ons."
      ]
    },
    expansion: {
      tag: "Scalable Add-On",
      title: "Optional Expansion Add-Ons (4 → 16 Houses)",
      desc: "Stackable 4-channel sensor modules plug directly on top of Master inside the same weatherproof pole cabinet.",
      bullets: [
        "Each add-on adds 4 more pole lines (4 -> 8 -> 12 -> 16 houses per pole).",
        "Detected automatically at boot via unique bank jumpers — zero reprogramming.",
        "Uses external ADS1115 16-bit measurement chips sharing the same two-wire bus."
      ]
    },
    master: {
      tag: "The Pole Brain",
      title: "Master Box (Pole Concentrator)",
      desc: "Sits locked inside a weatherproof box on the street pole. Compares every pole line against its matching house Slave box continuously.",
      bullets: [
        "Runs dual-core ESP-32S: theft monitoring & radio on one side, Wi-Fi portal & 4G SMS on the other.",
        "Sounds loud buzzer, logs exact date/time via battery-backed RTC, and texts alerts over 4G LTE.",
        "Hosts the built-in offline website (mngt-gridguard.com) directly for technician phones."
      ]
    },
    sms: {
      tag: "Instant Auto-Report",
      title: "4G LTE Cellular SMS Alerts",
      desc: "Uses an ordinary prepaid SIM card inside Master to send immediate text alerts to the electric utility hotline whenever theft or tampering is confirmed.",
      bullets: [
        "Modern 4G LTE avoids discontinued 2G/3G networks (unlike older SIM800L modules).",
        "5-minute cooldown per house prevents SMS flooding and saves SIM load.",
        "Optionally allows authorized remote Wi-Fi On/Off via secret SMS PIN."
      ]
    },
    slave: {
      tag: "The Meter Watchdog",
      title: "Slave Boxes (1 per Customer House)",
      desc: "Sealed weatherproof watchdog installed right at the electric meter output — strictly BEFORE the customer's main breaker — reporting house Amps back over 433 MHz radio.",
      bullets: [
        "Zero monthly internet or SIM fees per house — talks free over 433 MHz (HC-12 or LoRa SX1278).",
        "Cannot be defeated by turning off home Wi-Fi or flipping the house breaker.",
        "Secured with a secret HMAC password stamp + one-time check number (anti-replay)."
      ]
    },
    phone: {
      tag: "100% Offline UI",
      title: "Technician Phone / Student Laptop Portal",
      desc: "Connect to GridGuard-Pole01 Wi-Fi right from the street and open http://mngt-gridguard.com to monitor live Amps, calibrate clamps, and export Excel proof reports.",
      bullets: [
        "Works completely offline with zero cellular data or internet required.",
        "Protected by login password, 5-attempt lockout, single active session, and auto-off Wi-Fi sleep.",
        "You can interact with the REAL Web Portal right in Section 6 below!"
      ]
    }
  };

  function renderTopoInspector(key) {
    const d = TOPO_DATA[key] || TOPO_DATA.master;
    document.querySelectorAll(".topo-node").forEach(function (g) {
      g.classList.toggle("selected", g.getAttribute("data-node") === key);
    });
    $("topoInspector").innerHTML =
      '<div>' +
      '<span class="pill pill-blue" style="margin-bottom:10px;">' + d.tag + "</span>" +
      "<h3>" + d.title + "</h3>" +
      '<p style="margin:6px 0 0;font-size:.88rem;color:var(--text-muted);">' + d.desc + "</p>" +
      "<ul>" + d.bullets.map(function (b) { return "<li>" + b + "</li>"; }).join("") + "</ul>" +
      "</div>" +
      '<div style="font-size:.78rem;color:var(--text-soft);border-top:1px solid var(--border);padding-top:10px;">Tip: Click any of the 6 blocks on the left to inspect its role.</div>';
  }
  document.querySelectorAll(".topo-node").forEach(function (g) {
    g.addEventListener("click", function () { renderTopoInspector(g.getAttribute("data-node")); });
  });
  renderTopoInspector("master");

  // 433 MHz Roll-Call & Replay Attack Simulator
  let rfNonce = 4812;
  let rfBusy = false;
  function clearRfClasses() {
    ["rfMaster", "rfS1", "rfS2", "rfS3", "rfS4"].forEach(function (id) {
      $(id).className = "rf-node-box";
    });
  }
  function appendRfLine(cls, txt) {
    const log = $("rfLog");
    const div = document.createElement("div");
    div.className = cls;
    div.textContent = txt;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  $("btnRfRollcall").addEventListener("click", function () {
    if (rfBusy) return;
    rfBusy = true;
    $("rfLog").innerHTML = "";
    const slaves = [
      { id: "rfS1", meter: "MTR-0001", amps: "2.38 A" },
      { id: "rfS2", meter: "MTR-0002", amps: "4.05 A" },
      { id: "rfS3", meter: "MTR-0003", amps: "1.18 A" },
      { id: "rfS4", meter: "MTR-0004", amps: "1.90 A" }
    ];
    let idx = 0;
    function nextPoll() {
      clearRfClasses();
      if (idx >= slaves.length) {
        appendRfLine("info", "✓ Roll call complete — 0 collisions because Slaves ONLY speak when called!");
        rfBusy = false;
        return;
      }
      const cur = slaves[idx];
      rfNonce += 1;
      $("rfMaster").classList.add("active");
      $(cur.id).classList.add("active");
      appendRfLine("info", "TX> MASTER -> " + cur.meter + " [REQ | Nonce #" + rfNonce + " | HMAC OK]");
      setTimeout(function () {
        $(cur.id).className = "rf-node-box replied";
        appendRfLine("ok", "RX< " + cur.meter + " -> MASTER [RSP " + cur.amps + " | Nonce #" + rfNonce + " | Verified ✓]");
        idx += 1;
        setTimeout(nextPoll, 480);
      }, 420);
    }
    nextPoll();
  });

  $("btnRfReplay").addEventListener("click", function () {
    if (rfBusy) return;
    clearRfClasses();
    $("rfLog").innerHTML = "";
    $("rfMaster").classList.add("blocked");
    $("rfS2").classList.add("blocked");
    appendRfLine("err", "ATTACK> Spoofed/Recorded packet sent: [RSP MTR-0002 4.05A | Old Nonce #4801]");
    appendRfLine("err", "REJECTED #1 (One-Time Check Number): Expected Nonce #" + (rfNonce + 1) + ", got stale #4801 -> DROPPED!");
    appendRfLine("err", "REJECTED #2 (Secret Password Stamp): Fake packet without shared HMAC key -> IGNORED!");
    appendRfLine("info", "BACKUP TRAP: If attacker jams 433 MHz while pole carries >0.30A -> triggers TAMPER ALERT!");
  });

  // =========================================================================
  // 3. SECTION 3 — SCENARIO QUICK JUMP BUTTONS
  // =========================================================================
  document.querySelectorAll(".js-load-sim").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const m = btn.getAttribute("data-sim");
      chkOutage.checked = false;
      chkBreakerOff.checked = false;
      chkSlaveCut.checked = false;
      if (m === "normal") { slHouse.value = "4.05"; slTap.value = "0"; }
      else if (m === "theft") { slHouse.value = "1.18"; slTap.value = "4.42"; }
      else if (m === "tamper") { slHouse.value = "2.81"; slTap.value = "0"; chkSlaveCut.checked = true; }
      else if (m === "offline") { slHouse.value = "0"; slTap.value = "0"; chkOutage.checked = true; }
      simConfirmChecks = (m === "theft" || m === "tamper") ? 3 : 0;
      renderSim();
      showView("sec-1", true);
    });
  });

  // =========================================================================
  // 4. SECTION 4 — 3 SYSTEM UNITS, EXPANSION STACKER, MODULES, CT CLAMP LAB
  // =========================================================================
  const UNITS = {
    master: {
      badge: "1 per street pole",
      title: 'Master Unit — "The Pole Brain"',
      desc: "Mounted in a sealed weatherproof enclosure on the street pole. Reads the first 4 houses directly, polls all Slave boxes over 433 MHz radio, hosts the offline technician Wi-Fi website, sounds the alarm buzzer, tracks exact time via coin-battery RTC, and sends 4G LTE SMS alerts.",
      points: [
        "Reads 4 customer pole lines built-in (expandable to 16).",
        "Sturdy 5V 4A power supply handles 4G LTE transmission bursts cleanly.",
        "Saves all customers, passwords, and theft history permanently in flash memory."
      ]
    },
    slave: {
      badge: "1 per customer house",
      title: 'Slave Unit — "The Meter Watchdog"',
      desc: "Installed inside a locked weatherproof box right at the outgoing wire of the customer's kWh meter — strictly BEFORE the house main breaker. Measures actual billed house Amps and answers Master's roll call over 433 MHz radio.",
      points: [
        "Zero SIM card or Wi-Fi needed per house (free 433 MHz radio link).",
        "Compact isolated 5V power supply + inline fuse protection.",
        "Supports either HC-12 or LoRa SX1278 433 MHz modules (auto-detected at boot)."
      ]
    },
    expansion: {
      badge: "0 to 3 optional add-ons",
      title: 'Expansion Add-On — "4-House Stack"',
      desc: "Plugs straight on top of Master like building blocks inside the same pole enclosure. Each add-on monitors 4 extra pole lines so one Master unit scales effortlessly from 4 → 8 → 12 → 16 houses with zero code edits.",
      points: [
        "Uses a unique bank jumper per layer (Lines 5–8, 9–12, 13–16).",
        "Auto-detected when Master boots or when you tap 'Check Hardware' in Settings.",
        "Shares the same 2-wire I2C bus without adding extra ESP32 boards."
      ]
    }
  };

  function renderUnit(key) {
    const u = UNITS[key] || UNITS.master;
    document.querySelectorAll(".unit-tab").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-unit") === key);
    });
    $("unitDetails").innerHTML =
      '<span class="pill pill-blue" style="margin-bottom:8px;">' + u.badge + "</span>" +
      '<h3 style="margin:0 0 8px;">' + u.title + "</h3>" +
      '<p style="margin:0 0 10px;font-size:.89rem;color:var(--text-muted);">' + u.desc + "</p>" +
      '<ul style="margin:0;padding-left:18px;font-size:.86rem;color:var(--text);">' +
      u.points.map(function (p) { return '<li style="margin-bottom:5px;">' + p + "</li>"; }).join("") +
      "</ul>";
  }
  document.querySelectorAll(".unit-tab").forEach(function (b) {
    b.addEventListener("click", function () { renderUnit(b.getAttribute("data-unit")); });
  });
  renderUnit("master");

  // Expansion Stack Visualizer
  function renderStack(expCount) {
    const total = 4 + expCount * 4;
    $("stackCapBadge").textContent = total + " Houses";
    document.querySelectorAll(".js-stack").forEach(function (b) {
      b.classList.toggle("active", Number(b.getAttribute("data-exp")) === expCount);
    });
    let html = '<div class="stack-tier tier-master"><span>Master Base Unit</span><span class="mono">Lines 1–4</span></div>';
    for (let i = 1; i <= expCount; i++) {
      const s = i * 4 + 1;
      const e = (i + 1) * 4;
      html += '<div class="stack-tier tier-exp"><span>Expansion Add-On #' + i + '</span><span class="mono">Lines ' + s + "–" + e + "</span></div>";
    }
    $("stackLayers").innerHTML = html;
  }
  document.querySelectorAll(".js-stack").forEach(function (b) {
    b.addEventListener("click", function () { renderStack(Number(b.getAttribute("data-exp"))); });
  });
  renderStack(0);

  // 7 Main Modules
  const MODULES = [
    {
      name: "ESP-32S Controller",
      short: "Smart dual-core brain inside every Master and Slave box that watches Amps, runs the offline website, and talks over radio.",
      why: "Why chosen over Arduino Uno: Two cores work side-by-side (live detection never pauses when opening the website), built-in Wi-Fi + flash storage, and multiple hardware serial ports."
    },
    {
      name: "SCT-013 Clip-On Current Clamp",
      short: "Snaps around the outside of one insulated power wire (like a clothespin) to read 30A, 50A, or 100A safely without cutting 220V wires.",
      why: "Why chosen over ACS712: Keeps dangerous 220V mains completely isolated from the circuit board and safely handles heavy household loads."
    },
    {
      name: "ADS1115 16-Bit Measurement Chip",
      short: "Reads tiny analog signals from up to 4 clip-on clamps with sharp, steady precision.",
      why: "Why chosen over ESP32's built-in ADC: Much cleaner, low-noise readings for catching small 0.50 A theft gaps, and up to 4 chips share two wires for 16 houses."
    },
    {
      name: "433 MHz Radio (HC-12 / LoRa SX1278)",
      short: "Long-range wireless walkie-talkie linking Master and Slaves up to ~500 m+ outdoors with zero internet needed.",
      why: "Why chosen over Wi-Fi or per-house SIMs: Homeowners cannot shut it off by unplugging their router, zero monthly per-house SIM fee, and passes cleanly through concrete walls."
    },
    {
      name: "4G LTE Cellular Modem",
      short: "Uses an ordinary prepaid SIM card inside Master to automatically text the electric company during theft or tamper alerts.",
      why: "Why chosen over 2G SIM800L: Older 2G/3G networks are being shut down nationwide; 4G LTE guarantees modern, reliable SMS delivery."
    },
    {
      name: "Battery-Backed Real-Time Clock",
      short: "Uses a CR2032 coin battery so every saved theft log keeps the exact date and time even after long blackouts.",
      why: "Why needed offline: Outdoor street poles have no internet NTP clock — accurate timestamps make exported Excel logs solid legal/audit proof."
    },
    {
      name: "Isolated 5V Power Supply + Fuses",
      short: "Safely converts 220V AC to steady 5V DC (5V 4A on Master, compact 5V on Slave) with inline fuse protection.",
      why: "Why heavy-duty 4A on Master: Absorbs brief 2A 4G LTE SMS transmission bursts cleanly without ever restarting the ESP-32S."
    }
  ];

  const modGrid = $("modulesGrid");
  MODULES.forEach(function (m) {
    const card = document.createElement("div");
    card.className = "mod-card";
    card.innerHTML =
      '<div class="mod-head"><h4>' + m.name + '</h4><span style="font-size:.75rem;color:var(--blue);font-weight:700;">Why? ▾</span></div>' +
      '<p class="mod-short">' + m.short + "</p>" +
      '<div class="mod-why">' + m.why + "</div>";
    card.addEventListener("click", function () { card.classList.toggle("open"); });
    modGrid.appendChild(card);
  });

  // CT Clamp Single vs Both Wires Lab
  function setCtLab(both) {
    const nw = $("ctNeutralWire");
    const nt = $("ctNeutralTxt");
    const rd = $("ctReadoutTxt");
    const ex = $("ctLabExplain");
    if (both) {
      nw.setAttribute("y1", "96");
      nw.setAttribute("y2", "96");
      nt.setAttribute("y", "114");
      nt.textContent = "NEUTRAL (← -4.00 A · INSIDE!)";
      rd.textContent = "Reads: 0.00 A";
      rd.setAttribute("fill", "#f87171");
      ex.innerHTML = "<strong>CANCELED TO 0.00 A!</strong> Live carries <code>+4.00 A</code> going into the house and Neutral carries <code>-4.00 A</code> returning — their magnetic fields are equal and opposite, canceling out to <strong>0.00 A</strong>!";
    } else {
      nw.setAttribute("y1", "138");
      nw.setAttribute("y2", "138");
      nt.setAttribute("y", "152");
      nt.textContent = "NEUTRAL (← -4.00 A · OUTSIDE)";
      rd.textContent = "Reads: 4.00 A";
      rd.setAttribute("fill", "#34d399");
      ex.innerHTML = "<strong>CORRECT — Reads 4.00 A!</strong> Clamping ONLY the Red Live wire with the <code>K → L</code> arrow facing the house reads the full current cleanly without cutting insulation.";
    }
  }
  $("btnCtSingle").addEventListener("click", function () { setCtLab(false); });
  $("btnCtBoth").addEventListener("click", function () { setCtLab(true); });

  // =========================================================================
  // 5. SECTION 5 — SAFETY CHECKLIST & 4-SCENARIO BENCH DEMO SCRIPT
  // =========================================================================
  const safetyInputs = Array.from(document.querySelectorAll("#safetyChecklist input[type='checkbox']"));
  function updateSafety() {
    let n = 0;
    safetyInputs.forEach(function (cb) {
      cb.closest(".check-item").classList.toggle("checked", cb.checked);
      if (cb.checked) n += 1;
    });
    const b = $("safetyBadge");
    b.textContent = n === safetyInputs.length ? "✓ 5 / 5 Bench Ready!" : (n + " / 5 Safety Checks");
    b.className = "pill " + (n === safetyInputs.length ? "pill-ok" : "pill-warn");
  }
  safetyInputs.forEach(function (cb) { cb.addEventListener("change", updateSafety); });

  const DEMO_SCRIPTS = {
    normal: {
      pill: '<span class="pill pill-ok">Expected: NORMAL (Green)</span>',
      steps: [
        "Confirm 220V bench wiring is safe and both Master & Slave boxes are powered ON.",
        "Plug a light bulb or electric fan into the <strong>House Load</strong> outlet located <em>after</em> the kWh meter.",
        "Open the live Web Portal Overview tab: verify <strong>Pole (A)</strong> and <strong>House (A)</strong> match closely (difference &lt; 0.50 A) and status stays green <strong>NORMAL</strong>."
      ]
    },
    theft: {
      pill: '<span class="pill pill-err">Expected: THEFT ALERT (Red + Buzzer + SMS)</span>',
      steps: [
        "Keep the normal House Load running after the kWh meter.",
        "Plug a second appliance (fan or bulb &gt; 0.50 A) into the <strong>Illegal Tap Test Point</strong> wired <em>before</em> the kWh meter.",
        "Watch <strong>Pole (A)</strong> jump while <strong>House (A)</strong> stays low — after ~10 seconds confirmation, status flips red <strong>THEFT ALERT</strong>, buzzer alarms, Event Log saves proof, and 4G SMS sends."
      ]
    },
    tamper: {
      pill: '<span class="pill pill-err">Expected: TAMPER ALERT (Red + Buzzer + SMS)</span>',
      steps: [
        "Turn on a House Load (&gt; 0.30 A) so current is visibly flowing from the street pole.",
        "Switch OFF or unplug the <strong>Slave Box</strong> (e.g. <code>MTR-0001</code>) to simulate customer tampering.",
        "Master sees electricity still flowing on the pole wire with no wireless reply and raises an immediate red <strong>TAMPER ALERT</strong> + SMS!"
      ]
    },
    offline: {
      pill: '<span class="pill pill-muted">Expected: OFFLINE (Gray, Zero False Alarm)</span>',
      steps: [
        "Cut the <strong>incoming service supply</strong> feeding that house line so power genuinely drops to 0.00 A.",
        "Both the house load and Slave box lose power completely.",
        "Watch Master mark the house cleanly gray <strong>OFFLINE</strong> with quiet buzzer and zero SMS spam."
      ]
    }
  };

  function renderDemoScript(key) {
    const d = DEMO_SCRIPTS[key] || DEMO_SCRIPTS.normal;
    document.querySelectorAll(".demo-tab").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-demo") === key);
    });
    $("demoScriptBody").innerHTML = d.pill + '<ol class="demo-steps">' +
      d.steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ol>";
  }
  document.querySelectorAll(".demo-tab").forEach(function (b) {
    b.addEventListener("click", function () { renderDemoScript(b.getAttribute("data-demo")); });
  });
  renderDemoScript("normal");

  // =========================================================================
  // 6. SECTION 6 — ACTUAL LIVE EMBEDDED WEB PORTAL CONTROLLER
  // =========================================================================
  const portalFrame = $("portalFrame");
  const portalShell = $("portalShell");
  const btnPortalExp = $("btnPortalExp");
  const btnPortalRf = $("btnPortalRf");
  const btnPortalDash = $("btnPortalDash");
  const btnPortalLogin = $("btnPortalLogin");
  const btnPortalPhone = $("btnPortalPhone");

  function sendPortalCmd(cmd) {
    if (portalFrame && portalFrame.contentWindow) {
      portalFrame.contentWindow.postMessage(Object.assign({ type: "GG_DEMO_CMD" }, cmd), "*");
    }
  }

  function ensurePortalDashboard(afterFn) {
    const isLogin = portalFrame.getAttribute("src").indexOf("login.html") >= 0;
    if (isLogin) {
      portalFrame.onload = function () {
        portalFrame.onload = null;
        setTimeout(function () { if (afterFn) afterFn(); }, 180);
      };
      portalFrame.setAttribute("src", "portal/index.html");
      btnPortalDash.classList.add("active");
      btnPortalLogin.classList.remove("active");
    } else if (afterFn) {
      afterFn();
    }
  }

  document.querySelectorAll(".js-portal-sc").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const sc = btn.getAttribute("data-sc");
      ensurePortalDashboard(function () {
        sendPortalCmd({ action: "scenario", value: sc });
        sendPortalCmd({ action: "switchTab", tab: "dashboard" });
      });
    });
  });

  document.querySelectorAll(".js-load-portal").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const sc = btn.getAttribute("data-portal");
      showView("sec-6", true);
      ensurePortalDashboard(function () {
        sendPortalCmd({ action: "scenario", value: sc });
        sendPortalCmd({ action: "switchTab", tab: "dashboard" });
      });
    });
  });

  $("btnPushToPortal").addEventListener("click", function () {
    const s = computeSimValues();
    showView("sec-6", true);
    ensurePortalDashboard(function () {
      sendPortalCmd({
        action: "syncCustomMeter",
        payload: { poleAmps: s.poleSees, houseAmps: s.houseSees, offline: !s.slaveOnline, threshold: s.thresh }
      });
      sendPortalCmd({ action: "switchTab", tab: "dashboard" });
    });
  });

  btnPortalExp.addEventListener("click", function () {
    ensurePortalDashboard(function () {
      sendPortalCmd({ action: "cycleExpansion" });
    });
  });

  btnPortalRf.addEventListener("click", function () {
    ensurePortalDashboard(function () {
      sendPortalCmd({ action: "toggleRadio" });
    });
  });

  btnPortalDash.addEventListener("click", function () {
    portalFrame.setAttribute("src", "portal/index.html");
    btnPortalDash.classList.add("active");
    btnPortalLogin.classList.remove("active");
  });

  btnPortalLogin.addEventListener("click", function () {
    portalFrame.setAttribute("src", "portal/login.html");
    btnPortalLogin.classList.add("active");
    btnPortalDash.classList.remove("active");
  });

  btnPortalPhone.addEventListener("click", function () {
    const on = portalShell.classList.toggle("phone-mode");
    btnPortalPhone.classList.toggle("active", on);
    btnPortalPhone.textContent = on ? "💻 Desktop Preview" : "📱 Phone Preview";
  });

  $("btnPortalReset").addEventListener("click", function () {
    ensurePortalDashboard(function () {
      sendPortalCmd({ action: "reset" });
      sendPortalCmd({ action: "switchTab", tab: "dashboard" });
    });
  });

  const TOUR_TIPS = {
    dashboard: "<strong>Try this:</strong> Watch live Pole vs House Amps update every 2s, click any <code>?</code> info icon, or trigger <em>⚡ Illegal Tap</em> above!",
    customers: "<strong>Try this:</strong> Click <code>+ Add Customer</code> to assign a new house line, or click <code>Cal</code> on any row to open the live Clamp-Meter Calibration modal!",
    settings: "<strong>Try this:</strong> Click <code>🧩 Boards</code> above to stack Expansion Add-Ons, then click <code>Check Hardware</code>, <code>Send Test Text</code>, or <code>Sync Clock to Device</code>!",
    logs: "<strong>Try this:</strong> Every simulated theft or tamper adds a dated proof row here — click <code>Export Excel</code> or <code>Export CSV</code> to download a real report!",
    security: "<strong>Try this:</strong> Switch Wi-Fi Mode to <em>Auto-Off Timer</em>, enable <em>Remote Wi-Fi by text message</em>, or test typing <code>CONFIRM</code> to save security policies!"
  };

  document.querySelectorAll(".js-tour").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const tab = btn.getAttribute("data-tab");
      document.querySelectorAll(".tour-pill").forEach(function (x) {
        x.classList.toggle("active", x === btn);
      });
      $("portalTourTip").innerHTML = TOUR_TIPS[tab] || "";
      ensurePortalDashboard(function () {
        sendPortalCmd({ action: "switchTab", tab: tab });
      });
    });
  });

  window.addEventListener("message", function (ev) {
    const d = ev && ev.data;
    if (!d || d.type !== "GG_DEMO_STATE") return;
    document.querySelectorAll(".js-portal-sc").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-sc") === d.scenario);
    });
    btnPortalExp.textContent = "🧩 Boards: " + d.adsChips + "/4 (" + (d.adsChips * 4) + " Lines)";
    btnPortalRf.textContent = "📡 RF: " + d.rfType;
    if (d.page === "login") {
      btnPortalLogin.classList.add("active");
      btnPortalDash.classList.remove("active");
    } else {
      btnPortalDash.classList.add("active");
      btnPortalLogin.classList.remove("active");
    }
  });

  // =========================================================================
  // 7. SECTION 7 — INTERACTIVE TROUBLESHOOTING DIAGNOSTIC HELPER
  // =========================================================================
  const TROUBLESHOOT = [
    {
      symptom: "Sensor reads 0.00 A even when appliances are ON",
      cause: "Both the Red Live wire AND Blue Neutral wire are inside the same CT clamp, so their equal and opposite magnetic fields cancel out to 0.00 A.",
      fix: "Switch OFF 220V AC, open the CT clamp, and re-clamp around ONLY the Red Live wire with the K -> L arrow pointing toward the house."
    },
    {
      symptom: "GridGuard-Pole01 Wi-Fi network is missing",
      cause: "Field power-saving Wi-Fi Auto-Off Timer put the local Wi-Fi AP to sleep to save power and block unauthorized passersby.",
      fix: "Press the Master wake button briefly inside the pole enclosure (or text AP ON <PIN> from the registered alert mobile number if remote SMS wake is enabled)."
    },
    {
      symptom: "House shows TAMPER ALERT immediately",
      cause: "Wrong Meter ID (e.g. MTR-0001), mismatched 433 MHz radio channel, Slave box turned off, or missing 433 MHz antenna.",
      fix: "Verify the Slave Meter ID and RF Channel (Channel 1 default) match Customer Meters and Settings in Master, and confirm Slave power & antenna connections."
    },
    {
      symptom: "4G SMS alert fails to send",
      cause: "SIM card still has a PIN lock, zero prepaid SMS load, weak cellular signal, or Master is powered only from weak USB.",
      fix: "Remove SIM PIN lock on a phone first, confirm SMS load, power Master from its 5V 4A supply, and tap Send Test Text under Settings."
    },
    {
      symptom: "Expansion add-on lines show disabled / not installed",
      cause: "Two stacked Expansion add-ons share the same bank address jumper, or no bank jumper is installed.",
      fix: "Verify each stacked add-on uses one unique bank setting (Lines 5–8, 9–12, or 13–16), then tap Check Hardware in Settings."
    },
    {
      symptom: "Forgot admin login password",
      cause: "Custom admin password was changed and forgotten.",
      fix: "Hold the Master service/reset button down for 5+ seconds to restore default credentials (admin / admin1234), unless physical reset lock was enabled under Access Security."
    }
  ];

  function renderTroubleshoot(idx) {
    const item = TROUBLESHOOT[idx] || TROUBLESHOOT[0];
    document.querySelectorAll(".ts-btn").forEach(function (b, i) {
      b.classList.toggle("active", i === idx);
    });
    $("tsResult").innerHTML =
      '<span class="pill pill-warn" style="margin-bottom:10px;">Diagnostic Match #' + (idx + 1) + "</span>" +
      "<h3>" + item.symptom + "</h3>" +
      '<div class="ts-block"><strong>Likely Cause</strong>' + item.cause + "</div>" +
      '<div class="ts-block" style="border-color:#a7f3d0;background:var(--green-soft);"><strong>Easy Step-by-Step Fix</strong>' + item.fix + "</div>";
  }

  const tsList = $("tsList");
  TROUBLESHOOT.forEach(function (item, idx) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ts-btn";
    b.textContent = (idx + 1) + ". " + item.symptom;
    b.addEventListener("click", function () { renderTroubleshoot(idx); });
    tsList.appendChild(b);
  });
  renderTroubleshoot(0);

  // =========================================================================
  // 8. SECTION 8 — STUDY DEFENSE Q&A COACH (ALL 20 PANELIST QUESTIONS)
  // =========================================================================
  const QA_DATA = [
    {
      id: 1, cat: "A", catName: "A. Detection & Electrical Changes",
      q: "Q1. What happens during sudden power spikes, like when a refrigerator, air conditioner, or water pump turns on? Will that cause a false alarm?",
      a: "<p><strong>No — three smart checks stop appliance startups from causing false alarms:</strong></p><ol><li><strong>Both sensors see the startup together:</strong> A fridge or motor inside the house pulls the same startup surge through both the Pole wire and the House meter wire, so the <em>difference</em> stays almost zero.</li><li><strong>Smooth averaging:</strong> Each sensor takes a steady average reading instead of reacting to one split-second jump.</li><li><strong>Wait-and-confirm timer (~10 seconds):</strong> GridGuard waits for missing power to persist across several consecutive checks (~10 seconds) before alarming, logging, or texting.</li></ol>"
    },
    {
      id: 2, cat: "A", catName: "A. Detection & Electrical Changes",
      q: "Q2. Won't small differences from long wires or sensor tolerance trigger false alarms?",
      a: "<p><strong>No — GridGuard has built-in wiggle room and easy on-screen matching:</strong></p><ul><li><strong>Ignores tiny idle hum:</strong> Background electrical hum when appliances are off is automatically clamped to <code>0.00 A</code>.</li><li><strong>Safe allowance (0.50 A default):</strong> Harmless tiny differences stay green <strong>NORMAL</strong> until more than <code>0.50 A</code> goes missing, adjustable per house in the portal.</li><li><strong>Easy matching (Cal):</strong> Technicians can calibrate sensors against a handheld clamp meter directly inside <strong>Customer Meters</strong> without touching code.</li></ul>"
    },
    {
      id: 3, cat: "A", catName: "A. Detection & Electrical Changes",
      q: "Q3. What if a homeowner tries to trick the system by flipping off their house breaker or unplugging/breaking the Slave box?",
      a: "<p><strong>GridGuard catches both tricks:</strong></p><ul><li><strong>Installed strictly before the house breaker:</strong> The Slave clamp and sealed Slave box sit right at the electric meter's outgoing wire — locked away from the homeowner — so flipping off the house breaker keeps Slave powered on reporting <code>0.00 A</code> (<strong>NORMAL</strong>).</li><li><strong>Caught if unplugged while power flows:</strong> If someone cuts power to or breaks the Slave box while current (<code>&gt; 0.30 A</code>) still flows from the pole, Master triggers a red <strong>TAMPER ALERT</strong>, logs it, and sends an SMS!</li></ul>"
    },
    {
      id: 4, cat: "A", catName: "A. Detection & Electrical Changes",
      q: "Q4. How does GridGuard know the difference between a real brownout/blackout and someone tampering with the Slave box?",
      a: "<p>It checks <strong>both sides together</strong>:</p><ul><li><strong>Slave silent + Electricity still flowing at Pole (&gt; 0.30 A):</strong> Someone unplugged, cut, or blocked the Slave box while using power → <strong>TAMPER ALERT (Red) + SMS Alert</strong>.</li><li><strong>Slave silent + Zero electricity at Pole (0.00 A):</strong> Real blackout or utility disconnect → <strong>OFFLINE (Gray)</strong> with <strong>zero false alarm</strong> and zero wasted SMS load.</li></ul>"
    },
    {
      id: 5, cat: "A", catName: "A. Detection & Electrical Changes",
      q: "Q5. What if someone plugs in an appliance or taps wire after their electric meter (for example, inside their living room)?",
      a: "<p>Electricity that already passed through the kWh meter is <strong>already counted on the customer's monthly electric bill</strong>. Electricity theft (\"jumper\" / illegal tapping) happens when someone taps wires <strong>between the street pole and the billing meter</strong> so power bypasses the meter — and that is what GridGuard watches continuously.</p>"
    },
    {
      id: 6, cat: "B", catName: "B. Hardware Choices",
      q: "Q6. Why use an ESP-32S instead of an Arduino Uno or Arduino Nano?",
      a: "<p><strong>An Arduino Uno isn't strong enough to do all of GridGuard's jobs at once:</strong></p><ul><li><strong>Two brains working side-by-side:</strong> Dual cores run continuous theft detection &amp; radio on one side while serving the Wi-Fi portal, 4G SMS, and clock on the other.</li><li><strong>Built-in Wi-Fi and flash storage:</strong> Hosts the entire offline website, customer list, and theft history with no external shields or SD cards.</li><li><strong>Extra hardware serial ports:</strong> Talks cleanly to both the wireless radio and 4G LTE modem while keeping USB free.</li></ul>"
    },
    {
      id: 7, cat: "B", catName: "B. Hardware Choices",
      q: "Q7. Why add the external ADS1115 measurement chip instead of plugging sensors straight into the ESP32?",
      a: "<ul><li><strong>Much steadier, clearer readings:</strong> ESP32's built-in ADC is noisier and less linear, making small <code>0.50 A</code> gaps harder to measure reliably. The 16-bit <strong>ADS1115</strong> delivers sharp, steady readings.</li><li><strong>Easy growth:</strong> Four ADS1115 chips share the same two I2C wires, scaling Master smoothly from <strong>4 up to 16 houses</strong>.</li></ul>"
    },
    {
      id: 8, cat: "B", catName: "B. Hardware Choices",
      q: "Q8. Why use clip-on SCT-013 clamps instead of cut-and-splice current sensors like the ACS712?",
      a: "<ul><li><strong>Safe without cutting wires:</strong> ACS712 requires cutting live 220V wires and sending full mains current through the PCB. <strong>SCT-013 clamps</strong> snap safely around insulated wire, keeping dangerous 220V fully isolated from the board.</li><li><strong>Handles heavy home loads:</strong> Measures <code>30 A</code>, <code>50 A</code>, or <code>100 A</code> lines safely without overheating.</li></ul>"
    },
    {
      id: 9, cat: "B", catName: "B. Hardware Choices",
      q: "Q9. Why use a 4G LTE modem instead of older, cheaper 2G text modules like the SIM800L?",
      a: "<p>Many mobile networks have already shut down or phased out old <strong>2G and 3G signals</strong> (which SIM800L depends on). Using a <strong>4G LTE</strong> modem guarantees reliable, modern SMS delivery with an ordinary prepaid SIM card.</p>"
    },
    {
      id: 10, cat: "B", catName: "B. Hardware Choices",
      q: "Q10. Why add a separate Real-Time Clock with a coin battery when the unit already has Wi-Fi and 4G?",
      a: "<p>Because <strong>GridGuard operates completely offline outdoors</strong> without relying on internet time servers. The CR2032 battery-backed watch chip keeps exact date and time for years — even through blackouts — so exported Excel reports always show accurate proof.</p>"
    },
    {
      id: 11, cat: "B", catName: "B. Hardware Choices",
      q: "Q11. How do the boxes survive rain, outdoor heat, and electrical surges safely?",
      a: "<ul><li><strong>Sealed rainproof boxes:</strong> Both Master and Slave sit inside IP65 weatherproof ABS enclosures with clean external sensor plugs.</li><li><strong>Safe power conversion &amp; fuses:</strong> Master uses a sturdy <code>5V 4A</code> power supply (handling 4G SMS bursts without rebooting) and each Slave uses a compact isolated <code>5V</code> module, each protected by inline fuses.</li></ul>"
    },
    {
      id: 12, cat: "C", catName: "C. Wireless & Security",
      q: "Q12. Why use 433 MHz wireless radio (HC-12 or LoRa SX1278) between the Pole and Houses instead of Wi-Fi, Bluetooth, or SIM cards in every Slave box?",
      a: "<ul><li><strong>Cannot be turned off by the homeowner:</strong> Unplugging a home Wi-Fi router cannot interrupt monitoring.</li><li><strong>Zero monthly cost per house:</strong> Only the Master box needs one SIM card; all Slave boxes communicate free over <code>433 MHz</code> (supporting either <code>HC-12</code> or <code>LoRa SX1278</code>, auto-detected at boot).</li><li><strong>Stronger outdoor reach:</strong> Reaches ~500 m+ outdoors and penetrates concrete walls and metal meter boxes far better than Wi-Fi or Bluetooth.</li></ul>"
    },
    {
      id: 13, cat: "C", catName: "C. Wireless & Security",
      q: "Q13. Can a clever person hack, fake, or copy-and-replay the 433 MHz wireless signal from their house?",
      a: "<p><strong>No — every radio check-in has two locks, plus a backup trap:</strong></p><ol><li><strong>Secret password stamp (HMAC):</strong> Every message carries a cryptographic stamp built from a shared secret key — fake packets are ignored immediately.</li><li><strong>One-time check number (Nonce):</strong> Master sends a fresh, changing number with every poll, so recording and replaying an old \"Normal\" reply is rejected instantly.</li><li><strong>Jamming trap:</strong> Trying to jam 433 MHz while pole load flows (&gt; 0.30 A) triggers a <strong>TAMPER ALERT</strong> automatically.</li></ol>"
    },
    {
      id: 14, cat: "C", catName: "C. Wireless & Security",
      q: "Q14. Won't multiple Slave boxes talk at the same time on the same radio channel and scramble each other?",
      a: "<p><strong>No — Master runs a strict roll call:</strong> Slaves <strong>never speak unless spoken to</strong>. Master polls one house Meter ID at a time with a brief pause between houses, and only that single Slave replies — preventing collisions even with 16 houses.</p>"
    },
    {
      id: 15, cat: "C", catName: "C. Wireless & Security",
      q: "Q15. How do you stop text-alert spamming (draining SIM load) and keep neighbors out of the Master's Wi-Fi dashboard?",
      a: "<ul><li><strong>No SMS flooding:</strong> A <code>5-minute</code> cooldown timer per house prevents repeated alert texts for the same ongoing incident.</li><li><strong>Locked-down Wi-Fi portal:</strong> Outdoor units keep Wi-Fi OFF by default until woken by the locked cabinet button or authorized SMS Wake PIN; 5 failed logins trigger a 5-minute lockout, only 1 session is allowed at a time, and SSID can be hidden.</li></ul>"
    },
    {
      id: 16, cat: "D", catName: "D. Reliability & Maintenance",
      q: "Q16. What happens if power completely goes out at the street pole? Are saved names, passwords, and theft history erased?",
      a: "<p><strong>No:</strong> Customer lists, alert limits, passwords, and saved theft history live in <strong>permanent non-volatile flash memory</strong> inside the chip so nothing is lost during blackouts, while the coin battery keeps the clock running accurately.</p>"
    },
    {
      id: 17, cat: "D", catName: "D. Reliability & Maintenance",
      q: "Q17. Can one pole handle more than 4 houses, and can field staff check it without bringing a laptop?",
      a: "<ul><li><strong>Easy growth:</strong> Adding up to <strong>3 Expansion Add-Ons</strong> scales one Master smoothly from 4 → 8 → 12 → 16 houses automatically.</li><li><strong>Phone-friendly maintenance:</strong> Any lineman can open <code>http://mngt-gridguard.com</code> on a phone to view live Amps, click <strong>Check Hardware</strong>, calibrate with <strong>Cal</strong>, sync the clock, test 4G SMS, and export Excel proof reports on-site.</li></ul>"
    },
    {
      id: 18, cat: "E", catName: "E. Real-World Limits & Future Upgrades",
      q: "Q18. Why doesn't GridGuard automatically cut off power to a thief's house the moment theft is detected?",
      a: "<p><strong>By design, automatic remote cutoffs carry serious safety, medical, and legal risks</strong> — cutting electricity to a home with medical equipment during a glitch or before physical inspection puts the utility at risk. GridGuard delivers reliable detection, dated proof logs, and instant alerts so trained linemen can inspect safely on-site. <em>(A relay cutoff can be added later if desired.)</em></p>"
    },
    {
      id: 19, cat: "E", catName: "E. Real-World Limits & Future Upgrades",
      q: "Q19. Why use GridGuard instead of replacing every household's meter with a pricey commercial smart meter?",
      a: "<p>Replacing every meter across a town is expensive — and smart meters inside houses <strong>still miss illegal jumper wires tapped before the meter</strong> unless the pole line is watched too. GridGuard works alongside existing analog or digital kWh meters at much lower cost with zero monthly home internet fees.</p>"
    },
    {
      id: 20, cat: "E", catName: "E. Real-World Limits & Future Upgrades",
      q: "Q20. What are the system's current limitations, and what upgrades do you recommend for future researchers?",
      a: "<ul><li><strong>Current Limits:</strong> Built for standard single-phase 220V residential lines (4–16 houses/pole); requires 4G signal at the pole for SMS (buzzer &amp; logs still work offline); measures Amps to detect bypass tapping alongside existing billing meters.</li><li><strong>Future Upgrades:</strong> Add rechargeable backup battery / solar panel on Master, build a central utility map dashboard aggregating multiple poles, and expand to heavy three-phase commercial buildings.</li></ul>"
    }
  ];

  let mastered = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(MASTERY_KEY) || "[]");
    if (Array.isArray(saved)) mastered = new Set(saved);
  } catch (_) {}

  function saveMastery() {
    try { localStorage.setItem(MASTERY_KEY, JSON.stringify(Array.from(mastered))); } catch (_) {}
    const pct = Math.round((mastered.size / QA_DATA.length) * 100);
    $("heroMasteryText").textContent = mastered.size + " / " + QA_DATA.length + " Mastered";
    $("heroMasteryBar").style.width = pct + "%";
  }

  let qaCat = "all";
  let qaQuery = "";
  let qaMode = "list";
  let fcIndex = 0;
  let fcDeck = QA_DATA.slice();

  function getFilteredQa() {
    const q = qaQuery.trim().toLowerCase();
    return QA_DATA.filter(function (item) {
      if (qaCat !== "all" && item.cat !== qaCat) return false;
      if (q && (item.q.toLowerCase().indexOf(q) < 0 && item.a.toLowerCase().indexOf(q) < 0)) return false;
      return true;
    });
  }

  function renderQaList() {
    const list = getFilteredQa();
    const wrap = $("qaListView");
    if (list.length === 0) {
      wrap.innerHTML = '<div style="padding:18px;text-align:center;color:var(--text-soft);">No questions match that search filter.</div>';
      return;
    }
    wrap.innerHTML = "";
    list.forEach(function (item) {
      const isM = mastered.has(item.id);
      const card = document.createElement("div");
      card.className = "qa-item" + (isM ? " mastered" : "");
      card.innerHTML =
        '<button type="button" class="qa-q"><span>' + item.q + '</span><span style="flex-shrink:0;font-size:.78rem;color:var(--blue);">' + (isM ? "✓ Mastered" : "Answer ▾") + "</span></button>" +
        '<div class="qa-a">' + item.a +
        '<div class="qa-meta-bar"><span style="color:var(--text-soft);">' + item.catName + '</span>' +
        '<button type="button" class="btn btn-sm ' + (isM ? "btn-emerald" : "btn-outline") + ' js-mark-qa">' + (isM ? "✓ Mastered (Click to Unmark)" : "Mark as Mastered ✓") + "</button></div></div>";
      card.querySelector(".qa-q").addEventListener("click", function () { card.classList.toggle("open"); });
      card.querySelector(".js-mark-qa").addEventListener("click", function (e) {
        e.stopPropagation();
        if (mastered.has(item.id)) mastered.delete(item.id); else mastered.add(item.id);
        saveMastery();
        renderQaList();
        renderFlashcard();
      });
      wrap.appendChild(card);
    });
  }

  function renderFlashcard() {
    const list = getFilteredQa();
    if (list.length === 0) {
      $("fcQuestion").textContent = "No questions match the current filter.";
      $("fcAnswer").classList.add("hidden");
      return;
    }
    fcDeck = fcDeck.filter(function (x) { return list.some(function (y) { return y.id === x.id; }); });
    if (fcDeck.length !== list.length) fcDeck = list.slice();
    if (fcIndex >= fcDeck.length) fcIndex = 0;
    if (fcIndex < 0) fcIndex = fcDeck.length - 1;

    const item = fcDeck[fcIndex];
    const isM = mastered.has(item.id);
    $("fcCategory").textContent = item.catName;
    $("fcCounter").textContent = "Card " + (fcIndex + 1) + " / " + fcDeck.length + (isM ? " · ✓ Mastered" : "");
    $("fcQuestion").textContent = item.q;
    $("fcAnswer").innerHTML = item.a;
    $("fcAnswer").classList.add("hidden");
    $("btnFcReveal").textContent = "Reveal Answer";
    $("btnFcMaster").textContent = isM ? "✓ Mastered (Undo)" : "✓ Mark Mastered";
  }

  document.querySelectorAll("#qaCats button").forEach(function (b) {
    b.addEventListener("click", function () {
      qaCat = b.getAttribute("data-cat");
      document.querySelectorAll("#qaCats button").forEach(function (x) { x.classList.toggle("active", x === b); });
      fcIndex = 0;
      fcDeck = getFilteredQa();
      renderQaList();
      renderFlashcard();
    });
  });

  $("qaSearch").addEventListener("input", function (e) {
    qaQuery = e.target.value;
    fcIndex = 0;
    fcDeck = getFilteredQa();
    renderQaList();
    renderFlashcard();
  });

  let expandedAll = false;
  $("btnExpandAll").addEventListener("click", function () {
    expandedAll = !expandedAll;
    document.querySelectorAll("#qaListView .qa-item").forEach(function (c) { c.classList.toggle("open", expandedAll); });
    $("btnExpandAll").textContent = expandedAll ? "Collapse All" : "Expand All";
  });

  function setQaMode(mode) {
    qaMode = mode;
    $("qaListView").classList.toggle("hidden", mode !== "list");
    $("qaQuizView").classList.toggle("hidden", mode !== "quiz");
    $("btnExpandAll").classList.toggle("hidden", mode !== "list");
    $("btnModeList").className = "btn btn-sm " + (mode === "list" ? "btn-primary" : "btn-outline");
    $("btnModeQuiz").className = "btn btn-sm " + (mode === "quiz" ? "btn-primary" : "btn-outline");
    if (mode === "quiz") renderFlashcard();
  }
  $("btnModeList").addEventListener("click", function () { setQaMode("list"); });
  $("btnModeQuiz").addEventListener("click", function () { setQaMode("quiz"); });

  $("btnFcReveal").addEventListener("click", function () {
    const hidden = $("fcAnswer").classList.toggle("hidden");
    $("btnFcReveal").textContent = hidden ? "Reveal Answer" : "Hide Answer";
  });
  $("btnFcMaster").addEventListener("click", function () {
    const item = fcDeck[fcIndex];
    if (!item) return;
    if (mastered.has(item.id)) mastered.delete(item.id); else mastered.add(item.id);
    saveMastery();
    renderQaList();
    renderFlashcard();
  });
  $("btnFcNext").addEventListener("click", function () { fcIndex += 1; renderFlashcard(); });
  $("btnFcPrev").addEventListener("click", function () { fcIndex -= 1; renderFlashcard(); });
  $("btnFcShuffle").addEventListener("click", function () {
    for (let i = fcDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = fcDeck[i]; fcDeck[i] = fcDeck[j]; fcDeck[j] = tmp;
    }
    fcIndex = 0;
    renderFlashcard();
  });

  saveMastery();
  renderQaList();
  renderFlashcard();

  // =========================================================================
  // 9. IMAGE LIGHTBOX MODAL
  // =========================================================================
  const lb = $("lightbox");
  const lbImg = $("lightboxImg");
  const lbCap = $("lightboxCap");
  function openLightbox(src, cap) {
    lbImg.src = src;
    lbCap.textContent = cap || "Diagram Preview";
    lb.classList.remove("hidden");
  }
  function closeLightbox() { lb.classList.add("hidden"); }

  document.querySelectorAll("[data-zoom]").forEach(function (el) {
    el.addEventListener("click", function () {
      openLightbox(el.getAttribute("data-zoom"), el.getAttribute("data-caption"));
    });
  });
  $("lightboxClose").addEventListener("click", closeLightbox);
  lb.addEventListener("click", function (e) { if (e.target === lb) closeLightbox(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeLightbox(); });
})();
