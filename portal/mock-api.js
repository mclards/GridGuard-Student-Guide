/* GridGuard Student Guide — 100% Client-Side Interactive Portal Sandbox
 * Mirrors the offline ESP32 Master Web Portal REST API locally in the browser
 * so students can interact with every tab, modal, calibration, and export on GitHub Pages.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "gg_student_portal_sandbox_v2";
  const START_MS = Date.now();

  function pad2(n) { return String(n).padStart(2, "0"); }
  function fmtTime(ms) {
    const d = new Date(ms || Date.now());
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) +
      " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
  }

  function popcount(mask) {
    let c = 0;
    for (let i = 0; i < 16; i++) if (mask & (1 << i)) c++;
    return c;
  }

  function chipCount(mask) {
    let c = 0;
    for (let i = 0; i < 4; i++) if (mask & (1 << i)) c++;
    return c;
  }

  function maskFromChips(cMask) {
    let out = 0;
    for (let c = 0; c < 4; c++) {
      if (cMask & (1 << c)) out |= (0x000F << (c * 4));
    }
    return out;
  }

  function buildInitialState() {
    const now = Date.now();
    return {
      authenticated: true,
      failedLogins: 0,
      lockoutUntilMs: 0,
      rtcOffsetMs: 0,
      hwChipMask: 0x01,
      rfType: "HC-12",
      rfRssi: -64,
      tamperActive: false,
      enclosureCoverOpen: false,
      serviceModeActive: false,
      serviceModeUntilMs: 0,
      serviceModeSawOpen: false,
      serviceModeClosedSinceMs: 0,
      gsmPending: 0,
      activeScenario: "default",
      fwVersion: "2.2.0",
      otaPartition: "app0",
      calJobId: 0,
      calJob: { jobId: 0, state: "idle", meterNumber: "", newCal: 0, vrms: 0, error: "" },
      slaveOtaJobId: 0,
      slaveOtaJob: { jobId: 0, state: "idle", meterNumber: "", apSsid: "", apPass: "", otaUrl: "http://192.168.4.1", slaveFw: "2.2.0", windowMin: 5, error: "" },
      cfg: {
        poleId: "POLE-01",
        poleSimNumber: "+639175550101",
        duHotline: "+639171234567",
        hc12Channel: 1,
        defaultThresholdA: 0.50,
        durationCycles: 3,
        smsCooldownSec: 300,
        minTamperLoadA: 0.30,
        noiseFloorA: 0.08,
        installedCtMask: 0x000F,
        pollIntervalMs: 2000,
        pollTimeoutMs: 450,
        pollMaxRetries: 2,
        gridFreqHz: 60,
        defaultAmpsPerVolt: 30.0,
        rfKeyCustom: false,
        adminUser: "admin",
        adminPass: "admin1234",
        apSsid: "GridGuard-Pole01",
        apPass: "gridguard123",
        apAlwaysOn: true,
        apTimeoutMin: 15,
        apHidden: false,
        smsSecurityAlerts: true,
        smsWakeEnabled: false,
        smsWakePin: "123456",
        factoryResetLocked: false,
        enclosureTamperEnabled: false
      },
      customers: [
        { ctChannel: 0, accountNumber: "1010940101", meterNumber: "MTR-0001", customerName: "Juan Dela Cruz", consumerType: "Residential", address: "Blk 1, Lot 4, Sunrise Subd., Brgy. Poblacion", ampsPerVolt: 30.0, thresholdA: 0.50, enabled: true },
        { ctChannel: 1, accountNumber: "1010940102", meterNumber: "MTR-0002", customerName: "Maria Santos", consumerType: "Residential", address: "Blk 1, Lot 9, Sunrise Subd., Brgy. Poblacion", ampsPerVolt: 30.0, thresholdA: 0.50, enabled: true },
        { ctChannel: 2, accountNumber: "1010940103", meterNumber: "MTR-0003", customerName: "Pedro Reyes", consumerType: "Low Voltage", address: "Blk 2, Lot 8, Sunrise Subd., Brgy. Poblacion", ampsPerVolt: 30.0, thresholdA: 0.50, enabled: true },
        { ctChannel: 3, accountNumber: "1010940104", meterNumber: "MTR-0004", customerName: "Ana Cruz", consumerType: "Commercial", address: "Purok 3, National Hwy, Brgy. Poblacion", ampsPerVolt: 30.0, thresholdA: 0.50, enabled: true }
      ],
      profiles: {
        "MTR-0001": { pole: 2.40, meter: 2.38, online: true, lastSeenAgo: 1 },
        "MTR-0002": { pole: 4.10, meter: 4.06, online: true, lastSeenAgo: 2 },
        "MTR-0003": { pole: 5.60, meter: 1.18, online: true, lastSeenAgo: 1 },
        "MTR-0004": { pole: 2.81, meter: 0.00, online: false, lastSeenAgo: 47 }
      },
      logs: [
        {
          timestamp: fmtTime(now - 180000),
          poleId: "POLE-01",
          accountNumber: "1010940103",
          meterNumber: "MTR-0003",
          customerName: "Pedro Reyes",
          consumerType: "Low Voltage",
          address: "Blk 2, Lot 8, Sunrise Subd., Brgy. Poblacion",
          eventType: "THEFT",
          poleAmps: 5.60,
          meterAmps: 1.18,
          diffAmps: 4.42,
          details: "Sustained current discrepancy above 0.50 A limit (SMS queued)"
        },
        {
          timestamp: fmtTime(now - 95000),
          poleId: "POLE-01",
          accountNumber: "1010940104",
          meterNumber: "MTR-0004",
          customerName: "Ana Cruz",
          consumerType: "Commercial",
          address: "Purok 3, National Hwy, Brgy. Poblacion",
          eventType: "OFFLINE_TAMPER",
          poleAmps: 2.81,
          meterAmps: 0.00,
          diffAmps: 2.81,
          details: "Slave meter silent while pole drop carries 2.81 A load"
        }
      ]
    };
  }

  function loadState() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.cfg && Array.isArray(parsed.customers)) return parsed;
      }
    } catch (_) {}
    const fresh = buildInitialState();
    saveState(fresh);
    return fresh;
  }

  function saveState(st) {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch (_) {}
  }

  let ST = loadState();

  function nowStr() { return fmtTime(Date.now() + (ST.rtcOffsetMs || 0)); }

  function pushLog(eventType, meterNumber, customerName, poleAmps, meterAmps, diffAmps, details) {
    const c = ST.customers.find(function (x) { return x.meterNumber === meterNumber; });
    ST.logs.push({
      timestamp: nowStr(),
      poleId: ST.cfg.poleId || "POLE-01",
      accountNumber: c ? (c.accountNumber || "") : "",
      meterNumber: meterNumber || "SYSTEM",
      customerName: customerName || "Pole Unit",
      consumerType: c ? (c.consumerType || "") : "",
      address: c ? (c.address || "") : "",
      eventType: eventType,
      poleAmps: Number(poleAmps || 0),
      meterAmps: Number(meterAmps || 0),
      diffAmps: Number(diffAmps || 0),
      details: details || ""
    });
    if (ST.logs.length > 120) ST.logs = ST.logs.slice(-120);
    saveState(ST);
  }

  function jitter(base, span) {
    if (base <= 0.01) return 0;
    const delta = (Math.random() * 2 - 1) * span;
    return Math.max(0, Number((base + delta).toFixed(2)));
  }

  function computeTelemetry(c) {
    const ch = Number(c.ctChannel);
    const chip = Math.floor(ch / 4);
    const chipOk = (ST.hwChipMask & (1 << chip)) !== 0;
    const ctOn = (ST.cfg.installedCtMask & (1 << ch)) !== 0;
    const poleAdcValid = chipOk && ctOn;
    const prof = ST.profiles[c.meterNumber] || { pole: 1.85, meter: 1.83, online: true, lastSeenAgo: 1 };

    let poleAmps = 0;
    let meterAmps = 0;
    let diffAmps = 0;
    let state = "OK";
    let online = Boolean(prof.online);
    let lastSeenAgo = online ? (Math.floor(Math.random() * 3) + 1) : Number(prof.lastSeenAgo || 35);

    if (!c.enabled) {
      state = "DISABLED";
      online = false;
      lastSeenAgo = -1;
    } else {
      poleAmps = poleAdcValid ? jitter(prof.pole, 0.03) : 0;
      if (poleAmps < ST.cfg.noiseFloorA) poleAmps = 0;
      meterAmps = online ? jitter(prof.meter, 0.03) : 0;
      if (meterAmps < ST.cfg.noiseFloorA) meterAmps = 0;
      diffAmps = Number(Math.max(0, poleAmps - meterAmps).toFixed(2));

      if (!online) {
        if (poleAdcValid && poleAmps >= ST.cfg.minTamperLoadA) {
          state = "OFFLINE_TAMPER";
        } else {
          state = "OFFLINE";
        }
      } else if (poleAdcValid && diffAmps > Number(c.thresholdA || ST.cfg.defaultThresholdA)) {
        state = "THEFT";
      } else {
        state = "OK";
      }
    }

    const scale = Number(c.ampsPerVolt || ST.cfg.defaultAmpsPerVolt || 30);
    const poleVrms = poleAdcValid ? Number((poleAmps / Math.max(1, scale)).toFixed(4)) : 0;

    return {
      ctChannel: ch,
      accountNumber: c.accountNumber || "",
      meterNumber: c.meterNumber,
      customerName: c.customerName,
      consumerType: c.consumerType || "",
      address: c.address || "",
      ampsPerVolt: scale,
      thresholdA: Number(c.thresholdA || 0.50),
      enabled: Boolean(c.enabled),
      poleAdcValid: poleAdcValid,
      poleAmps: poleAmps,
      poleVrms: poleVrms,
      meterAmps: meterAmps,
      diffAmps: diffAmps,
      meterOnline: online,
      lastSeenAgoSec: lastSeenAgo,
      state: state
    };
  }

  function usingDefaultCreds() {
    return ST.cfg.adminPass === "admin1234" || ST.cfg.apPass === "gridguard123";
  }

  function buildCsvText() {
    const lines = ["timestamp,poleId,accountNumber,meterNumber,customerName,consumerType,address,eventType,poleAmps,meterAmps,diffAmps,details"];
    ST.logs.forEach(function (r) {
      const safe = function (v) {
        const s = String(v === undefined || v === null ? "" : v);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      lines.push([
        safe(r.timestamp), safe(r.poleId), safe(r.accountNumber), safe(r.meterNumber), safe(r.customerName),
        safe(r.consumerType), safe(r.address), safe(r.eventType), Number(r.poleAmps || 0).toFixed(3),
        Number(r.meterAmps || 0).toFixed(3), Number(r.diffAmps || 0).toFixed(3), safe(r.details)
      ].join(","));
    });
    return lines.join("\n") + "\n";
  }

  function makeResponse(status, body, contentType) {
    const isJson = !contentType || contentType.indexOf("json") >= 0;
    const text = isJson ? JSON.stringify(body) : String(body);
    return Promise.resolve(new Response(text, {
      status: status,
      headers: { "Content-Type": contentType || "application/json; charset=utf-8" }
    }));
  }

  function notifyParent() {
    window.dispatchEvent(new CustomEvent("gg-sandbox-refresh"));
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: "GG_DEMO_STATE",
        scenario: ST.activeScenario,
        adsChips: chipCount(ST.hwChipMask),
        rfType: ST.rfType,
        tamperActive: ST.tamperActive,
        authenticated: ST.authenticated,
        page: window.location.pathname.indexOf("login") >= 0 ? "login" : "dashboard"
      }, "*");
    }
  }

  function tickServiceMode() {
    if (!ST.serviceModeActive) return 0;
    const now = Date.now();
    const remMs = Number(ST.serviceModeUntilMs || 0) - now;
    if (remMs <= 0) {
      ST.serviceModeActive = false;
      ST.serviceModeUntilMs = 0;
      ST.serviceModeSawOpen = false;
      ST.serviceModeClosedSinceMs = 0;
      pushLog("SERVICE_END", "SYSTEM", ST.cfg.adminUser, 0, 0, 0, "Service Mode timer expired - cover tamper re-armed");
      if (ST.cfg.enclosureTamperEnabled && ST.enclosureCoverOpen) ST.tamperActive = true;
      saveState(ST);
      return 0;
    }
    if (ST.enclosureCoverOpen) {
      ST.serviceModeSawOpen = true;
      ST.serviceModeClosedSinceMs = 0;
    } else if (ST.serviceModeSawOpen) {
      if (!ST.serviceModeClosedSinceMs) {
        ST.serviceModeClosedSinceMs = now;
      } else if (now - ST.serviceModeClosedSinceMs >= 10000) {
        ST.serviceModeActive = false;
        ST.serviceModeUntilMs = 0;
        ST.serviceModeSawOpen = false;
        ST.serviceModeClosedSinceMs = 0;
        pushLog("SERVICE_END", "ENCLOSURE", ST.cfg.adminUser, 0, 0, 0, "Master cover closed - Service Mode auto-rearmed");
        saveState(ST);
        return 0;
      }
    }
    return Math.max(0, Math.ceil(remMs / 1000));
  }

  function applyScenario(name) {
    ST.activeScenario = name;
    ST.tamperActive = false;
    ST.gsmPending = 0;
    if (name !== "boxTamper" && name !== "serviceMode") {
      ST.enclosureCoverOpen = false;
      if (ST.serviceModeActive && ST.serviceModeSawOpen && !ST.serviceModeClosedSinceMs) {
        ST.serviceModeClosedSinceMs = Date.now();
      }
    }

    if (name === "default") {
      ST.serviceModeActive = false;
      ST.serviceModeUntilMs = 0;
      ST.serviceModeSawOpen = false;
      ST.serviceModeClosedSinceMs = 0;
      ST.profiles["MTR-0001"] = { pole: 2.40, meter: 2.38, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0002"] = { pole: 4.10, meter: 4.06, online: true, lastSeenAgo: 2 };
      ST.profiles["MTR-0003"] = { pole: 5.60, meter: 1.18, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0004"] = { pole: 2.81, meter: 0.00, online: false, lastSeenAgo: 47 };
    } else if (name === "normal") {
      ST.profiles["MTR-0001"] = { pole: 2.42, meter: 2.40, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0002"] = { pole: 4.08, meter: 4.05, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0003"] = { pole: 3.15, meter: 3.13, online: true, lastSeenAgo: 2 };
      ST.profiles["MTR-0004"] = { pole: 1.92, meter: 1.90, online: true, lastSeenAgo: 1 };
      pushLog("CLEARED", "POLE-01", "All Lines", 4.08, 4.05, 0.03, "All monitored houses returned to NORMAL");
    } else if (name === "theft") {
      ST.profiles["MTR-0001"] = { pole: 2.40, meter: 2.38, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0002"] = { pole: 5.60, meter: 1.18, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0003"] = { pole: 3.10, meter: 3.08, online: true, lastSeenAgo: 2 };
      ST.profiles["MTR-0004"] = { pole: 1.90, meter: 1.88, online: true, lastSeenAgo: 1 };
      ST.gsmPending = 1;
      pushLog("THEFT", "MTR-0002", "Maria Santos", 5.60, 1.18, 4.42, "Illegal tap detected before meter (4G SMS queued)");
    } else if (name === "tamper") {
      ST.profiles["MTR-0001"] = { pole: 2.40, meter: 2.38, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0002"] = { pole: 4.08, meter: 4.05, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0003"] = { pole: 2.81, meter: 0.00, online: false, lastSeenAgo: 26 };
      ST.profiles["MTR-0004"] = { pole: 1.90, meter: 1.88, online: true, lastSeenAgo: 1 };
      ST.gsmPending = 1;
      pushLog("OFFLINE_TAMPER", "MTR-0003", "Pedro Reyes", 2.81, 0.00, 2.81, "Slave unplugged or jammed while 2.81 A flows at pole");
    } else if (name === "offline") {
      ST.profiles["MTR-0001"] = { pole: 2.40, meter: 2.38, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0002"] = { pole: 4.08, meter: 4.05, online: true, lastSeenAgo: 1 };
      ST.profiles["MTR-0003"] = { pole: 3.10, meter: 3.08, online: true, lastSeenAgo: 2 };
      ST.profiles["MTR-0004"] = { pole: 0.00, meter: 0.00, online: false, lastSeenAgo: 62 };
      pushLog("OFFLINE", "MTR-0004", "Ana Cruz", 0.00, 0.00, 0.00, "Power outage / service disconnected (zero false alarm)");
    } else if (name === "boxTamper") {
      ST.enclosureCoverOpen = true;
      ST.cfg.enclosureTamperEnabled = true;
      if (ST.serviceModeActive) {
        ST.serviceModeSawOpen = true;
        ST.serviceModeClosedSinceMs = 0;
        ST.tamperActive = false;
      } else {
        ST.tamperActive = true;
        ST.gsmPending = 1;
        pushLog("BOX_TAMPER", "ENCLOSURE", ST.cfg.adminUser, 0, 0, 0, "Master enclosure cover switch triggered while armed");
      }
    } else if (name === "serviceMode") {
      ST.cfg.enclosureTamperEnabled = true;
      ST.enclosureCoverOpen = true;
      ST.tamperActive = false;
      ST.serviceModeActive = true;
      ST.serviceModeUntilMs = Date.now() + 30 * 60000;
      ST.serviceModeSawOpen = true;
      ST.serviceModeClosedSinceMs = 0;
      pushLog("SERVICE_START", ST.cfg.adminUser, ST.cfg.adminUser, 0, 0, 0, "Master cover tamper paused for 30 min (Portal)");
    }
    saveState(ST);
    notifyParent();
  }

  // Listen to interactive commands from parent Student Guide
  window.addEventListener("message", function (ev) {
    const msg = ev && ev.data;
    if (!msg || msg.type !== "GG_DEMO_CMD") return;

    if (msg.action === "scenario" && msg.value) {
      applyScenario(msg.value);
    } else if (msg.action === "cycleExpansion") {
      const cur = chipCount(ST.hwChipMask);
      const next = cur >= 4 ? 1 : (cur + 1);
      ST.hwChipMask = (1 << next) - 1;
      ST.cfg.installedCtMask = maskFromChips(ST.hwChipMask);
      saveState(ST);
      notifyParent();
    } else if (msg.action === "toggleRadio") {
      ST.rfType = ST.rfType === "HC-12" ? "LoRa SX1278" : "HC-12";
      saveState(ST);
      notifyParent();
    } else if (msg.action === "switchTab" && msg.tab) {
      const btn = document.querySelector('.nav-item[data-tab="' + msg.tab + '"]');
      if (btn) btn.click();
    } else if (msg.action === "syncCustomMeter" && msg.payload) {
      const p = msg.payload;
      ST.activeScenario = "custom";
      ST.profiles["MTR-0001"] = {
        pole: Number(p.poleAmps || 0),
        meter: Number(p.houseAmps || 0),
        online: !p.offline,
        lastSeenAgo: p.offline ? 32 : 1
      };
      const c0 = ST.customers.find(function (x) { return x.meterNumber === "MTR-0001"; });
      if (c0 && p.threshold) c0.thresholdA = Number(p.threshold);
      const diff = Math.max(0, Number(p.poleAmps || 0) - Number(p.houseAmps || 0));
      if (p.offline && Number(p.poleAmps || 0) >= ST.cfg.minTamperLoadA) {
        pushLog("OFFLINE_TAMPER", "MTR-0001", "Juan Dela Cruz", p.poleAmps, 0, p.poleAmps, "Synced from Interactive Pipe Lab: Slave silent under load");
      } else if (!p.offline && diff > Number(p.threshold || 0.5)) {
        pushLog("THEFT", "MTR-0001", "Juan Dela Cruz", p.poleAmps, p.houseAmps, diff, "Synced from Interactive Pipe Lab: Illegal tap active");
      }
      saveState(ST);
      notifyParent();
    } else if (msg.action === "reset") {
      ST = buildInitialState();
      saveState(ST);
      notifyParent();
    } else if (msg.action === "getState") {
      notifyParent();
    }
  });

  // Intercept <a href="/api/logs/download"> clicks for genuine browser CSV download
  document.addEventListener("click", function (e) {
    const a = e.target && e.target.closest ? e.target.closest('a[href="/api/logs/download"]') : null;
    if (!a) return;
    e.preventDefault();
    const csv = buildCsvText();
    const blob = new Blob([csv], { type: "text/csv; charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const dl = document.createElement("a");
    dl.href = url;
    dl.download = "GridGuard_EventLog.csv";
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  });

  const realFetch = window.fetch ? window.fetch.bind(window) : null;

  window.fetch = function (input, init) {
    const rawUrl = typeof input === "string" ? input : (input && input.url ? input.url : "");
    let u;
    try { u = new URL(rawUrl, window.location.origin); } catch (_) {
      return realFetch ? realFetch(input, init) : makeResponse(404, { error: "Not found" });
    }
    const path = u.pathname;
    if (path.indexOf("/api/") !== 0) {
      return realFetch ? realFetch(input, init) : makeResponse(404, { error: "Not found" });
    }

    const method = String((init && init.method) || "GET").toUpperCase();
    let body = {};
    if (init && typeof init.body === "string" && init.body) {
      try { body = JSON.parse(init.body); } catch (_) { body = {}; }
    }
    const headers = (init && init.headers) || {};

    // Public endpoints
    if (path === "/api/public/info" && method === "GET") {
      return makeResponse(200, { poleId: ST.cfg.poleId });
    }

    if (path === "/api/login" && method === "POST") {
      const now = Date.now();
      if (ST.lockoutUntilMs > now) {
        const rem = Math.ceil((ST.lockoutUntilMs - now) / 1000);
        return makeResponse(429, { error: "Too many wrong passwords.", retryAfterSec: rem });
      }
      const user = String(body.username || "").trim();
      const pass = String(body.password || "");
      if (user === ST.cfg.adminUser && pass === ST.cfg.adminPass) {
        ST.authenticated = true;
        ST.failedLogins = 0;
        ST.lockoutUntilMs = 0;
        pushLog("LOGIN_OK", "WEB", user, 0, 0, 0, "Signed in via offline portal preview");
        saveState(ST);
        notifyParent();
        return makeResponse(200, { ok: true });
      }
      ST.failedLogins += 1;
      if (ST.failedLogins >= 5) {
        ST.lockoutUntilMs = now + 30000;
        ST.failedLogins = 0;
        pushLog("AUTH_LOCKOUT", "WEB", user || "unknown", 0, 0, 0, "5 failed logins — demo lockout active (30s)");
        saveState(ST);
        return makeResponse(429, { error: "Too many wrong passwords.", retryAfterSec: 30 });
      }
      pushLog("AUTH_FAIL", "WEB", user || "unknown", 0, 0, 0, "Wrong password attempt (" + ST.failedLogins + "/5)");
      saveState(ST);
      return makeResponse(401, { error: "Wrong username or password (" + ST.failedLogins + "/5 — demo default: admin / admin1234)" });
    }

    if (path === "/api/logout" && method === "POST") {
      ST.authenticated = false;
      saveState(ST);
      notifyParent();
      return makeResponse(200, { ok: true });
    }

    // Auth check for protected routes
    if (!ST.authenticated) {
      return makeResponse(401, { error: "Unauthorized" });
    }

    if (path === "/api/status" && method === "GET") {
      const svcRem = tickServiceMode();
      const tels = ST.customers.map(computeTelemetry);
      const alarmActive = ST.tamperActive || tels.some(function (t) {
        return t.state === "THEFT" || t.state === "OFFLINE_TAMPER";
      });
      const chips = chipCount(ST.hwChipMask);
      return makeResponse(200, {
        poleId: ST.cfg.poleId,
        fwVersion: ST.fwVersion || "2.2.0",
        otaPartition: ST.otaPartition || "app0",
        freeSketchSpace: 1310720,
        uptimeSec: Math.floor((Date.now() - START_MS) / 1000),
        timestamp: nowStr(),
        rtcReady: true,
        adsChips: chips,
        adsChipMask: ST.hwChipMask,
        hwChannels: chips * 4,
        maxChannels: 16,
        installedCtMask: ST.cfg.installedCtMask,
        installedCts: popcount(ST.cfg.installedCtMask),
        biasOkMask: maskFromChips(ST.hwChipMask),
        gridFreqHz: ST.cfg.gridFreqHz,
        pollIntervalMs: ST.cfg.pollIntervalMs,
        defaultAmpsPerVolt: ST.cfg.defaultAmpsPerVolt,
        hc12Channel: ST.cfg.hc12Channel,
        rfType: ST.rfType,
        rfBaud: 19200,
        rfRssi: ST.rfType === "LoRa SX1278" ? (-62 - Math.floor(Math.random() * 5)) : 0,
        rfReady: true,
        gsmReady: true,
        gsmRegistered: true,
        gsmRssi: 23,
        gsmOperator: "GLOBE",
        gsmSimNumber: ST.cfg.poleSimNumber,
        gsmPending: ST.gsmPending,
        gsmError: "",
        alarmActive: alarmActive,
        tamperActive: ST.tamperActive,
        enclosureTamperEnabled: ST.cfg.enclosureTamperEnabled,
        enclosureCoverOpen: Boolean(ST.enclosureCoverOpen),
        serviceModeActive: Boolean(ST.serviceModeActive),
        serviceModeRemainingSec: svcRem,
        usingDefaultCreds: usingDefaultCreds(),
        apActive: true,
        apAlwaysOn: ST.cfg.apAlwaysOn,
        apRemainingSec: ST.cfg.apAlwaysOn ? 0 : ST.cfg.apTimeoutMin * 60,
        activeSessions: 1,
        customers: tels
      });
    }

    if (path === "/api/customers") {
      if (method === "GET") return makeResponse(200, ST.customers);
      if (method === "POST") {
        const meter = String(body.meterNumber || "").trim();
        const name = String(body.customerName || "").trim();
        const ch = Number(body.ctChannel);
        if (!meter || !name) return makeResponse(400, { error: "Meter number and customer name are required." });
        const conflict = ST.customers.find(function (x) { return x.ctChannel === ch && x.meterNumber !== meter; });
        if (conflict) return makeResponse(409, { error: "Line " + (ch + 1) + " is already assigned to " + conflict.meterNumber + "." });
        const idx = ST.customers.findIndex(function (x) { return x.meterNumber === meter; });
        const rec = {
          ctChannel: ch,
          accountNumber: String(body.accountNumber || "").trim().slice(0, 23),
          meterNumber: meter,
          customerName: name,
          consumerType: String(body.consumerType || "").trim().slice(0, 23),
          address: String(body.address || "").trim().slice(0, 63),
          ampsPerVolt: Number(body.ampsPerVolt || 30),
          thresholdA: Number(body.thresholdA || 0.50),
          enabled: body.enabled !== false
        };
        if (idx >= 0) {
          ST.customers[idx] = rec;
          if (!rec.enabled) pushLog("METER_DISABLED", meter, name, 0, 0, 0, "Monitoring paused by user");
        } else {
          if (ST.customers.length >= 16) return makeResponse(400, { error: "Maximum 16 customers reached." });
          ST.customers.push(rec);
          if (!ST.profiles[meter]) ST.profiles[meter] = { pole: 2.15, meter: 2.13, online: true, lastSeenAgo: 1 };
        }
        saveState(ST);
        return makeResponse(200, { ok: true });
      }
      if (method === "DELETE") {
        const m = u.searchParams.get("meter") || "";
        const found = ST.customers.find(function (x) { return x.meterNumber === m; });
        ST.customers = ST.customers.filter(function (x) { return x.meterNumber !== m; });
        if (found) pushLog("METER_DELETED", found.meterNumber, found.customerName, 0, 0, 0, "Customer removed in portal");
        saveState(ST);
        return makeResponse(200, { ok: true });
      }
    }

    if (path === "/api/settings") {
      if (method === "GET") {
        return makeResponse(200, {
          poleId: ST.cfg.poleId,
          poleSimNumber: ST.cfg.poleSimNumber,
          duHotline: ST.cfg.duHotline,
          hc12Channel: ST.cfg.hc12Channel,
          defaultThresholdA: ST.cfg.defaultThresholdA,
          durationCycles: ST.cfg.durationCycles,
          smsCooldownSec: ST.cfg.smsCooldownSec,
          minTamperLoadA: ST.cfg.minTamperLoadA,
          noiseFloorA: ST.cfg.noiseFloorA,
          installedCtMask: ST.cfg.installedCtMask,
          pollIntervalMs: ST.cfg.pollIntervalMs,
          pollTimeoutMs: ST.cfg.pollTimeoutMs,
          pollMaxRetries: ST.cfg.pollMaxRetries,
          gridFreqHz: ST.cfg.gridFreqHz,
          defaultAmpsPerVolt: ST.cfg.defaultAmpsPerVolt,
          apSsid: ST.cfg.apSsid,
          rfKeyCustom: ST.cfg.rfKeyCustom
        });
      }
      if (method === "POST") {
        const prevHot = ST.cfg.duHotline;
        ["poleId", "poleSimNumber", "duHotline", "hc12Channel", "defaultThresholdA", "durationCycles",
          "smsCooldownSec", "minTamperLoadA", "noiseFloorA", "installedCtMask", "pollIntervalMs",
          "pollTimeoutMs", "pollMaxRetries", "gridFreqHz", "defaultAmpsPerVolt"].forEach(function (k) {
          if (body[k] !== undefined) ST.cfg[k] = body[k];
        });
        if (body.rfHmacKey) ST.cfg.rfKeyCustom = true;
        if (body.duHotline && body.duHotline !== prevHot) {
          pushLog("HOTLINE_CHANGE", "SYSTEM", ST.cfg.poleId, 0, 0, 0, "Alert mobile updated to " + ST.cfg.duHotline);
        }
        saveState(ST);
        return makeResponse(200, { ok: true });
      }
    }

    if (path === "/api/hardware/rescan" && method === "POST") {
      if (body.syncCtMask) {
        ST.cfg.installedCtMask = maskFromChips(ST.hwChipMask);
        saveState(ST);
      }
      const chips = chipCount(ST.hwChipMask);
      return makeResponse(200, {
        ok: true,
        adsChips: chips,
        adsChipMask: ST.hwChipMask,
        hwChannels: chips * 4,
        biasOkMask: maskFromChips(ST.hwChipMask),
        installedCtMask: ST.cfg.installedCtMask,
        installedCts: popcount(ST.cfg.installedCtMask)
      });
    }

    if (path === "/api/rtc/sync" && method === "POST") {
      if (body.epoch) ST.rtcOffsetMs = Number(body.epoch) * 1000 - Date.now();
      saveState(ST);
      return makeResponse(200, { ok: true, timestamp: nowStr() });
    }

    if (path === "/api/gsm/test" && method === "POST") {
      ST.gsmPending += 1;
      pushLog("TEST_SMS", "4G-LTE", ST.cfg.duHotline, 0, 0, 0, "Test alert text queued (Demo Sandbox)");
      setTimeout(function () {
        ST.gsmPending = Math.max(0, ST.gsmPending - 1);
        saveState(ST);
      }, 4500);
      saveState(ST);
      return makeResponse(200, { ok: true });
    }

    if (path === "/api/calibrate" && method === "POST") {
      const meter = String(body.meterNumber || "");
      const target = String(body.target || "pole");
      const mode = String(body.mode || "load");
      const val = Number(body.value || 0);
      const cust = ST.customers.find(function (x) { return x.meterNumber === meter; });
      if (!cust) return makeResponse(404, { error: "Customer meter not found." });
      const prof = ST.profiles[meter] || { pole: 2.4, meter: 2.38, online: true };

      if (target === "meter" && !prof.online) {
        return makeResponse(400, { error: meter + " is currently offline. Bring it online before RF calibration." });
      }
      let newCal = cust.ampsPerVolt;
      let vrms = Number(((prof.pole || 2.0) / Math.max(1, cust.ampsPerVolt)).toFixed(4));
      if (mode === "set") {
        newCal = Number(val.toFixed(1));
      } else {
        if (vrms < 0.005) vrms = 0.0800;
        newCal = Number(Math.max(1, Math.min(1000, val / vrms)).toFixed(2));
        if (target === "pole") prof.pole = val;
        if (target === "meter") prof.meter = val;
      }
      if (target === "pole") cust.ampsPerVolt = newCal;

      if (target === "meter") {
        ST.calJobId += 1;
        ST.calJob = { jobId: ST.calJobId, state: "ok", meterNumber: meter, newCal: newCal, vrms: vrms, error: "" };
        saveState(ST);
        return makeResponse(200, { ok: true, pending: true, jobId: ST.calJobId });
      }
      saveState(ST);
      return makeResponse(200, { ok: true, meterNumber: meter, newCal: newCal, vrms: vrms });
    }

    if (path === "/api/calibrate/status" && method === "GET") {
      return makeResponse(200, ST.calJob);
    }

    if (path === "/api/ota/info" && method === "GET") {
      return makeResponse(200, {
        poleId: ST.cfg.poleId,
        fwVersion: ST.fwVersion || "2.2.0",
        otaPartition: ST.otaPartition || "app0",
        freeSketchSpace: 1310720,
        sketchSize: 1068000,
        rfType: ST.rfType
      });
    }

    if (path === "/api/ota/slave-wake" && method === "POST") {
      const pwd = headers["X-Admin-Password"] || headers["x-admin-password"] || body.currentPassword || "";
      if (pwd !== ST.cfg.adminPass) {
        return makeResponse(403, { error: "Invalid current login password (demo default: " + ST.cfg.adminPass + ")." });
      }
      const meter = String(body.meterNumber || "").trim();
      const winMin = Math.max(3, Math.min(15, Number(body.windowMin || 5)));
      const cust = ST.customers.find(function (x) { return x.meterNumber === meter; });
      if (!cust) return makeResponse(404, { error: "Customer meter not found." });
      const prof = ST.profiles[meter] || { online: true };
      ST.slaveOtaJobId = Number(ST.slaveOtaJobId || 0) + 1;
      if (!prof.online) {
        ST.slaveOtaJob = {
          jobId: ST.slaveOtaJobId,
          state: "timeout",
          meterNumber: meter,
          error: "No 433 MHz reply from " + meter + ". Ensure Slave is powered ON and within RF range."
        };
      } else {
        const pin = String(Math.floor(10000000 + Math.random() * 90000000));
        ST.slaveOtaJob = {
          jobId: ST.slaveOtaJobId,
          state: "ok",
          meterNumber: meter,
          apSsid: ("GridGuard-OTA-" + meter).slice(0, 32),
          apPass: pin,
          otaUrl: "http://192.168.4.1",
          slaveFw: ST.fwVersion || "2.2.0",
          windowMin: winMin,
          error: ""
        };
        pushLog("SLAVE_OTA_WAKE", meter, ST.cfg.adminUser, 0, 0, 0, "Sent 433 MHz OTA Wi-Fi wake to " + meter + " (" + winMin + " min)");
      }
      saveState(ST);
      return makeResponse(202, { ok: true, pending: true, jobId: ST.slaveOtaJobId });
    }

    if (path === "/api/ota/slave-status" && method === "GET") {
      return makeResponse(200, ST.slaveOtaJob || { state: "idle" });
    }

    if (path === "/api/logs") {
      if (method === "GET") return makeResponse(200, ST.logs.slice(-80).reverse());
      if (method === "DELETE") {
        const pwd = headers["X-Admin-Password"] || headers["x-admin-password"] || "";
        if (pwd !== ST.cfg.adminPass) return makeResponse(403, { error: "Incorrect login password (demo default: " + ST.cfg.adminPass + ")." });
        ST.logs = [];
        pushLog("LOG_CLEARED", "SYSTEM", ST.cfg.adminUser, 0, 0, 0, "Event history cleared by administrator");
        saveState(ST);
        return makeResponse(200, { ok: true });
      }
    }

    if (path === "/api/logs/download" && method === "GET") {
      return makeResponse(200, buildCsvText(), "text/csv; charset=utf-8");
    }

    if (path === "/api/security") {
      if (method === "GET") {
        const svcRem = tickServiceMode();
        return makeResponse(200, {
          adminUser: ST.cfg.adminUser,
          apAlwaysOn: ST.cfg.apAlwaysOn,
          apTimeoutMin: ST.cfg.apTimeoutMin,
          apHidden: ST.cfg.apHidden,
          apSsid: ST.cfg.apSsid,
          smsSecurityAlerts: ST.cfg.smsSecurityAlerts,
          smsWakeEnabled: ST.cfg.smsWakeEnabled,
          smsWakePin: ST.cfg.smsWakePin,
          factoryResetLocked: ST.cfg.factoryResetLocked,
          enclosureTamperEnabled: ST.cfg.enclosureTamperEnabled,
          usingDefaultCreds: usingDefaultCreds(),
          tamperActive: ST.tamperActive,
          enclosureCoverOpen: Boolean(ST.enclosureCoverOpen),
          serviceModeActive: Boolean(ST.serviceModeActive),
          serviceModeRemainingSec: svcRem
        });
      }
      if (method === "POST") {
        if (body.apPassword) {
          if (body.currentApPassword !== ST.cfg.apPass) return makeResponse(403, { error: "Current Wi-Fi password is incorrect (demo default: gridguard123)." });
          ST.cfg.apPass = body.apPassword;
          pushLog("SECURITY_CHANGE", "WI-FI", ST.cfg.adminUser, 0, 0, 0, "Local Wi-Fi password changed");
          saveState(ST);
          return makeResponse(200, { ok: true, apRestartScheduled: true });
        }
        if (body.currentPassword) {
          if (body.currentPassword !== ST.cfg.adminPass) return makeResponse(403, { error: "Current login password is incorrect (demo default: admin1234)." });
          if (body.newAdminUser) ST.cfg.adminUser = body.newAdminUser;
          if (body.newAdminPassword) ST.cfg.adminPass = body.newAdminPassword;
          pushLog("SECURITY_CHANGE", "ADMIN", ST.cfg.adminUser, 0, 0, 0, "Admin credentials updated");
          saveState(ST);
          return makeResponse(200, { ok: true });
        }
        if (body.confirmText !== "CONFIRM") return makeResponse(400, { error: "Type CONFIRM to save security settings." });
        ["apAlwaysOn", "apTimeoutMin", "apSsid", "apHidden", "smsSecurityAlerts",
          "factoryResetLocked", "enclosureTamperEnabled", "smsWakeEnabled", "smsWakePin"].forEach(function (k) {
          if (body[k] !== undefined) ST.cfg[k] = body[k];
        });
        pushLog("SECURITY_CHANGE", "SECURITY", ST.cfg.adminUser, 0, 0, 0, "Access security policy updated");
        saveState(ST);
        return makeResponse(200, { ok: true, apRestartScheduled: false });
      }
    }

    if (path === "/api/security/ap" && method === "POST") {
      if (body.action === "off") pushLog("AP_SLEEP", "WI-FI", ST.cfg.adminUser, 0, 0, 0, "Wi-Fi AP put to sleep (demo preview remains active)");
      saveState(ST);
      return makeResponse(200, { ok: true });
    }

    if (path === "/api/security/service-mode" && method === "POST") {
      if (body.action === "start") {
        const dur = Math.max(5, Math.min(120, Number(body.durationMin || 30)));
        ST.serviceModeActive = true;
        ST.serviceModeUntilMs = Date.now() + dur * 60000;
        ST.serviceModeSawOpen = Boolean(ST.enclosureCoverOpen);
        ST.serviceModeClosedSinceMs = 0;
        ST.tamperActive = false;
        pushLog("SERVICE_START", ST.cfg.adminUser, ST.cfg.adminUser, 0, 0, 0, "Master cover tamper paused for " + dur + " min (Portal)");
      } else if (body.action === "stop") {
        const wasActive = Boolean(ST.serviceModeActive);
        ST.serviceModeActive = false;
        ST.serviceModeUntilMs = 0;
        ST.serviceModeSawOpen = false;
        ST.serviceModeClosedSinceMs = 0;
        if (wasActive) pushLog("SERVICE_END", ST.cfg.adminUser, ST.cfg.adminUser, 0, 0, 0, "Service Mode ended from portal - cover tamper re-armed");
        if (ST.cfg.enclosureTamperEnabled && ST.enclosureCoverOpen) ST.tamperActive = true;
      } else {
        return makeResponse(400, { error: "Unknown service mode action" });
      }
      const svcRem = tickServiceMode();
      saveState(ST);
      notifyParent();
      return makeResponse(200, {
        ok: true,
        serviceModeActive: Boolean(ST.serviceModeActive),
        serviceModeRemainingSec: svcRem,
        enclosureCoverOpen: Boolean(ST.enclosureCoverOpen),
        tamperActive: Boolean(ST.tamperActive)
      });
    }

    return makeResponse(404, { error: "Endpoint not mocked: " + path });
  };

  window.__ggMockOtaUpload = function (url, file, password, onProgress) {
    return new Promise(function (resolve, reject) {
      if (password !== ST.cfg.adminPass) {
        reject(new Error("Invalid current login password (demo default: " + ST.cfg.adminPass + ")."));
        return;
      }
      if (!file || !String(file.name || "").toLowerCase().endsWith(".bin")) {
        reject(new Error("Select a valid .bin image file."));
        return;
      }
      const target = String(url || "").indexOf("littlefs") >= 0 ? "littlefs" : "firmware";
      let pct = 18;
      if (onProgress) onProgress(pct);
      const timer = setInterval(function () {
        pct = Math.min(100, pct + 28);
        if (onProgress) onProgress(pct);
        if (pct >= 100) {
          clearInterval(timer);
          if (target === "firmware") {
            ST.otaPartition = (ST.otaPartition === "app1") ? "app0" : "app1";
          }
          pushLog("OTA_UPDATE", ST.cfg.adminUser, ST.cfg.adminUser, 0, 0, 0, "Master " + target + " updated via Web OTA (" + (file.size || 0) + " bytes, Sandbox)");
          saveState(ST);
          resolve({ ok: true, rebooting: true, target: target, bytes: file.size || 0, sandboxMode: true });
        }
      }, 220);
    });
  };

  window.addEventListener("DOMContentLoaded", function () {
    // On login page, pre-hint demo credentials subtly in placeholder
    const u = document.getElementById("username");
    const p = document.getElementById("password");
    if (u && !u.placeholder) u.placeholder = "admin";
    if (p && !p.placeholder) p.placeholder = "admin1234";
    notifyParent();
  });
})();
