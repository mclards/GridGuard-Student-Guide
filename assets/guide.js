/* GridGuard / Watt a Theft! — Interactive Student Guide Engine (v2) */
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

  function centerHorizontalItem(container, item) {
    if (!container || !item || container.scrollWidth <= container.clientWidth) return;
    const left = item.offsetLeft - (container.clientWidth - item.offsetWidth) / 2;
    try {
      container.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
    } catch (_) {
      container.scrollLeft = Math.max(0, left);
    }
  }

  function updateExplorationUI() {
    const count = visitedTabs.size;
    const pct = Math.round((count / 8) * 100);
    if (scrollFill) scrollFill.style.width = pct + "%";
    const txt = $("heroExploredText");
    const bar = $("heroExploredBar");
    const mob = $("mobileProgBadge");
    if (txt) txt.textContent = count + " / 8";
    if (bar) bar.style.width = pct + "%";
    if (mob) mob.textContent = count + " / 8";
    document.querySelectorAll("[data-visit-badge]").forEach(function (el) {
      el.textContent = visitedTabs.has(el.getAttribute("data-visit-badge")) ? "✓ Visited" : "";
    });
    document.querySelectorAll(".topnav a[data-view]").forEach(function (a) {
      a.classList.toggle("visited", visitedTabs.has(a.getAttribute("data-view")));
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
    const navEl = document.querySelector(".topnav");
    centerHorizontalItem(navEl, navEl ? navEl.querySelector("a.active") : null);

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
    if (target.id === "sec-1") drawSimChart();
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
      '<a class="btn btn-primary btn-sm js-nav-link" href="#' + next.hash + '" data-view="' + next.id + '">' + (next.id === "home" ? "Finish · Back to Home" : ("Next: " + next.label + " →")) + "</a>";
    sec.appendChild(pager);
  });

  function activateSubTab(subId) {
    if (!subId) return;
    const btn = document.querySelector('.subtab-btn[data-sub="' + subId + '"]');
    if (!btn) return;
    const bar = btn.closest(".subtab-bar");
    if (!bar) return;
    bar.querySelectorAll(".subtab-btn").forEach(function (b) {
      const targetId = b.getAttribute("data-sub");
      const isAct = b === btn;
      b.classList.toggle("active", isAct);
      const pane = $(targetId);
      if (pane) pane.classList.toggle("active", isAct);
    });
    centerHorizontalItem(bar, btn);
  }

  document.addEventListener("click", function (e) {
    const subBtn = e.target && e.target.closest ? e.target.closest(".subtab-btn[data-sub]") : null;
    if (subBtn) {
      activateSubTab(subBtn.getAttribute("data-sub"));
      return;
    }
    const link = e.target && e.target.closest ? e.target.closest(".js-nav-link[data-view]") : null;
    if (!link) return;
    e.preventDefault();
    showView(link.getAttribute("data-view"), true);
    const sub = link.getAttribute("data-sub");
    if (sub) activateSubTab(sub);
  });

  window.addEventListener("hashchange", function () {
    showView(resolveViewId(window.location.hash), false);
  });

  // =========================================================================
  // 1. MODULE 1 — PIPE SIMULATOR + LIVE WAVEFORM CANVAS + LOSS ESTIMATOR
  // =========================================================================
  const slHouse = $("slHouse");
  const slTap = $("slTap");
  const slThresh = $("slThresh");
  const chkBreakerOff = $("chkBreakerOff");
  const chkSlaveCut = $("chkSlaveCut");
  const chkOutage = $("chkOutage");
  const chartCanvas = $("simChart");

  let simSurgeAmps = 0;
  let simConfirmChecks = 0;
  let simLastFault = false;
  const simHistory = [];
  for (let i = 0; i < 30; i++) simHistory.push({ pole: 4.08, house: 4.05, thresh: 0.50 });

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
      outage: outage, breakerOff: breakerOff, slaveCut: slaveCut, slaveOnline: slaveOnline,
      thresh: thresh, tapLoad: tapLoad, actualHouse: actualHouse,
      poleSees: poleSees, houseSees: houseSees, missing: missing, instantFault: instantFault
    };
  }

  function drawSimChart() {
    if (!chartCanvas || !chartCanvas.getContext) return;
    const cssW = chartCanvas.clientWidth;
    const cssH = chartCanvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = cssW > 40 ? cssW : 660;
    const h = cssH > 20 ? cssH : 88;
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (chartCanvas.width !== targetW || chartCanvas.height !== targetH) {
      chartCanvas.width = targetW;
      chartCanvas.height = targetH;
    }
    const ctx = chartCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Subtle horizontal grid lines
    const maxA = 16;
    ctx.strokeStyle = "rgba(148,163,184,0.14)";
    ctx.lineWidth = 1;
    [4, 8, 12].forEach(function (a) {
      const y = h - 14 - ((a / maxA) * (h - 24));
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(w - 8, y);
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.font = "10px monospace";
      ctx.fillText(a + "A", 4, y + 3);
    });

    const n = simHistory.length;
    if (n < 2) return;
    const xStep = (w - 38) / (n - 1);
    const yOf = function (amps) { return h - 14 - (Math.min(maxA, Math.max(0, amps)) / maxA) * (h - 24); };

    // Shaded red theft gap whenever pole - house > threshold
    for (let i = 0; i < n - 1; i++) {
      const a = simHistory[i];
      const b = simHistory[i + 1];
      const gapA = Math.max(0, a.pole - a.house);
      const gapB = Math.max(0, b.pole - b.house);
      if (gapA > a.thresh || gapB > b.thresh) {
        ctx.fillStyle = "rgba(239, 68, 68, 0.28)";
        ctx.beginPath();
        ctx.moveTo(30 + i * xStep, yOf(a.pole));
        ctx.lineTo(30 + (i + 1) * xStep, yOf(b.pole));
        ctx.lineTo(30 + (i + 1) * xStep, yOf(b.house));
        ctx.lineTo(30 + i * xStep, yOf(a.house));
        ctx.closePath();
        ctx.fill();
      }
    }

    // Pole line (cyan-blue)
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    simHistory.forEach(function (pt, i) {
      const x = 30 + i * xStep;
      const y = yOf(pt.pole);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // House line (emerald green)
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    simHistory.forEach(function (pt, i) {
      const x = 30 + i * xStep;
      const y = yOf(pt.house);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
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

    const setFlow = function (id, amps, stroke) {
      const el = $(id);
      if (!el) return;
      el.setAttribute("stroke", stroke);
      if (amps > 0.05) {
        el.setAttribute("class", "flow-line");
        el.style.animationDuration = Math.max(0.26, 1.45 - Math.min(1.15, amps * 0.11)).toFixed(2) + "s";
      } else {
        el.setAttribute("class", "flow-stopped");
      }
    };
    setFlow("svgWirePole", s.poleSees, (s.instantFault === "THEFT" || s.instantFault === "TAMPER") ? "#f87171" : "#38bdf8");
    setFlow("svgWireTap", s.tapLoad, "#ef4444");
    setFlow("svgWireMeter", s.actualHouse, "#38bdf8");
    setFlow("svgWireHouse", s.actualHouse, "#10b981");

    const slaveBox = $("svgSlaveBox");
    slaveBox.setAttribute("fill", s.slaveOnline ? "#064e3b" : "#450a0a");
    slaveBox.setAttribute("stroke", s.slaveOnline ? "#34d399" : "#ef4444");
    $("svgRfArc").setAttribute("stroke", s.slaveOnline ? "#a78bfa" : "#ef4444");
    $("svgRfLabel").textContent = s.slaveOnline ? ("433 MHz Radio Reply: " + s.houseSees.toFixed(2) + " A") : "433 MHz Radio: NO REPLY";
    $("svgRfLabel").setAttribute("fill", s.slaveOnline ? "#c4b5fd" : "#fca5a5");

    $("roPole").textContent = s.poleSees.toFixed(2) + " A";
    $("roHouse").textContent = s.slaveOnline ? (s.houseSees.toFixed(2) + " A") : "0.00 A";
    $("roDiff").textContent = s.missing.toFixed(2) + " A";
    $("roConfirm").textContent = simConfirmChecks + " / 3";

    // Energy & Unbilled Cost Impact (220V, PF~0.95, 8 hrs/day, 30 days, ₱12/kWh)
    const stolenA = s.instantFault === "THEFT" ? s.missing : (s.instantFault === "TAMPER" ? s.poleSees : 0);
    const stolenW = Math.round(stolenA * 220 * 0.95);
    const kwhMonth = (stolenW / 1000) * 8 * 30;
    const pesoMonth = Math.round(kwhMonth * 12);
    $("impWatts").textContent = stolenW.toLocaleString() + " W";
    $("impKwh").textContent = kwhMonth.toFixed(1) + " kWh/mo";
    $("impPeso").textContent = "₱" + pesoMonth.toLocaleString() + " / mo";
    ["impWattsBox", "impKwhBox", "impPesoBox"].forEach(function (id) {
      $(id).classList.toggle("is-loss", stolenW > 0);
    });

    const confirmedAlert = (s.instantFault === "THEFT" || s.instantFault === "TAMPER") && simConfirmChecks >= 3;
    const confirming = (s.instantFault === "THEFT" || s.instantFault === "TAMPER") && simConfirmChecks > 0 && simConfirmChecks < 3;
    if ($("simSmsDot")) $("simSmsDot").classList.toggle("hidden", !confirmedAlert);
    const activePreset = s.outage ? "offline" : (s.slaveCut ? "tamper" : (s.tapLoad > s.thresh ? "theft" : "normal"));
    document.querySelectorAll("[data-preset]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-preset") === activePreset);
    });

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
      buzz.textContent = "Buzzer Quiet";
      buzz.className = "pill pill-muted";
      diffBox.className = "readout-box";
      smsCard.className = "sms-preview";
      smsTitle.textContent = "4G LTE Alert Monitor — Outage Recognized (Zero SMS Spam)";
      smsBody.textContent = "Pole sees 0.00 A and Slave is powered off -> Cleanly marked OFFLINE.";
      explain.innerHTML = "<strong>Real Power Outage / Line Disconnected:</strong> Because Pole current is <strong>0.00 A</strong> while the Slave box has no power, GridGuard recognizes a genuine blackout — <strong>zero false alarm and zero wasted SMS load</strong>.";
    } else if (confirmedAlert && s.instantFault === "THEFT") {
      pill.textContent = "THEFT ALERT";
      pill.className = "pill pill-err";
      buzz.textContent = "BUZZER ALARMING!";
      buzz.className = "pill pill-err pulse-dot";
      diffBox.className = "readout-box is-err";
      smsCard.className = "sms-preview is-alert";
      smsTitle.textContent = "4G LTE SMS SENT → Utility Hotline (+639171234567)";
      smsBody.textContent =
        "GRIDGUARD THEFT ALERT\n" +
        "Pole: POLE-01 | Line: 1\n" +
        "Account #: 1010940101\n" +
        "Meter No.: MTR-0001\n" +
        "Customer: Juan Dela Cruz\n" +
        "Type: Residential\n" +
        "Address: Blk 1, Lot 4, Sunrise Subd., Brgy. Poblacion\n" +
        "Pole: " + s.poleSees.toFixed(2) + " A | House: " + s.houseSees.toFixed(2) + " A | Missing: " + s.missing.toFixed(2) + " A";
      explain.innerHTML = "<strong>Illegal Tap Confirmed (3/3 Checks):</strong> " + s.missing.toFixed(2) + " A (~" + stolenW + " W) bypassed the official kWh meter! Buzzer alarms, DS3231 logs timestamped proof, and 4G LTE texts the utility hotline (5-min cooldown).";
    } else if (confirmedAlert && s.instantFault === "TAMPER") {
      pill.textContent = "TAMPER ALERT";
      pill.className = "pill pill-err";
      buzz.textContent = "BUZZER ALARMING!";
      buzz.className = "pill pill-err pulse-dot";
      diffBox.className = "readout-box is-err";
      smsCard.className = "sms-preview is-alert";
      smsTitle.textContent = "4G LTE SMS SENT → Utility Hotline (+639171234567)";
      smsBody.textContent =
        "GRIDGUARD TAMPER ALERT\n" +
        "Pole: POLE-01 | Line: 1\n" +
        "Account #: 1010940101\n" +
        "Meter No.: MTR-0001\n" +
        "Customer: Juan Dela Cruz\n" +
        "Type: Residential\n" +
        "Address: Blk 1, Lot 4, Sunrise Subd., Brgy. Poblacion\n" +
        "Status: Meter Offline | Pole Load: " + s.poleSees.toFixed(2) + " A";
      explain.innerHTML = "<strong>Tamper Alert Confirmed:</strong> Slave stopped replying while <strong>" + s.poleSees.toFixed(2) + " A</strong> still flows from the pole (&gt; 0.30 A minimum load). Unplugging or jamming the Slave box cannot hide theft!";
    } else if (confirming) {
      pill.textContent = "CONFIRMING (" + simConfirmChecks + "/3)...";
      pill.className = "pill pill-warn";
      buzz.textContent = "Waiting (~10s)";
      buzz.className = "pill pill-warn";
      diffBox.className = "readout-box is-err";
      smsCard.className = "sms-preview";
      smsTitle.textContent = "4G LTE Alert Monitor — Verifying Sustained Anomaly...";
      smsBody.textContent = "Checking consecutive readings (" + simConfirmChecks + "/3) before sounding buzzer or sending SMS so brief spikes never cause false alarms.";
      explain.innerHTML = "<strong>Wait-and-Confirm Timer Active (" + simConfirmChecks + "/3):</strong> GridGuard checks consecutive polling cycles (~10s real world; accelerated here) before raising an alarm.";
    } else {
      pill.textContent = "NORMAL";
      pill.className = "pill pill-ok";
      buzz.textContent = "Buzzer Quiet";
      buzz.className = "pill pill-muted";
      diffBox.className = "readout-box is-ok";
      smsCard.className = "sms-preview";
      smsTitle.textContent = "4G LTE Alert Monitor — Standby (No SMS Sent)";
      smsBody.textContent = "Pole (" + s.poleSees.toFixed(2) + " A) and House (" + s.houseSees.toFixed(2) + " A) match within " + s.thresh.toFixed(2) + " A allowance.";
      if (s.breakerOff) {
        explain.innerHTML = "<strong>House Breaker Turned OFF — Still NORMAL:</strong> Because the sealed Slave box sits <strong>strictly BEFORE</strong> the homeowner's breaker, flipping off the house breaker keeps Slave online reporting <strong>0.00 A (NORMAL)</strong>!";
      } else if (simSurgeAmps > 0) {
        explain.innerHTML = "<strong>Fridge / Motor Startup Surge Ignored Safely!</strong> Watch the chart: BOTH Pole (blue) and House (green) spike +7.0 A together with <strong>zero red stolen gap</strong>!";
      } else {
        explain.innerHTML = "<strong>Why it's NORMAL:</strong> Pole sends " + s.poleSees.toFixed(2) + " A and the house meter receives " + s.houseSees.toFixed(2) + " A. The " + s.missing.toFixed(2) + " A difference stays safely under the " + s.thresh.toFixed(2) + " A limit.";
      }
    }
    drawSimChart();
  }

  function stepSimTicker() {
    const s = computeSimValues();
    const isFault = s.instantFault === "THEFT" || s.instantFault === "TAMPER";
    if (isFault) {
      if (simConfirmChecks < 3) simConfirmChecks += 1;
    } else {
      simConfirmChecks = 0;
    }
    simLastFault = isFault;
    simHistory.push({ pole: s.poleSees, house: s.houseSees, thresh: s.thresh });
    if (simHistory.length > 30) simHistory.shift();
    renderSim();
  }

  function onSimInput() {
    const s = computeSimValues();
    const isFault = s.instantFault === "THEFT" || s.instantFault === "TAMPER";
    if (!isFault) simConfirmChecks = 0;
    else if (!simLastFault) simConfirmChecks = 1;
    simLastFault = isFault;
    simHistory[simHistory.length - 1] = { pole: s.poleSees, house: s.houseSees, thresh: s.thresh };
    renderSim();
  }

  [slHouse, slTap, slThresh].forEach(function (el) { el.addEventListener("input", onSimInput); });
  chkBreakerOff.addEventListener("change", function () { if (chkBreakerOff.checked) chkOutage.checked = false; onSimInput(); });
  chkSlaveCut.addEventListener("change", function () { if (chkSlaveCut.checked) chkOutage.checked = false; onSimInput(); });
  chkOutage.addEventListener("change", function () { if (chkOutage.checked) { chkBreakerOff.checked = false; chkSlaveCut.checked = false; } onSimInput(); });

  document.querySelectorAll("[data-house]").forEach(function (b) {
    b.addEventListener("click", function () { chkOutage.checked = false; chkBreakerOff.checked = false; slHouse.value = b.getAttribute("data-house"); onSimInput(); });
  });
  document.querySelectorAll("[data-tap]").forEach(function (b) {
    b.addEventListener("click", function () { chkOutage.checked = false; slTap.value = b.getAttribute("data-tap"); onSimInput(); });
  });

  // Mobile Stage View Switcher (Circuit | Waveform | SMS) & 1-Tap Scenario Presets
  document.querySelectorAll("#simStageTabs .sim-stab").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const pane = btn.getAttribute("data-spane");
      if ($("simStage")) $("simStage").setAttribute("data-mobile-pane", pane);
      document.querySelectorAll("#simStageTabs .sim-stab").forEach(function (x) {
        x.classList.toggle("active", x === btn);
      });
      if (pane === "chart") requestAnimationFrame(drawSimChart);
    });
  });

  function applySimPreset(m, instantConfirm) {
    chkOutage.checked = false;
    chkBreakerOff.checked = false;
    chkSlaveCut.checked = false;
    if (m === "normal") { slHouse.value = "4.05"; slTap.value = "0"; }
    else if (m === "theft") { slHouse.value = "1.18"; slTap.value = "4.42"; }
    else if (m === "tamper") { slHouse.value = "2.81"; slTap.value = "0"; chkSlaveCut.checked = true; }
    else if (m === "offline") { slHouse.value = "0"; slTap.value = "0"; chkOutage.checked = true; }
    simConfirmChecks = (instantConfirm && (m === "theft" || m === "tamper")) ? 3 : ((m === "theft" || m === "tamper") ? 1 : 0);
    stepSimTicker();
  }

  document.querySelectorAll("[data-preset]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applySimPreset(btn.getAttribute("data-preset"), false);
    });
  });

  $("btnSimSurge").addEventListener("click", function () {
    if (chkOutage.checked || chkBreakerOff.checked) { chkOutage.checked = false; chkBreakerOff.checked = false; }
    simSurgeAmps = 7.0;
    $("simSurgeBadge").classList.remove("hidden");
    stepSimTicker();
    clearTimeout(window._ggSurgeT);
    window._ggSurgeT = setTimeout(function () {
      simSurgeAmps = 0;
      $("simSurgeBadge").classList.add("hidden");
      stepSimTicker();
    }, 2000);
  });

  setInterval(stepSimTicker, 1050);
  renderSim();

  // =========================================================================
  // 2. MODULE 2 — TOPOLOGY, PACKET ANATOMY & 433 MHz SECURITY LAB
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
      ],
      fail: "If a clamp is snapped around BOTH Live and Neutral together, currents cancel out to 0.00 A — always clamp Red Live only!"
    },
    expansion: {
      tag: "Scalable Add-On",
      title: "Optional Expansion Add-Ons (4 → 16 Houses)",
      desc: "Stackable 4-channel sensor boards plug directly on top of Master inside the same weatherproof pole cabinet.",
      bullets: [
        "Each add-on adds 4 extra pole lines (4 -> 8 -> 12 -> 16 houses per pole).",
        "Detected automatically via unique bank address jumpers (0x49, 0x4A, 0x4B) — zero reprogramming.",
        "Shares the same 2-wire I2C bus without adding extra microcontrollers."
      ],
      fail: "If two stacked add-ons share the same bank jumper, duplicate banks will not appear cleanly under Settings -> Check Hardware."
    },
    master: {
      tag: "The Pole Brain",
      title: "Master Box (Pole Concentrator)",
      desc: "Sits locked inside a weatherproof IP65 box on the street pole. Compares every pole line against its matching house Slave continuously.",
      bullets: [
        "Dual-core ESP-32S: theft checks & 433 MHz radio run uninterrupted while Wi-Fi portal & 4G SMS serve requests.",
        "Sounds loud buzzer, logs timestamped proof via CR2032-backed RTC, and texts alerts over 4G LTE.",
        "Hosts the built-in offline website (mngt-gridguard.com) directly for technician phones."
      ],
      fail: "Even during total cellular outages, Master still sounds the buzzer and permanently stores timestamped events in built-in flash memory."
    },
    sms: {
      tag: "Instant Auto-Report",
      title: "4G LTE Cellular SMS Alerts",
      desc: "Uses an ordinary prepaid SIM card inside Master to send automated text alerts to the electric utility hotline whenever theft or tampering is confirmed.",
      bullets: [
        "Modern 4G LTE avoids shut-down 2G/3G networks (unlike older SIM800L modules).",
        "5-minute cooldown per house prevents SMS flooding and saves prepaid load.",
        "Optionally enables authorized remote Wi-Fi On/Off via secret SMS Wake PIN."
      ],
      fail: "If cellular signal drops temporarily, alerts wait safely in Master's Text Queue and deliver automatically when signal returns."
    },
    slave: {
      tag: "The Meter Watchdog",
      title: "Slave Boxes (1 per Customer House)",
      desc: "Sealed weatherproof watchdog installed right at the kWh meter output — strictly BEFORE the customer's main breaker — replying over 433 MHz radio.",
      bullets: [
        "Zero monthly internet or SIM fees per house — talks free over 433 MHz (HC-12 or LoRa SX1278).",
        "Cannot be defeated by turning off home Wi-Fi or flipping the house breaker.",
        "Secured with a shared HMAC secret stamp + one-time check number (anti-replay)."
      ],
      fail: "If someone unplugs, cuts, or blocks the Slave box while power (> 0.30 A) flows at the pole, Master triggers an immediate TAMPER ALERT!"
    },
    phone: {
      tag: "100% Offline UI",
      title: "Technician Phone / Student Laptop Portal",
      desc: "Connect to GridGuard-Pole01 Wi-Fi right from the street and visit http://mngt-gridguard.com to monitor live Amps, calibrate clamps, and export Excel proof.",
      bullets: [
        "100% offline — requires zero mobile data or internet access.",
        "Protected by login password, 5-attempt lockout, single active session, and auto-off Wi-Fi sleep.",
        "Try the REAL interactive portal right now in Module 6!"
      ],
      fail: "If field Wi-Fi is asleep, press the cabinet wake button or text AP ON <PIN> from the authorized alert number."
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
      '<p style="margin:6px 0 0;font-size:.87rem;color:var(--text-muted);">' + d.desc + "</p>" +
      "<ul>" + d.bullets.map(function (b) { return "<li>" + b + "</li>"; }).join("") + "</ul>" +
      "</div>" +
      '<div class="inspector-fail"><strong>Fail-Safe Behavior:</strong> ' + d.fail + "</div>";
  }
  document.querySelectorAll(".topo-node").forEach(function (g) {
    g.addEventListener("click", function () { renderTopoInspector(g.getAttribute("data-node")); });
  });
  renderTopoInspector("master");

  // Packet Anatomy Inspector
  const PKT_INFO = {
    type: "<strong>Packet Type (RSP):</strong> Identifies this frame as a Slave Response to Master's Request (REQ). Other frame types include CAL / CAK for remote over-the-air sensor calibration.",
    meter: "<strong>Meter ID (MTR-0001):</strong> Unique identifier assigned to each house's Slave box so Master matches the reply strictly to the right street-pole line.",
    nonce: "<strong>One-Time Check Number (Nonce #4813):</strong> Fresh incrementing counter generated by Master on every poll (starting from a random seed each boot). Replaying yesterday's recorded 'Normal' packet fails immediately!",
    amps: "<strong>Measured House Current (2.38 A):</strong> RMS Amps averaged cleanly over AC cycles by the Slave's 16-bit ADS1115 + SCT-013 sensor.",
    hmac: "<strong>Secret Password Stamp (HMAC-SHA256):</strong> Cryptographic tag computed using a shared secret key stored on Master and Slaves. Any spoofed packet without the exact key is dropped immediately.",
    crc: "<strong>CRC-8 Integrity Check (7B):</strong> Catches random wireless static or corrupted bytes before Master accepts the reading."
  };
  function showPacketField(key) {
    document.querySelectorAll(".pkt-seg").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-pkt") === key);
    });
    $("pktExplain").innerHTML = PKT_INFO[key] || PKT_INFO.type;
  }
  document.querySelectorAll(".pkt-seg").forEach(function (b) {
    b.addEventListener("click", function () { showPacketField(b.getAttribute("data-pkt")); });
  });
  showPacketField("type");

  // 433 MHz Roll-Call, Replay & Jammer Simulator
  let rfNonce = 4812;
  let rfBusy = false;
  function clearRfClasses() {
    ["rfMaster", "rfS1", "rfS2", "rfS3", "rfS4"].forEach(function (id) { $(id).className = "rf-node-box"; });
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
        setTimeout(nextPoll, 440);
      }, 390);
    }
    nextPoll();
  });

  $("btnRfReplay").addEventListener("click", function () {
    if (rfBusy) return;
    clearRfClasses();
    $("rfLog").innerHTML = "";
    $("rfMaster").classList.add("blocked");
    $("rfS2").classList.add("blocked");
    appendRfLine("err", "ATTACK> Spoofed/Recorded packet injected: [RSP MTR-0002 4.05A | Old Nonce #4801]");
    appendRfLine("err", "REJECTED #1 (One-Time Check Number): Expected Nonce #" + (rfNonce + 1) + ", got stale #4801 -> DROPPED!");
    appendRfLine("err", "REJECTED #2 (Secret Password Stamp): Packet lacks valid shared HMAC-SHA256 key -> IGNORED!");
    appendRfLine("info", "Result: Attacker cannot trick Master into thinking a tapped house is NORMAL.");
  });

  $("btnRfJammer").addEventListener("click", function () {
    if (rfBusy) return;
    clearRfClasses();
    $("rfLog").innerHTML = "";
    ["rfMaster", "rfS1", "rfS2", "rfS3", "rfS4"].forEach(function (id) { $(id).classList.add("blocked"); });
    appendRfLine("warn", "JAMMER ACTIVE> Continuous 433 MHz interference flooding channel...");
    appendRfLine("err", "TIMEOUT> MTR-0001..0004 failed to reply after retries.");
    appendRfLine("info", "MASTER CHECK> Pole sensors still measure > 0.30 A flowing to houses!");
    appendRfLine("err", "TRIGGERED> TAMPER ALERT (OFFLINE_TAMPER) logged + Buzzer ON + 4G LTE SMS sent!");
  });

  // =========================================================================
  // 3. MODULE 3 — DECISION TREE HIGHLIGHT + SCENARIO JUMPS
  // =========================================================================
  function highlightDecision(key) {
    document.querySelectorAll(".dt-node[data-dt], .dt-node[data-dt-branch]").forEach(function (g) {
      const dt = g.getAttribute("data-dt") || "";
      const br = (g.getAttribute("data-dt-branch") || "").split(" ");
      g.classList.toggle("lit", Boolean(key && (dt === key || br.indexOf(key) >= 0)));
    });
  }
  document.querySelectorAll("[data-hover-dt]").forEach(function (card) {
    const key = card.getAttribute("data-hover-dt");
    card.addEventListener("mouseenter", function () { highlightDecision(key); });
    card.addEventListener("mouseleave", function () { highlightDecision(""); });
    card.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("button, a")) return;
      highlightDecision(key);
    });
  });

  document.querySelectorAll(".js-load-sim").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applySimPreset(btn.getAttribute("data-sim"), true);
      showView("sec-1", true);
    });
  });

  // =========================================================================
  // 4. MODULE 4 — 3 SYSTEM UNITS (WITH BLUEPRINTS), STACKER, MODULES, CT LAB
  // =========================================================================
  const UNITS = {
    master: {
      badge: "1 per street pole · IP65 Weatherproof",
      title: 'Master Unit — "The Pole Brain"',
      desc: "Sits locked at the street pole. Reads the first 4 houses natively, polls Slaves over 433 MHz, hosts the offline Wi-Fi portal, sounds the buzzer, keeps exact time via coin-battery RTC, and sends 4G LTE SMS alerts.",
      points: [
        "Reads 4 customer pole lines built-in (expandable to 16 with stacked add-ons).",
        "Sturdy 5V 4A power supply handles 2A 4G LTE SMS bursts cleanly without rebooting.",
        "Non-volatile flash memory keeps customers, passwords & event logs safe through blackouts."
      ],
      svg: '<svg viewBox="0 0 420 116" role="img" aria-label="Master Box internal block layout"><rect x="4" y="6" width="412" height="104" rx="10" fill="#132038" stroke="#38bdf8" stroke-width="1.6"/><rect x="14" y="16" width="84" height="42" rx="6" fill="#1e3a8a" stroke="#60a5fa"/><text x="56" y="40" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="700">ESP-32S MCU</text><rect x="108" y="16" width="88" height="42" rx="6" fill="#312e81" stroke="#a78bfa"/><text x="152" y="35" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">433 MHz Radio</text><text x="152" y="49" text-anchor="middle" fill="#ddd6fe" font-size="8">HC-12 / LoRa</text><rect x="206" y="16" width="92" height="42" rx="6" fill="#7c2d12" stroke="#fbbf24"/><text x="252" y="35" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">4G LTE Modem</text><text x="252" y="49" text-anchor="middle" fill="#fde68a" font-size="8">Prepaid SIM SMS</text><rect x="308" y="16" width="98" height="42" rx="6" fill="#1e293b" stroke="#94a3b8"/><text x="357" y="35" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">RTC + Buzzer</text><text x="357" y="49" text-anchor="middle" fill="#cbd5e1" font-size="8">CR2032 · Alarm</text><rect x="14" y="66" width="136" height="34" rx="6" fill="#7f1d1d" stroke="#f87171"/><text x="82" y="87" text-anchor="middle" fill="#fee2e2" font-size="9" font-weight="700">Isolated 5V 4A + 2A Fuse</text><rect x="160" y="66" width="246" height="34" rx="6" fill="#064e3b" stroke="#34d399"/><text x="283" y="87" text-anchor="middle" fill="#d1fae5" font-size="9" font-weight="700">ADS1115 (CH1-4) + Stack Dock (CH5-16)</text></svg>'
    },
    slave: {
      badge: "1 per customer house · Sealed Before Breaker",
      title: 'Slave Unit — "The Meter Watchdog"',
      desc: "Locked inside a weatherproof box right at the outgoing wire of the customer's kWh meter — strictly BEFORE the house main breaker. Measures billed house Amps and answers Master over 433 MHz.",
      points: [
        "Zero SIM card or home Wi-Fi needed — free 433 MHz radio (HC-12 or LoRa SX1278).",
        "Compact isolated 5V power module + 1A inline fuse keeps mains safely separated.",
        "Wi-Fi/BLE stay completely OFF for ultra-low power and rock-solid uptime."
      ],
      svg: '<svg viewBox="0 0 420 116" role="img" aria-label="Slave Box internal block layout"><rect x="4" y="6" width="412" height="104" rx="10" fill="#132038" stroke="#a78bfa" stroke-width="1.6"/><rect x="16" y="18" width="118" height="80" rx="7" fill="#1e3a8a" stroke="#60a5fa"/><text x="75" y="54" text-anchor="middle" fill="#fff" font-size="10" font-weight="700">ESP-32S MCU</text><text x="75" y="70" text-anchor="middle" fill="#bfdbfe" font-size="8.5">Meter ID + Nonce</text><rect x="146" y="18" width="124" height="38" rx="6" fill="#312e81" stroke="#a78bfa"/><text x="208" y="41" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="700">433 MHz Radio</text><rect x="146" y="62" width="124" height="36" rx="6" fill="#064e3b" stroke="#34d399"/><text x="208" y="84" text-anchor="middle" fill="#d1fae5" font-size="9.5" font-weight="700">ADS1115 + House CT</text><rect x="282" y="18" width="122" height="80" rx="7" fill="#7f1d1d" stroke="#f87171"/><text x="343" y="54" text-anchor="middle" fill="#fee2e2" font-size="9.5" font-weight="700">Isolated 5V Module</text><text x="343" y="70" text-anchor="middle" fill="#fecaca" font-size="8.5">1A Fuse + Air Slot</text></svg>'
    },
    expansion: {
      badge: "0 to 3 optional add-ons · Plug & Play",
      title: 'Expansion Add-On — "4-House Stack"',
      desc: "Plugs straight on top of Master inside the same pole enclosure like building blocks. Each add-on adds 4 more pole CT inputs, scaling Master smoothly from 4 → 8 → 12 → 16 houses with zero code edits.",
      points: [
        "Set one unique bank jumper per layer: Lines 5–8 (0x49), 9–12 (0x4A), or 13–16 (0x4B).",
        "Auto-detected at boot or anytime you click Check Hardware in Settings.",
        "Keyed headers prevent backwards insertion and keep all 16 sensor wires neat."
      ],
      svg: '<svg viewBox="0 0 420 116" role="img" aria-label="Expansion Add-On block layout"><rect x="4" y="6" width="412" height="104" rx="10" fill="#132038" stroke="#34d399" stroke-width="1.6"/><rect x="16" y="18" width="106" height="80" rx="7" fill="#1e293b" stroke="#38bdf8"/><text x="69" y="52" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="700">Stack Headers</text><text x="69" y="68" text-anchor="middle" fill="#93c5fd" font-size="8.5">3.3V · SDA · SCL</text><rect x="134" y="18" width="132" height="80" rx="7" fill="#064e3b" stroke="#34d399"/><text x="200" y="52" text-anchor="middle" fill="#fff" font-size="10" font-weight="700">ADS1115 16-Bit</text><text x="200" y="68" text-anchor="middle" fill="#a7f3d0" font-size="8.5">Bank: 0x49/4A/4B</text><rect x="278" y="18" width="126" height="80" rx="7" fill="#1e3a8a" stroke="#60a5fa"/><text x="341" y="52" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="700">4x CT Inputs</text><text x="341" y="68" text-anchor="middle" fill="#bfdbfe" font-size="8.5">30A / 50A / 100A</text></svg>'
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
      '<p style="margin:0 0 10px;font-size:.88rem;color:var(--text-muted);">' + u.desc + "</p>" +
      '<ul style="margin:0;padding-left:18px;font-size:.85rem;color:var(--text);">' +
      u.points.map(function (p) { return '<li style="margin-bottom:5px;">' + p + "</li>"; }).join("") +
      "</ul>" +
      '<div class="unit-blueprint">' + u.svg + "</div>";
  }
  document.querySelectorAll(".unit-tab").forEach(function (b) {
    b.addEventListener("click", function () { renderUnit(b.getAttribute("data-unit")); });
  });
  renderUnit("master");

  // Interactive Pole Capacity Stacker
  const EXP_ADDRS = ["0x48", "0x49", "0x4A", "0x4B"];
  function renderStack(expCount) {
    const total = 4 + expCount * 4;
    $("stackCapBadge").textContent = total + " Houses";
    document.querySelectorAll(".js-stack").forEach(function (b) {
      b.classList.toggle("active", Number(b.getAttribute("data-exp")) === expCount);
    });
    let html = '<div class="stack-tier tier-master"><span>Master Base Unit (0x48)</span><span class="mono">Lines 1–4</span></div>';
    for (let i = 1; i <= expCount; i++) {
      const s = i * 4 + 1;
      const e = (i + 1) * 4;
      html += '<div class="stack-tier tier-exp"><span>Expansion Add-On #' + i + " (" + EXP_ADDRS[i] + ')</span><span class="mono">Lines ' + s + "–" + e + "</span></div>";
    }
    $("stackLayers").innerHTML = html;
    $("stackSummary").innerHTML =
      "<div><strong>" + (expCount + 1) + " / 4</strong>ADC Banks</div>" +
      "<div><strong>" + total + "</strong>Pole Inputs</div>" +
      "<div><strong>1 + " + total + "</strong>Master + Slaves</div>";
  }
  document.querySelectorAll(".js-stack").forEach(function (b) {
    b.addEventListener("click", function () { renderStack(Number(b.getAttribute("data-exp"))); });
  });
  renderStack(0);

  // 7 Main Modules
  const MODULES = [
    { name: "ESP-32S Controller", short: "Smart dual-core brain inside every Master and Slave box that watches Amps, hosts the offline website, and talks over radio.", why: "Why chosen over Arduino Uno: Two cores work side-by-side (live detection never pauses when opening the website), built-in Wi-Fi + flash storage, and 3 hardware serial ports." },
    { name: "SCT-013 Clip-On Current Clamp", short: "Snaps around the outside of one insulated power wire (like a clothespin) to read 30A, 50A, or 100A safely without cutting 220V wires.", why: "Why chosen over ACS712: Keeps dangerous 220V mains completely isolated from the circuit board and safely handles heavy household loads." },
    { name: "ADS1115 16-Bit Measurement Chip", short: "Reads tiny analog signals from up to 4 clip-on clamps with sharp, steady precision.", why: "Why chosen over ESP32's built-in ADC: Much cleaner, low-noise readings for catching small 0.50 A theft gaps, and up to 4 chips share two I2C wires for 16 houses." },
    { name: "433 MHz Radio (HC-12 / LoRa SX1278)", short: "Long-range wireless walkie-talkie linking Master and Slaves up to ~500 m+ outdoors with zero internet needed (auto-detected at boot).", why: "Why chosen over Wi-Fi or per-house SIMs: Homeowners cannot shut it off by unplugging their router, zero monthly per-house SIM fee, and strong wall penetration." },
    { name: "4G LTE Cellular Modem", short: "Uses an ordinary prepaid SIM card inside Master to automatically text the electric company during theft or tamper alerts.", why: "Why chosen over 2G SIM800L: Older 2G/3G networks are being shut down nationwide; 4G LTE guarantees modern, reliable SMS delivery." },
    { name: "Battery-Backed Real-Time Clock", short: "Uses a CR2032 coin battery so every saved theft log keeps the exact date and time even after long blackouts.", why: "Why needed offline: Outdoor street poles have no internet NTP clock — accurate timestamps make exported Excel logs solid legal/audit proof." },
    { name: "Isolated 5V Power Supply + Fuses", short: "Safely converts 220V AC to steady 5V DC (5V 4A on Master, compact 5V on Slave) with inline fuse protection.", why: "Why heavy-duty 4A on Master: Absorbs brief 2A 4G LTE SMS transmission bursts cleanly without ever restarting the ESP-32S." }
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

  // CT Clamp Single vs Both Wires Lab (with magnetic field rings)
  function setCtLab(both) {
    const nw = $("ctNeutralWire");
    const nt = $("ctNeutralTxt");
    const nf = $("ctFieldNeut");
    const rd = $("ctReadoutTxt");
    const ex = $("ctLabExplain");
    if (both) {
      nw.setAttribute("y1", "98");
      nw.setAttribute("y2", "98");
      nf.setAttribute("cy", "98");
      nf.setAttribute("opacity", "1");
      nf.setAttribute("class", "flow-line");
      nt.setAttribute("y", "117");
      nt.textContent = "NEUTRAL (← -4.00 A · INSIDE!)";
      rd.textContent = "Reads: 0.00 A";
      rd.setAttribute("fill", "#f87171");
      ex.innerHTML = "<strong>MAGNETIC FIELDS CANCEL TO 0.00 A!</strong> Live carries <code>+4.00 A</code> into the house and Neutral returns <code>-4.00 A</code> — their equal and opposite magnetic fields cancel out inside the iron core!";
    } else {
      nw.setAttribute("y1", "142");
      nw.setAttribute("y2", "142");
      nf.setAttribute("cy", "142");
      nf.setAttribute("opacity", "0.35");
      nf.removeAttribute("class");
      nt.setAttribute("y", "158");
      nt.textContent = "NEUTRAL (← -4.00 A · OUTSIDE)";
      rd.textContent = "Reads: 4.00 A";
      rd.setAttribute("fill", "#34d399");
      ex.innerHTML = "<strong>CORRECT — Reads 4.00 A!</strong> Clamping ONLY the Red Live wire with the <code>K → L</code> arrow facing the house captures the full magnetic flux cleanly without cutting 220V insulation.";
    }
  }
  $("btnCtSingle").addEventListener("click", function () { setCtLab(false); });
  $("btnCtBoth").addEventListener("click", function () { setCtLab(true); });

  // =========================================================================
  // 5. MODULE 5 — PLACEMENT QUIZ, SAFETY CHECKLIST & DEMO CUE CARDS
  // =========================================================================
  const PLACE_INFO = {
    "before-meter": { ok: false, txt: "<strong>Incorrect (Before kWh Meter):</strong> If Slave sits before the billing meter, an illegal jumper tapped right before the meter would ALSO pass through Slave — defeating theft detection!" },
    "after-meter": { ok: true, txt: "<strong>Correct! Meter Output — Strictly BEFORE House Breaker:</strong> Measures only billed electricity leaving the kWh meter while staying locked away from the homeowner — flipping off the house breaker still keeps Slave powered on reading 0.00 A (NORMAL)!" },
    "after-breaker": { ok: false, txt: "<strong>Incorrect (After Main Breaker):</strong> If Slave sits after the customer's main breaker, simply flipping their house breaker off would cut power to Slave and look like an outage or tamper!" },
    "wall-outlet": { ok: false, txt: "<strong>Incorrect (Wall Outlet):</strong> A single room outlet only sees one branch circuit instead of the entire house load, and anyone could unplug it easily." }
  };
  document.querySelectorAll(".place-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const z = btn.getAttribute("data-zone");
      const info = PLACE_INFO[z];
      document.querySelectorAll(".place-btn").forEach(function (x) { x.classList.remove("ok", "bad"); });
      btn.classList.add(info.ok ? "ok" : "bad");
      const fb = $("placeFeedback");
      fb.innerHTML = info.txt;
      fb.style.borderColor = info.ok ? "#10b981" : "#ef4444";
    });
  });

  const safetyInputs = Array.from(document.querySelectorAll("#safetyChecklist input[type='checkbox']"));
  function updateSafety() {
    let n = 0;
    safetyInputs.forEach(function (cb) {
      cb.closest(".check-item").classList.toggle("checked", cb.checked);
      if (cb.checked) n += 1;
    });
    const b = $("safetyBadge");
    b.textContent = n === safetyInputs.length ? "✓ 5 / 5 Ready" : (n + " / 5 Safe");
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
      ],
      cue: '"As you can see on the dashboard, electricity leaving the pole matches electricity entering the house meter within our 0.50 A tolerance, so GridGuard stays safely Normal."'
    },
    theft: {
      pill: '<span class="pill pill-err">Expected: THEFT ALERT (Red + Buzzer + SMS)</span>',
      steps: [
        "Keep the normal House Load running after the kWh meter.",
        "Plug a second appliance (fan or bulb &gt; 0.50 A) into the <strong>Illegal Tap Test Point</strong> wired <em>before</em> the kWh meter.",
        "Watch <strong>Pole (A)</strong> jump while <strong>House (A)</strong> stays low — after ~10 seconds confirmation, status flips red <strong>THEFT ALERT</strong>, buzzer alarms, Event Log saves proof, and 4G SMS sends."
      ],
      cue: '"Now we simulate an illegal jumper before the meter. Notice Pole jumps while House stays low — GridGuard waits ~10 seconds to ignore brief startups, then alarms, logs proof, and sends a 4G SMS."'
    },
    tamper: {
      pill: '<span class="pill pill-err">Expected: TAMPER ALERT (Red + Buzzer + SMS)</span>',
      steps: [
        "Turn on a House Load (&gt; 0.30 A) so current is visibly flowing from the street pole.",
        "Switch OFF or unplug the <strong>Slave Box</strong> (<code>MTR-0001</code>) to simulate customer tampering.",
        "Master sees electricity still flowing on the pole wire with no wireless reply and raises an immediate red <strong>TAMPER ALERT</strong> + SMS!"
      ],
      cue: '"What if a homeowner tries to defeat the system by unplugging or blocking the Slave box? Because the pole still sees load flowing with no reply, Master catches it immediately as a Tamper Alert."'
    },
    offline: {
      pill: '<span class="pill pill-muted">Expected: OFFLINE (Gray, Zero False Alarm)</span>',
      steps: [
        "Cut the <strong>incoming service supply</strong> feeding that house line so power genuinely drops to 0.00 A.",
        "Both the house load and Slave box lose power completely.",
        "Watch Master mark the house cleanly gray <strong>OFFLINE</strong> with quiet buzzer and zero SMS spam."
      ],
      cue: '"During a real brownout or utility disconnection, Pole current drops to 0.00 A too. GridGuard checks both sides together and cleanly marks it Offline with zero false alarms or wasted SMS load."'
    }
  };
  function renderDemoScript(key) {
    const d = DEMO_SCRIPTS[key] || DEMO_SCRIPTS.normal;
    document.querySelectorAll(".demo-tab").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-demo") === key); });
    $("demoScriptBody").innerHTML =
      d.pill +
      '<ol class="demo-steps">' + d.steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ol>" +
      '<div class="presenter-cue"><strong>What to Say to Panelists:</strong> ' + d.cue + "</div>";
  }
  document.querySelectorAll(".demo-tab").forEach(function (b) {
    b.addEventListener("click", function () { renderDemoScript(b.getAttribute("data-demo")); });
  });
  renderDemoScript("normal");

  // =========================================================================
  // 6. MODULE 6 — CLEAN LIVE EMBEDDED WEB PORTAL CONTROLLER
  // =========================================================================
  const portalFrame = $("portalFrame");
  const portalShell = $("portalShell");
  const btnPortalExp = $("btnPortalExp");
  const btnPortalRf = $("btnPortalRf");
  const btnPortalAuth = $("btnPortalAuth");
  const btnPortalPhone = $("btnPortalPhone");

  function setPortalAuthState(isLogin) {
    if (!btnPortalAuth) return;
    btnPortalAuth.classList.toggle("active", Boolean(isLogin));
    btnPortalAuth.textContent = isLogin ? "Back to Portal" : "Login Screen";
  }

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
      setPortalAuthState(false);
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

  btnPortalExp.addEventListener("click", function () { ensurePortalDashboard(function () { sendPortalCmd({ action: "cycleExpansion" }); }); });
  btnPortalRf.addEventListener("click", function () { ensurePortalDashboard(function () { sendPortalCmd({ action: "toggleRadio" }); }); });
  btnPortalAuth.addEventListener("click", function () {
    const isLogin = portalFrame.getAttribute("src").indexOf("login.html") >= 0;
    portalFrame.setAttribute("src", isLogin ? "portal/index.html" : "portal/login.html");
    setPortalAuthState(!isLogin);
  });
  btnPortalPhone.addEventListener("click", function () {
    if (window.innerWidth <= 768) return;
    const on = portalShell.classList.toggle("phone-mode");
    btnPortalPhone.classList.toggle("active", on);
    btnPortalPhone.textContent = on ? "Desktop View" : "Phone View";
  });
  window.addEventListener("resize", function () {
    drawSimChart();
    if (window.innerWidth <= 768 && portalShell && portalShell.classList.contains("phone-mode")) {
      portalShell.classList.remove("phone-mode");
      btnPortalPhone.classList.remove("active");
      btnPortalPhone.textContent = "Phone View";
    }
  });
  $("btnPortalReset").addEventListener("click", function () {
    ensurePortalDashboard(function () {
      sendPortalCmd({ action: "reset" });
      sendPortalCmd({ action: "switchTab", tab: "dashboard" });
    });
  });

  window.addEventListener("message", function (ev) {
    const d = ev && ev.data;
    if (!d || d.type !== "GG_DEMO_STATE") return;
    document.querySelectorAll(".js-portal-sc").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-sc") === d.scenario);
    });
    btnPortalExp.textContent = "Boards: " + d.adsChips + "/4";
    btnPortalRf.textContent = "RF: " + d.rfType;
    setPortalAuthState(d.page === "login");
  });

  // =========================================================================
  // 7. MODULE 7 — SEARCHABLE TROUBLESHOOTING HELPER WITH LAB LINKS
  // =========================================================================
  const TROUBLESHOOT = [
    { tag: "Sensor", symptom: "Sensor reads 0.00 A even when appliances are ON", cause: "Both the Red Live wire AND Blue Neutral wire are inside the same CT clamp, so their equal and opposite magnetic fields cancel out to 0.00 A.", fix: "Switch OFF 220V AC, open the CT clamp, and re-clamp around ONLY the Red Live wire with the K -> L arrow pointing toward the house.", labView: "sec-4", labSub: "m4-ct", labLabel: "Open CT Physics Lab →" },
    { tag: "Wi-Fi", symptom: "GridGuard-Pole01 Wi-Fi network is missing", cause: "Field power-saving Wi-Fi Auto-Off Timer put the local Wi-Fi AP to sleep to save power and block unauthorized passersby.", fix: "Press the Master wake button briefly inside the pole enclosure (or text AP ON <PIN> from the registered alert mobile number if remote SMS wake is enabled).", labView: "sec-6", labSub: "", labLabel: "Open Live Portal →" },
    { tag: "433 MHz", symptom: "House shows TAMPER ALERT immediately", cause: "Wrong Meter ID (e.g. MTR-0001), mismatched 433 MHz radio channel, Slave box turned off, or missing 433 MHz antenna.", fix: "Verify the Slave Meter ID and RF Channel (Channel 1 default) match Customer Meters and Settings in Master, and confirm Slave power & antenna connections.", labView: "sec-2", labSub: "m2-rf", labLabel: "Open 433 MHz Security →" },
    { tag: "4G SMS", symptom: "4G SMS alert fails to send", cause: "SIM card still has a PIN lock, zero prepaid SMS load, weak cellular signal, or Master is powered only from weak USB.", fix: "Remove SIM PIN lock on a phone first, confirm SMS load, power Master from its 5V 4A supply, and tap Send Test Text under Settings.", labView: "sec-6", labSub: "", labLabel: "Open Live Portal →" },
    { tag: "Expansion", symptom: "Expansion add-on lines show disabled / not installed", cause: "Two stacked Expansion add-ons share the same bank address jumper, or no bank jumper is installed.", fix: "Verify each stacked add-on uses one unique bank setting (Lines 5–8, 9–12, or 13–16), then tap Check Hardware in Settings.", labView: "sec-4", labSub: "m4-units", labLabel: "Open Expansion Stacker →" },
    { tag: "Security", symptom: "Master cover-open buzzer rings during routine service maintenance", cause: "The optional fail-safe NC lid switch (J_TMP) is armed, so opening the enclosure cover triggers BOX_TAMPER and 4G security SMS.", fix: "Before opening the cover (or right after), start Timed Service Mode (30 min default) in Access Security or text SERVICE ON <PIN> from the registered alert number. Cover-open buzzer & SMS pause while theft monitoring keeps running, and tamper protection auto-rearms 10 seconds after the cover closes or when the timer ends.", labView: "sec-6", labSub: "", labLabel: "Try Service Mode →" },
    { tag: "Password", symptom: "Forgot admin login password", cause: "Custom admin password was changed and forgotten.", fix: "Hold the Master service/reset button down for 5+ seconds to restore default credentials (admin / admin1234), unless physical reset lock was enabled under Access Security.", labView: "sec-6", labSub: "", labLabel: "Open Live Portal →" }
  ];

  let activeTsIdx = 0;
  let openTsIds = new Set([0]);
  function buildTsDetailHtml(item) {
    const hash = VIEWS.find(function (v) { return v.id === item.labView; }).hash;
    return (
      '<div class="ts-block"><strong>Likely Cause</strong>' + item.cause + "</div>" +
      '<div class="ts-block" style="border-color:#a7f3d0;background:var(--green-soft);"><strong>Step-by-Step Fix</strong>' + item.fix + "</div>" +
      '<a class="btn btn-primary btn-sm js-nav-link" href="#' + hash + '" data-view="' + item.labView + '" data-sub="' + (item.labSub || "") + '">' + item.labLabel + "</a>"
    );
  }

  function renderTsDetail(idx) {
    activeTsIdx = idx;
    const item = TROUBLESHOOT[idx] || TROUBLESHOOT[0];
    document.querySelectorAll(".ts-btn").forEach(function (b) {
      b.classList.toggle("active", Number(b.getAttribute("data-ts-idx")) === idx);
    });
    $("tsResult").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><span class="pill pill-warn">' + item.tag + ' Issue</span><span class="mono" style="font-size:.78rem;color:var(--text-soft);">Diagnostic #' + (idx + 1) + "</span></div>" +
      "<h3>" + item.symptom + "</h3>" +
      buildTsDetailHtml(item);
  }

  function renderTsList(query) {
    const q = String(query || "").trim().toLowerCase();
    const wrap = $("tsList");
    wrap.innerHTML = "";
    let firstMatch = -1;
    const matches = [];
    TROUBLESHOOT.forEach(function (item, idx) {
      if (q && (item.symptom + " " + item.cause + " " + item.fix + " " + item.tag).toLowerCase().indexOf(q) < 0) return;
      if (firstMatch < 0) firstMatch = idx;
      matches.push({ item: item, idx: idx });
    });
    if (firstMatch >= 0 && !matches.some(function (m) { return openTsIds.has(m.idx); })) {
      openTsIds = new Set([firstMatch]);
    }
    matches.forEach(function (m) {
      const item = m.item;
      const idx = m.idx;
      const isOpen = openTsIds.has(idx);
      const card = document.createElement("div");
      card.className = "ts-item" + (isOpen ? " open" : "");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ts-btn" + (idx === activeTsIdx ? " active" : "");
      b.setAttribute("data-ts-idx", String(idx));
      b.setAttribute("aria-expanded", String(isOpen));
      b.innerHTML =
        "<span>" + (idx + 1) + ". " + item.symptom + "</span>" +
        '<span class="ts-btn-meta"><span class="pill pill-muted" style="font-size:.66rem;padding:2px 7px;">' + item.tag + '</span><span class="ts-chev" aria-hidden="true">▾</span></span>';
      const detail = document.createElement("div");
      detail.className = "ts-inline-detail";
      detail.innerHTML = buildTsDetailHtml(item);
      b.addEventListener("click", function () {
        if (window.innerWidth <= 980) {
          const nowOpen = !openTsIds.has(idx);
          if (nowOpen) openTsIds.add(idx); else openTsIds.delete(idx);
          card.classList.toggle("open", nowOpen);
          b.setAttribute("aria-expanded", String(nowOpen));
          activeTsIdx = idx;
        } else {
          renderTsDetail(idx);
        }
      });
      card.appendChild(b);
      card.appendChild(detail);
      wrap.appendChild(card);
    });
    if (firstMatch < 0) {
      wrap.innerHTML = '<div style="padding:14px;color:var(--text-soft);font-size:.86rem;">No troubleshooting items match that filter.</div>';
    } else if (!wrap.querySelector(".ts-btn.active")) {
      renderTsDetail(firstMatch);
    }
  }
  $("tsSearch").addEventListener("input", function (e) { renderTsList(e.target.value); });
  renderTsList("");
  renderTsDetail(0);

  // =========================================================================
  // 8. MODULE 8 — STUDY DEFENSE Q&A + FLASHCARDS + MOCK PANELIST QUIZ + PRINT
  // =========================================================================
  const QA_DATA = [
    // A. Purpose, Origin & Real-World Impact (Q1–Q5)
    { id: 1, cat: "A", catName: "A. Purpose, Origin & Consumer Impact", q: "Q1. How did the idea for 'Watt a Theft!' (GridGuard) come about, and what real-world problem sparked it?", a: "<p><strong>It came directly from a widespread, hard-to-catch neighborhood reality:</strong></p><ul><li><strong>Hidden jumpers go unnoticed for months:</strong> Illegal taps are often tucked inside ceilings, behind walls, or only plugged in late at night — making manual pole-to-pole visual inspection slow, risky, and reactive.</li><li><strong>Delayed discovery without hard proof:</strong> Electric utilities and cooperatives typically discover non-technical losses only months later on monthly feeder audits, with no timestamped proof of which line was tapped or when.</li><li><strong>Automated pole-level watchdog:</strong> Instead of waiting for complaints or blind house checks, GridGuard continuously compares pole output vs. meter input 24/7 and automatically alerts linemen with exact time, pole number, and missing Amps.</li></ul>" },
    { id: 2, cat: "A", catName: "A. Purpose, Origin & Consumer Impact", q: "Q2. Doesn't an anti-theft system only help the electric company? How does it actually benefit ordinary, honest consumers too?", a: "<p><strong>Stopping electricity theft directly protects honest paying families in four major ways:</strong></p><ol><li><strong>Helps lower shared Systems Loss on monthly bills:</strong> Under utility billing rules (such as the <em>Systems Loss Charge</em> in the Philippines under RA 7832 / EPIRA), part of unbilled stolen electricity is legally recovered across all paying customers. Catching jumpers directly reduces unfair pass-on losses for honest households.</li><li><strong>Prevents residential electrical fires &amp; electrocution:</strong> Illegal jumpers are usually undersized, un-fused, and poorly taped — overheating wires and causing deadly fires that threaten innocent neighboring homes.</li><li><strong>Prevents neighborhood brownouts &amp; burnt appliances:</strong> Hidden heavy illegal loads (like air conditioners or welding shops) overload street transformers, causing low-voltage brownouts, flickering lights, and damaged refrigerators for everyone on the block.</li><li><strong>Protects honest homeowners from secret neighbor taps:</strong> Continuous pole-vs-meter logs quickly reveal if someone secretly spliced onto an honest customer's drop wire and prove the homeowner's own usage is legitimate.</li></ol>" },
    { id: 3, cat: "A", catName: "A. Purpose, Origin & Consumer Impact", q: "Q3. How does this system help electric cooperatives, utility linemen, and local communities in daily operations?", a: "<ul><li><strong>Targeted, safer field dispatch:</strong> Instead of climbing poles and checking 50 houses blindly, linemen receive a 4G SMS pinpointing the exact Pole No., Customer/Line, time, and missing Amps.</li><li><strong>Fair, objective evidence:</strong> Timestamped Excel/CSV event logs replace guesswork and 'he-said / she-said' arguments during utility inspections.</li><li><strong>Affordable for local electric cooperatives:</strong> One Master unit covers 4 to 16 houses with only ONE SIM card and works alongside existing kWh meters — keeping deployment practical even for barangays and subdivisions.</li></ul>" },
    { id: 4, cat: "A", catName: "A. Purpose, Origin & Consumer Impact", q: "Q4. Why use GridGuard instead of replacing every household's meter with a pricey commercial smart meter?", a: "<p>Replacing every meter across a town is expensive — and smart meters inside houses <strong>still miss illegal jumper wires tapped before the meter</strong> unless the pole line is watched too. GridGuard works alongside existing analog or digital kWh meters at much lower cost with zero monthly home internet fees.</p>" },
    { id: 5, cat: "A", catName: "A. Purpose, Origin & Consumer Impact", q: "Q5. How does GridGuard stay fair to honest customers and protect household privacy?", a: "<ul><li><strong>Zero privacy intrusion:</strong> GridGuard measures only total current flow (Amps) — it has no cameras, no microphones, never identifies private appliances, and never connects to your home Wi-Fi or personal internet.</li><li><strong>No harsh automatic power cutoffs:</strong> Alerts trained utility personnel to inspect first rather than blindly cutting power to homes that may rely on medical devices or simply have a wiring fault.</li><li><strong>Fair tolerance &amp; outage immunity:</strong> Built-in <code>0.50 A</code> allowance, ~10-second surge filtering, and automatic <code>OFFLINE</code> blackout recognition shield honest households from false accusations.</li></ul>" },

    // B. Core Detection Logic & Electrical Scenarios (Q6–Q11)
    { id: 6, cat: "B", catName: "B. Core Detection Logic & Electrical Scenarios", q: "Q6. What if someone plugs in an appliance or taps wire after their electric meter (for example, inside their living room)?", a: "<p>Electricity that already passed through the kWh meter is <strong>already counted on the customer's monthly electric bill</strong>. Electricity theft (\"jumper\" / illegal tapping) happens when someone taps wires <strong>between the street pole and the billing meter</strong> so power bypasses the meter — and that is what GridGuard watches continuously.</p>" },
    { id: 7, cat: "B", catName: "B. Core Detection Logic & Electrical Scenarios", q: "Q7. What happens during sudden power spikes, like when a refrigerator, air conditioner, or water pump turns on? Will that cause a false alarm?", a: "<p><strong>No — three smart checks stop appliance startups from causing false alarms:</strong></p><ol><li><strong>Both sensors see the startup together:</strong> A fridge or motor inside the house pulls the same startup surge through both the Pole wire and the House meter wire, so the <em>difference</em> stays almost zero.</li><li><strong>Smooth averaging:</strong> Each sensor takes a steady average reading instead of reacting to one split-second jump.</li><li><strong>Wait-and-confirm timer (~10 seconds):</strong> GridGuard waits for missing power to persist across several consecutive checks (~10 seconds) before alarming, logging, or texting.</li></ol>" },
    { id: 8, cat: "B", catName: "B. Core Detection Logic & Electrical Scenarios", q: "Q8. Won't small differences from long wires or sensor tolerance trigger false alarms?", a: "<p><strong>No — GridGuard has built-in wiggle room and easy on-screen matching:</strong></p><ul><li><strong>Ignores tiny idle hum:</strong> Background electrical hum when appliances are off is automatically clamped to <code>0.00 A</code>.</li><li><strong>Safe allowance (0.50 A default):</strong> Harmless tiny differences stay green <strong>NORMAL</strong> until more than <code>0.50 A</code> goes missing, adjustable per house in the portal.</li><li><strong>Easy matching (Cal):</strong> Technicians can calibrate sensors against a handheld clamp meter directly inside <strong>Customer Meters</strong> without touching code.</li></ul>" },
    { id: 9, cat: "B", catName: "B. Core Detection Logic & Electrical Scenarios", q: "Q9. What if a homeowner tries to trick the system by flipping off their house breaker or unplugging/breaking the Slave box?", a: "<p><strong>GridGuard catches both tricks:</strong></p><ul><li><strong>Installed strictly before the house breaker:</strong> The Slave clamp and sealed Slave box sit right at the electric meter's outgoing wire — locked away from the homeowner — so flipping off the house breaker keeps Slave powered on reporting <code>0.00 A</code> (<strong>NORMAL</strong>).</li><li><strong>Caught if unplugged while power flows:</strong> If someone cuts power to or breaks the Slave box while current (<code>&gt; 0.30 A</code>) still flows from the pole, Master triggers a red <strong>TAMPER ALERT</strong>, logs it, and sends an SMS!</li></ul>" },
    { id: 10, cat: "B", catName: "B. Core Detection Logic & Electrical Scenarios", q: "Q10. How does GridGuard know the difference between a real brownout/blackout and someone tampering with the Slave box?", a: "<p>It checks <strong>both sides together</strong>:</p><ul><li><strong>Slave silent + Electricity still flowing at Pole (&gt; 0.30 A):</strong> Someone unplugged, cut, or blocked the Slave box while using power → <strong>TAMPER ALERT (Red) + SMS Alert</strong>.</li><li><strong>Slave silent + Zero electricity at Pole (0.00 A):</strong> Real blackout or utility disconnect → <strong>OFFLINE (Gray)</strong> with <strong>zero false alarm</strong> and zero wasted SMS load.</li></ul>" },
    { id: 11, cat: "B", catName: "B. Core Detection Logic & Electrical Scenarios", q: "Q11. What if someone only connects an illegal jumper late at night (for example, 11 PM to 4 AM) and removes it before morning?", a: "<p><strong>GridGuard watches 24/7 even when inspectors are asleep:</strong> The moment a nighttime jumper lasts more than ~10 seconds, Master sends a 4G SMS alert and permanently saves the exact date, time, and missing Amps in flash memory using its coin-battery Real-Time Clock. Even if the wire is removed before sunrise, the utility still has clear historical proof of recurring nighttime theft.</p>" },

    // C. Hardware Architecture & Component Choices (Q12–Q17)
    { id: 12, cat: "C", catName: "C. Hardware Architecture & Component Choices", q: "Q12. Why use an ESP-32S instead of an Arduino Uno or Arduino Nano?", a: "<p><strong>An Arduino Uno isn't strong enough to do all of GridGuard's jobs at once:</strong></p><ul><li><strong>Two brains working side-by-side:</strong> Dual cores run continuous theft detection &amp; radio on one side while serving the Wi-Fi portal, 4G SMS, and clock on the other.</li><li><strong>Built-in Wi-Fi and flash storage:</strong> Hosts the entire offline website, customer list, and theft history with no external shields or SD cards.</li><li><strong>Extra hardware serial ports:</strong> Talks cleanly to both the wireless radio and 4G LTE modem while keeping USB free.</li></ul>" },
    { id: 13, cat: "C", catName: "C. Hardware Architecture & Component Choices", q: "Q13. Why add the external ADS1115 measurement chip instead of plugging sensors straight into the ESP32?", a: "<ul><li><strong>Much steadier, clearer readings:</strong> ESP32's built-in ADC is noisier and less linear, making small <code>0.50 A</code> gaps harder to measure reliably. The 16-bit <strong>ADS1115</strong> delivers sharp, steady readings.</li><li><strong>Easy growth:</strong> Four ADS1115 chips share the same two I2C wires, scaling Master smoothly from <strong>4 up to 16 houses</strong>.</li></ul>" },
    { id: 14, cat: "C", catName: "C. Hardware Architecture & Component Choices", q: "Q14. Why use clip-on SCT-013 clamps instead of cut-and-splice current sensors like the ACS712?", a: "<ul><li><strong>Safe without cutting wires:</strong> ACS712 requires cutting live 220V wires and sending full mains current through the PCB. <strong>SCT-013 clamps</strong> snap safely around insulated wire, keeping dangerous 220V fully isolated from the board.</li><li><strong>Handles heavy home loads:</strong> Measures <code>30 A</code>, <code>50 A</code>, or <code>100 A</code> lines safely without overheating.</li></ul>" },
    { id: 15, cat: "C", catName: "C. Hardware Architecture & Component Choices", q: "Q15. Why use a 4G LTE modem instead of older, cheaper 2G text modules like the SIM800L?", a: "<p>Many mobile networks have already shut down or phased out old <strong>2G and 3G signals</strong> (which SIM800L depends on). Using a <strong>4G LTE</strong> modem guarantees reliable, modern SMS delivery with an ordinary prepaid SIM card.</p>" },
    { id: 16, cat: "C", catName: "C. Hardware Architecture & Component Choices", q: "Q16. Why add a separate Real-Time Clock with a coin battery when the unit already has Wi-Fi and 4G?", a: "<p>Because <strong>GridGuard operates completely offline outdoors</strong> without relying on internet time servers. The CR2032 battery-backed watch chip keeps exact date and time for years — even through blackouts — so exported Excel reports always show accurate proof.</p>" },
    { id: 17, cat: "C", catName: "C. Hardware Architecture & Component Choices", q: "Q17. How do the boxes survive rain, outdoor heat, and electrical surges safely?", a: "<ul><li><strong>Sealed rainproof boxes:</strong> Both Master and Slave sit inside IP65 weatherproof ABS enclosures with clean external sensor plugs.</li><li><strong>Safe power conversion &amp; fuses:</strong> Master uses a sturdy <code>5V 4A</code> power supply (handling 4G SMS bursts without rebooting) and each Slave uses a compact isolated <code>5V</code> module, each protected by inline fuses.</li></ul>" },

    // D. Wireless Communication & Security (Q18–Q21)
    { id: 18, cat: "D", catName: "D. Wireless Communication & Security", q: "Q18. Why use 433 MHz wireless radio (HC-12 or LoRa SX1278) between the Pole and Houses instead of Wi-Fi, Bluetooth, or SIM cards in every Slave box?", a: "<ul><li><strong>Cannot be turned off by the homeowner:</strong> Unplugging a home Wi-Fi router cannot interrupt monitoring.</li><li><strong>Zero monthly cost per house:</strong> Only the Master box needs one SIM card; all Slave boxes communicate free over <code>433 MHz</code> (supporting either <code>HC-12</code> or <code>LoRa SX1278</code>, auto-detected at boot).</li><li><strong>Stronger outdoor reach:</strong> Reaches ~500 m+ outdoors and penetrates concrete walls and metal meter boxes far better than Wi-Fi or Bluetooth.</li></ul>" },
    { id: 19, cat: "D", catName: "D. Wireless Communication & Security", q: "Q19. Won't multiple Slave boxes talk at the same time on the same radio channel and scramble each other?", a: "<p><strong>No — Master runs a strict roll call:</strong> Slaves <strong>never speak unless spoken to</strong>. Master polls one house Meter ID at a time with a brief pause between houses, and only that single Slave replies — preventing collisions even with 16 houses.</p>" },
    { id: 20, cat: "D", catName: "D. Wireless Communication & Security", q: "Q20. Can a clever person hack, fake, or copy-and-replay the 433 MHz wireless signal from their house?", a: "<p><strong>No — every radio check-in has two locks, plus a backup trap:</strong></p><ol><li><strong>Secret password stamp (HMAC):</strong> Every message carries a cryptographic stamp built from a shared secret key — fake packets are ignored immediately.</li><li><strong>One-time check number (Nonce):</strong> Master sends a fresh, changing number with every poll, so recording and replaying an old \"Normal\" reply is rejected instantly.</li><li><strong>Jamming trap:</strong> Trying to jam 433 MHz while pole load flows (&gt; 0.30 A) triggers a <strong>TAMPER ALERT</strong> automatically.</li></ol>" },
    { id: 21, cat: "D", catName: "D. Wireless Communication & Security", q: "Q21. How do you stop text-alert spamming (draining SIM load) and keep neighbors out of the Master's Wi-Fi dashboard?", a: "<ul><li><strong>No SMS flooding:</strong> A <code>5-minute</code> cooldown timer per house prevents repeated alert texts for the same ongoing incident.</li><li><strong>Locked-down Wi-Fi portal:</strong> Outdoor units keep Wi-Fi OFF by default until woken by the locked cabinet button or authorized SMS command (<code>AP ON &lt;PIN&gt;</code>); 5 failed logins trigger a 5-minute lockout, only 1 session is allowed at a time, and SSID can be hidden.</li><li><strong>Timed Service Mode:</strong> For authorized box maintenance, technicians click <strong>Start Service Mode</strong> or text <code>SERVICE ON &lt;PIN&gt;</code> to pause cover-open buzzer/SMS (logged as <code>SERVICE_START</code>/<code>SERVICE_END</code>) with automatic re-arm 10 seconds after closing the cover or on timeout.</li></ul>" },

    // E. Reliability, Scaling & Field Maintenance (Q22–Q23)
    { id: 22, cat: "E", catName: "E. Reliability, Scaling & Field Maintenance", q: "Q22. What happens if power completely goes out at the street pole? Are saved names, passwords, and theft history erased?", a: "<p><strong>No:</strong> Customer lists, alert limits, passwords, and saved theft history live in <strong>permanent non-volatile flash memory</strong> inside the chip so nothing is lost during blackouts, while the coin battery keeps the clock running accurately.</p>" },
    { id: 23, cat: "E", catName: "E. Reliability, Scaling & Field Maintenance", q: "Q23. Can one pole handle more than 4 houses, and how do field technicians maintain and update it without opening every box?", a: "<ul><li><strong>Easy growth:</strong> Adding up to <strong>3 Expansion Add-Ons</strong> scales one Master smoothly from 4 → 8 → 12 → 16 houses automatically.</li><li><strong>Phone-friendly maintenance:</strong> Any lineman can open <code>http://mngt-gridguard.com</code> on a phone to view live Amps, click <strong>Check Hardware</strong>, calibrate with <strong>Cal</strong>, sync the clock, test 4G SMS, and export Excel proof reports on-site.</li><li><strong>Timed Service Mode:</strong> Starting <strong>Service Mode</strong> (30 min default via portal or <code>SERVICE ON &lt;PIN&gt;</code> SMS) pauses cover-open buzzer and tamper SMS while customer theft monitoring keeps running, logs <code>SERVICE_START</code>/<code>SERVICE_END</code>, and auto-rearms 10 seconds after the cover closes or on timeout.</li><li><strong>Wireless OTA Updates (zero USB climbing):</strong> Under <strong>Settings → Wireless Firmware Updates (OTA)</strong>, technicians can upload Master <code>firmware.bin</code> directly over Wi-Fi (preserving all customers, passwords &amp; logs in dual-OTA slots), or send an HMAC-signed <strong>433 MHz RF-Wake</strong> command to open a sealed Slave's temporary 5-minute Wi-Fi OTA hotspot with a one-time random password (~3s update, auto-shuts Wi-Fi back OFF).</li></ul>" },

    // F. Safety Policy, Limitations & Future Upgrades (Q24–Q25)
    { id: 24, cat: "F", catName: "F. Safety Policy, Limitations & Future Upgrades", q: "Q24. Why doesn't GridGuard automatically cut off power to a thief's house the moment theft is detected?", a: "<p><strong>By design, automatic remote cutoffs carry serious safety, medical, and legal risks</strong> — cutting electricity to a home with medical equipment during a glitch or before physical inspection puts the utility at risk. GridGuard delivers reliable detection, dated proof logs, and instant alerts so trained linemen can inspect safely on-site. <em>(A relay cutoff can be added later if desired.)</em></p>" },
    { id: 25, cat: "F", catName: "F. Safety Policy, Limitations & Future Upgrades", q: "Q25. What are the system's current limitations, and what upgrades do you recommend for future researchers?", a: "<ul><li><strong>Current Limits:</strong> Built for standard single-phase 220V residential lines (4–16 houses/pole); requires 4G signal at the pole for SMS (buzzer &amp; logs still work offline); measures Amps to detect bypass tapping alongside existing billing meters.</li><li><strong>Future Upgrades:</strong> Add rechargeable backup battery / solar panel on Master, build a central utility map dashboard aggregating multiple poles, and expand to heavy three-phase commercial buildings.</li></ul>" }
  ];

  const MCQ_DATA = [
    {
      q: "1. A real brownout cuts incoming utility power to 0.00 A and the Slave box turns off. What does GridGuard report?",
      opts: ["THEFT ALERT + 4G SMS", "TAMPER ALERT + Buzzer", "OFFLINE (Gray) with zero false alarm and zero SMS spam", "Resets customer database"],
      ans: 2,
      exp: "GridGuard checks both sides together: when Pole current is also 0.00 A while Slave is silent, it cleanly marks OFFLINE with no false alarm."
    },
    {
      q: "2. Where MUST the sealed Slave box and Slave CT clamp be installed?",
      opts: ["Before the kWh billing meter", "Right at the kWh meter output — strictly BEFORE the homeowner's main breaker", "After the homeowner's main breaker", "On a bedroom outlet"],
      ans: 1,
      exp: "Installing strictly after the kWh meter and BEFORE the customer's main breaker ensures flipping off the house breaker still keeps Slave powered reporting 0.00 A (NORMAL)."
    },
    {
      q: "3. Why does a refrigerator or water-pump startup surge NOT trigger a false theft alarm?",
      opts: ["Both Pole and House sensors see the surge together AND Master waits ~10 seconds (3/3 checks)", "The ESP32 ignores currents above 5 A", "The CT clamp shuts off during startups", "SMS is disabled during daytime"],
      ans: 0,
      exp: "Because the appliance sits after the meter, both sensors measure the same startup surge (difference ~0 A), backed by averaging and a ~10-second confirmation timer."
    },
    {
      q: "4. During testing, a fan is ON inside the house but the CT sensor reads 0.00 A. What is the #1 likely mistake?",
      opts: ["The 4G SIM has no load", "Both the Red Live and Blue Neutral wires were placed inside the same SCT-013 clamp", "The CR2032 clock battery is low", "Wi-Fi is hidden"],
      ans: 1,
      exp: "Equal and opposite currents in Live (+I) and Neutral (-I) cancel each other's magnetic fields inside the CT core to 0.00 A. Clamp ONLY the Red Live wire!"
    },
    {
      q: "5. How does GridGuard stop an attacker from recording a 'NORMAL' 433 MHz reply and replaying it later while stealing power?",
      opts: ["Changing Wi-Fi SSID daily", "Using a shared HMAC secret password stamp PLUS a fresh one-time check number (Nonce) every poll", "Turning off the buzzer", "Using Bluetooth pairing"],
      ans: 1,
      exp: "Every poll carries a fresh changing Nonce and HMAC stamp, so replayed packets are rejected immediately — and jamming 433 MHz under load triggers a TAMPER ALERT."
    },
    {
      q: "6. Beyond helping the electric utility, how does stopping electricity theft with GridGuard directly benefit honest, paying consumers?",
      opts: ["It only benefits the electric company", "It automatically gives free electricity to neighbors", "It helps reduce shared Systems Loss charges on bills, prevents hazardous jumper fires, stabilizes street transformer voltage, and protects honest lines from secret taps", "It replaces every home's kWh billing meter"],
      ans: 2,
      exp: "Stolen power drives up shared Systems Loss charges, overloads neighborhood transformers (causing voltage drops & damaged appliances), and creates severe fire hazards from un-fused jumper wires."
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
    $("heroMasteryText").textContent = mastered.size + " / " + QA_DATA.length;
    $("heroMasteryBar").style.width = pct + "%";
  }

  let qaCat = "all";
  let qaQuery = "";
  let selectedQaId = 1;
  let openQaIds = new Set([1]);
  let fcIndex = 0;
  let fcDeck = QA_DATA.slice();

  function updateQaMobileBar(list) {
    const lbl = $("qaCountLabel");
    const btn = $("btnQaExpandAll");
    const mCount = list.filter(function (x) { return mastered.has(x.id); }).length;
    if (lbl) lbl.textContent = list.length + (list.length === 1 ? " question" : " questions") + " · " + mCount + " mastered";
    if (btn) {
      const allOpen = list.length > 0 && list.every(function (x) { return openQaIds.has(x.id); });
      btn.textContent = allOpen ? "Collapse All" : "Expand All";
    }
  }

  function getFilteredQa() {
    const q = qaQuery.trim().toLowerCase();
    return QA_DATA.filter(function (item) {
      if (qaCat !== "all" && item.cat !== qaCat) return false;
      if (q && (item.q.toLowerCase().indexOf(q) < 0 && item.a.toLowerCase().indexOf(q) < 0)) return false;
      return true;
    });
  }

  function renderQaReader(list) {
    const reader = $("qaReader");
    if (!reader) return;
    if (!list.length) {
      reader.innerHTML = '<div style="padding:24px;text-align:center;color:var(--text-soft);">No questions match that filter.</div>';
      return;
    }
    let idx = list.findIndex(function (x) { return x.id === selectedQaId; });
    if (idx < 0) { idx = 0; selectedQaId = list[0].id; }
    const item = list[idx];
    const isM = mastered.has(item.id);
    reader.innerHTML =
      '<div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '<span class="pill pill-blue">' + item.catName + "</span>" +
      '<span class="mono" style="font-size:.78rem;color:var(--text-soft);">Question ' + (idx + 1) + " of " + list.length + "</span></div>" +
      "<h3>" + item.q + "</h3>" +
      '<div class="qa-reader-body">' + item.a + "</div>" +
      "</div>" +
      '<div class="qa-meta-bar">' +
      '<button type="button" id="btnReaderMaster" class="btn btn-sm ' + (isM ? "btn-emerald" : "btn-outline") + '">' + (isM ? "✓ Mastered (Click to Unmark)" : "Mark as Mastered ✓") + "</button>" +
      '<div style="display:flex;gap:6px;">' +
      '<button type="button" id="btnReaderPrev" class="btn btn-outline btn-sm">← Prev Q</button>' +
      '<button type="button" id="btnReaderNext" class="btn btn-primary btn-sm">Next Q →</button>' +
      "</div></div>";

    $("btnReaderMaster").addEventListener("click", function () {
      if (mastered.has(item.id)) mastered.delete(item.id); else mastered.add(item.id);
      saveMastery();
      renderQaList();
      renderFlashcard();
    });
    $("btnReaderPrev").addEventListener("click", function () {
      selectedQaId = list[(idx - 1 + list.length) % list.length].id;
      renderQaList();
    });
    $("btnReaderNext").addEventListener("click", function () {
      selectedQaId = list[(idx + 1) % list.length].id;
      renderQaList();
    });
  }

  function renderQaList() {
    const list = getFilteredQa();
    const idxWrap = $("qaIndex");
    if (!idxWrap) return;
    updateQaMobileBar(list);
    if (list.length === 0) {
      idxWrap.innerHTML = '<div style="padding:18px;text-align:center;color:var(--text-soft);">No questions match that filter.</div>';
      renderQaReader([]);
      return;
    }
    if (!list.some(function (x) { return x.id === selectedQaId; })) selectedQaId = list[0].id;
    idxWrap.innerHTML = "";
    let lastCat = "";
    list.forEach(function (item) {
      if (qaCat === "all" && item.cat !== lastCat) {
        lastCat = item.cat;
        const hdr = document.createElement("div");
        hdr.className = "qa-group-hdr";
        hdr.textContent = item.catName;
        idxWrap.appendChild(hdr);
      }
      const isM = mastered.has(item.id);
      const isAct = item.id === selectedQaId;
      const isOpen = openQaIds.has(item.id);

      const card = document.createElement("div");
      card.className = "qa-item" + (isOpen ? " open" : "") + (isM ? " mastered" : "");

      const b = document.createElement("button");
      b.type = "button";
      b.className = "qa-pick" + (isAct ? " active" : "") + (isM ? " mastered" : "");
      b.setAttribute("aria-expanded", String(isOpen));
      b.innerHTML =
        '<span class="qa-q-txt">' + item.q + "</span>" +
        '<span class="qa-pick-meta">' +
        (isM ? '<span class="qa-chk" style="color:var(--green);font-weight:800;">✓</span>' : '<span class="qa-chk"></span>') +
        '<span class="qa-chev" aria-hidden="true">▾</span></span>';

      const inlineAns = document.createElement("div");
      inlineAns.className = "qa-inline-ans";
      inlineAns.innerHTML =
        '<div class="qa-inline-body">' + item.a + "</div>" +
        '<div class="qa-inline-foot">' +
        '<button type="button" class="btn btn-sm js-qa-inline-master ' + (isM ? "btn-emerald" : "btn-outline") + '">' +
        (isM ? "✓ Mastered" : "Mark Mastered ✓") +
        "</button></div>";

      b.addEventListener("click", function () {
        selectedQaId = item.id;
        if (window.innerWidth <= 980) {
          const nowOpen = !openQaIds.has(item.id);
          if (nowOpen) openQaIds.add(item.id); else openQaIds.delete(item.id);
          card.classList.toggle("open", nowOpen);
          b.setAttribute("aria-expanded", String(nowOpen));
          updateQaMobileBar(list);
          renderQaReader(list);
        } else {
          renderQaList();
        }
      });

      const mBtn = inlineAns.querySelector(".js-qa-inline-master");
      mBtn.addEventListener("click", function () {
        if (mastered.has(item.id)) mastered.delete(item.id); else mastered.add(item.id);
        const nowM = mastered.has(item.id);
        saveMastery();
        card.classList.toggle("mastered", nowM);
        b.classList.toggle("mastered", nowM);
        const chk = b.querySelector(".qa-chk");
        if (chk) {
          chk.textContent = nowM ? "✓" : "";
          chk.style.color = nowM ? "var(--green)" : "";
          chk.style.fontWeight = nowM ? "800" : "";
        }
        mBtn.className = "btn btn-sm js-qa-inline-master " + (nowM ? "btn-emerald" : "btn-outline");
        mBtn.textContent = nowM ? "✓ Mastered" : "Mark Mastered ✓";
        updateQaMobileBar(list);
        renderQaReader(list);
        renderFlashcard();
      });

      card.appendChild(b);
      card.appendChild(inlineAns);
      idxWrap.appendChild(card);
    });
    renderQaReader(list);
  }

  function renderPrintAll() {
    const el = $("qaPrintAll");
    if (!el) return;
    let lastCat = "";
    el.innerHTML = QA_DATA.map(function (item) {
      let prefix = "";
      if (item.cat !== lastCat) {
        lastCat = item.cat;
        prefix = '<h3 style="margin:14px 0 6px;border-bottom:2px solid #0f172a;padding-bottom:3px;">' + item.catName + "</h3>";
      }
      return prefix + '<div class="qa-print-card"><h4>' + item.q + "</h4>" + item.a + "</div>";
    }).join("");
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

  // Mock Panelist 5-Question Quiz
  let mcqIdx = 0;
  let mcqScore = 0;
  let mcqAnswered = false;
  function renderMcq() {
    const box = $("mcqContainer");
    if (mcqIdx >= MCQ_DATA.length) {
      const pass = mcqScore >= 5;
      box.innerHTML =
        '<span class="pill ' + (pass ? "pill-ok" : "pill-warn") + '" style="margin-bottom:10px;">Mock Defense Complete</span>' +
        '<h3 style="margin:0 0 8px;">Your Score: ' + mcqScore + " / " + MCQ_DATA.length + "</h3>" +
        '<p style="color:var(--text-muted);margin:0 0 16px;">' + (pass ? "Excellent! You have strong command of GridGuard's electrical, security, consumer-impact, and field-defense concepts." : "Good practice! Review the explanations or try Flashcard mode to hit 6/6 before defense day.") + "</p>" +
        '<button type="button" id="btnMcqRestart" class="btn btn-primary btn-sm">Retake Mock Panelist Quiz</button>';
      $("btnMcqRestart").addEventListener("click", function () { mcqIdx = 0; mcqScore = 0; mcqAnswered = false; renderMcq(); });
      return;
    }
    const item = MCQ_DATA[mcqIdx];
    mcqAnswered = false;
    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><span class="pill pill-blue">Mock Panelist Question ' + (mcqIdx + 1) + " / " + MCQ_DATA.length + '</span><span id="mcqScoreVal" class="mono" style="font-size:.82rem;color:var(--text-soft);">Score: ' + mcqScore + "</span></div>" +
      '<h3 style="margin:0 0 8px;font-size:1.08rem;">' + item.q + "</h3>" +
      '<div class="mcq-opts">' + item.opts.map(function (o, i) {
        return '<button type="button" class="mcq-opt" data-opt="' + i + '">' + String.fromCharCode(65 + i) + ". " + o + "</button>";
      }).join("") + "</div>" +
      '<div id="mcqExplain" class="mcq-explain hidden"></div>' +
      '<button type="button" id="btnMcqNext" class="btn btn-primary btn-sm hidden">' + (mcqIdx + 1 === MCQ_DATA.length ? "Finish &amp; See Score →" : "Next Question →") + "</button>";

    box.querySelectorAll(".mcq-opt").forEach(function (b) {
      b.addEventListener("click", function () {
        if (mcqAnswered) return;
        mcqAnswered = true;
        const pick = Number(b.getAttribute("data-opt"));
        const ok = pick === item.ans;
        if (ok) {
          mcqScore += 1;
          if ($("mcqScoreVal")) $("mcqScoreVal").textContent = "Score: " + mcqScore;
        }
        box.querySelectorAll(".mcq-opt").forEach(function (x, i) {
          x.disabled = true;
          if (i === item.ans) x.classList.add("correct");
          else if (i === pick && !ok) x.classList.add("wrong");
        });
        const exp = $("mcqExplain");
        exp.className = "mcq-explain " + (ok ? "pill-ok" : "pill-err");
        exp.style.borderRadius = "9px";
        exp.style.textTransform = "none";
        exp.style.fontWeight = "500";
        exp.innerHTML = "<strong>" + (ok ? "Correct! " : "Not quite — ") + "</strong>" + item.exp;
        exp.classList.remove("hidden");
        $("btnMcqNext").classList.remove("hidden");
      });
    });
    $("btnMcqNext").addEventListener("click", function () { mcqIdx += 1; renderMcq(); });
  }

  document.querySelectorAll("#qaCats button").forEach(function (b) {
    b.addEventListener("click", function () {
      qaCat = b.getAttribute("data-cat");
      document.querySelectorAll("#qaCats button").forEach(function (x) { x.classList.toggle("active", x === b); });
      centerHorizontalItem($("qaCats"), b);
      fcIndex = 0;
      fcDeck = getFilteredQa();
      openQaIds = fcDeck.length ? new Set([fcDeck[0].id]) : new Set();
      renderQaList();
      renderFlashcard();
    });
  });

  $("qaSearch").addEventListener("input", function (e) {
    qaQuery = e.target.value;
    fcIndex = 0;
    fcDeck = getFilteredQa();
    openQaIds = fcDeck.length ? new Set([fcDeck[0].id]) : new Set();
    renderQaList();
    renderFlashcard();
  });

  $("btnQaExpandAll").addEventListener("click", function () {
    const list = getFilteredQa();
    const allOpen = list.length > 0 && list.every(function (x) { return openQaIds.has(x.id); });
    openQaIds = allOpen ? new Set() : new Set(list.map(function (x) { return x.id; }));
    renderQaList();
  });

  function setQaMode(mode) {
    $("qaListView").classList.toggle("hidden", mode !== "list");
    $("qaQuizView").classList.toggle("hidden", mode !== "quiz");
    $("qaMcqView").classList.toggle("hidden", mode !== "mcq");
    $("qaFilterBar").classList.toggle("hidden", mode === "mcq");
    if ($("qaMobileBar")) $("qaMobileBar").classList.toggle("hidden", mode !== "list");
    $("btnModeList").className = "btn btn-sm " + (mode === "list" ? "btn-primary" : "btn-outline");
    $("btnModeQuiz").className = "btn btn-sm " + (mode === "quiz" ? "btn-primary" : "btn-outline");
    $("btnModeMcq").className = "btn btn-sm " + (mode === "mcq" ? "btn-emerald" : "btn-outline");
    if (mode === "quiz") renderFlashcard();
    if (mode === "mcq") renderMcq();
  }
  $("btnModeList").addEventListener("click", function () { setQaMode("list"); });
  $("btnModeQuiz").addEventListener("click", function () { setQaMode("quiz"); });
  $("btnModeMcq").addEventListener("click", function () { setQaMode("mcq"); });
  $("btnPrintSheet").addEventListener("click", function () {
    setQaMode("list");
    window.print();
  });

  function toggleFcAnswer() {
    const hidden = $("fcAnswer").classList.toggle("hidden");
    $("btnFcReveal").textContent = hidden ? "Reveal Answer" : "Hide Answer";
  }
  $("btnFcReveal").addEventListener("click", toggleFcAnswer);
  $("fcQuestion").addEventListener("click", toggleFcAnswer);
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
  renderPrintAll();
  renderFlashcard();
  renderMcq();

  // Initialize starting tab view after all widgets are ready
  showView(resolveViewId(window.location.hash), false);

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
