(function () {
  "use strict";

  const VAULT_KEY = "mygymi_admin_vault_v1";
  const LEGACY_PAT_KEY = "mygymi_admin_github_pat";
  const REPO_API = "https://api.github.com/repos/tersemikrobe/mygymi-web";
  const CONTENTS_BASE = REPO_API + "/contents/";
  const APP_STORE_URL = "https://apps.apple.com/ch/app/mygymi/id6844428673";

  try { localStorage.removeItem(LEGACY_PAT_KEY); } catch (_) {}

  let sessionPat = "";
  let sessionPassword = "";
  let autoLockMinutes = 15;
  let autoLockSeconds = 900;
  let autoLockTimer = null;
  let activeIssueState = "open";

  let siteConfig = {};
  let changelogData = [];
  let faqData = [];
  let schoolsData = [];
  let roadmapData = [];
  let historyData = [];
  let holidaysData = [];
  let testimonialsData = [];

  const $ = (id) => document.getElementById(id);
  const authGate = $("auth-gate");
  const unlockForm = $("unlock-form");
  const setupForm = $("setup-form");
  const unlockPw = $("unlock-password");
  const setupPat = $("setup-pat");
  const setupPw = $("setup-password");
  const setupPw2 = $("setup-password-confirm");
  const authStatus = $("auth-status");
  const adminPanel = $("admin-panel");
  const autoLockPill = $("autolock-pill");

  // Crypto helpers
  function bytesToBase64(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function base64ToBytes(b64) {
    const clean = b64.replace(/\s+/g, "");
    const bin = atob(clean);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }
  function utf8ToBase64(str) { return bytesToBase64(new TextEncoder().encode(str)); }
  function base64ToUtf8(b64) { return new TextDecoder().decode(base64ToBytes(b64)); }

  function showToast(message, kind) {
    if (!message) return;
    let stack = document.getElementById("toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.id = "toast-stack";
      stack.className = "toast-stack";
      document.body.appendChild(stack);
    }
    const toast = document.createElement("div");
    const clsKind = kind === "ok" ? "ok" : (kind === "err" ? "err" : (kind === "warn" ? "warn" : "info"));
    toast.className = `toast-item toast-item--${clsKind}`;
    const txt = document.createElement("span");
    txt.textContent = message;
    const close = document.createElement("span");
    close.textContent = "×";
    close.style.cssText = "opacity:0.6; font-weight:700; flex-shrink:0;";
    toast.appendChild(txt);
    toast.appendChild(close);
    toast.addEventListener("click", () => toast.remove());
    stack.appendChild(toast);
    while (stack.children.length > 4) stack.firstElementChild.remove();
    setTimeout(() => { if (toast.parentNode) toast.remove(); }, 3800);
  }

  function setStatus(el, msg, kind) {
    if (!el) {
      if (msg) showToast(msg, kind);
      return;
    }
    if (!msg) {
      el.textContent = "";
      el.className = "admin-status";
      return;
    }
    el.textContent = msg;
    el.className = "admin-status visible" + (kind ? " admin-status--" + kind : "");
    showToast(msg, kind);
  }

  function readVault() {
    try {
      const parsed = JSON.parse(localStorage.getItem(VAULT_KEY) || "null");
      if (parsed && parsed.v === 1 && parsed.salt && parsed.iv && parsed.ct) return parsed;
    } catch (_) {}
    return null;
  }

  async function deriveAesKey(password, salt) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), { name: "PBKDF2" }, false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: salt, iterations: 100000, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function encryptVault(pat, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(password, salt);
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(pat));
    return { v: 1, salt: bytesToBase64(salt), iv: bytesToBase64(iv), ct: bytesToBase64(new Uint8Array(ct)) };
  }

  async function decryptVault(vault, password) {
    const key = await deriveAesKey(password, base64ToBytes(vault.salt));
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(vault.iv) }, key, base64ToBytes(vault.ct));
    return new TextDecoder().decode(pt);
  }

  // GitHub API helpers
  async function ghFetch(url, opts) {
    const o = opts || {};
    const headers = Object.assign({
      "Authorization": "Bearer " + sessionPat,
      "Accept": "application/vnd.github+json"
    }, o.headers || {});
    return fetch(url, Object.assign({}, o, { headers: headers, cache: "no-store" }));
  }

  const knownShas = {};
  let writeChain = Promise.resolve();

  async function readRepoJSON(path, fallback) {
    try {
      const res = await ghFetch(CONTENTS_BASE + path + "?ref=main&t=" + Date.now());
      if (res.ok) {
        const obj = await res.json();
        if (obj && typeof obj.content === "string") {
          if (obj.sha && !knownShas[path]) knownShas[path] = obj.sha;
          return { data: JSON.parse(base64ToUtf8(obj.content)), sha: obj.sha || null };
        }
      }
    } catch (_) {}
    try {
      const pub = await fetch("/" + path + "?t=" + Date.now(), { cache: "no-store" });
      if (pub.ok) return { data: await pub.json(), sha: null };
    } catch (_) {}
    return { data: fallback, sha: null };
  }

  async function fetchAuthoritativeSha(path) {
    try {
      const cRes = await ghFetch(REPO_API + "/commits/main?t=" + Date.now());
      if (cRes.ok) {
        const cObj = await cRes.json();
        const treeSha = cObj && cObj.commit && cObj.commit.tree && cObj.commit.tree.sha;
        if (treeSha) {
          const tRes = await ghFetch(REPO_API + "/git/trees/" + treeSha + "?recursive=1&t=" + Date.now());
          if (tRes.ok) {
            const tObj = await tRes.json();
            const match = (tObj.tree || []).find((item) => item.path === path);
            if (match && match.sha) return match.sha;
          }
        }
      }
    } catch (_) {}

    const gRes = await ghFetch(CONTENTS_BASE + path + "?ref=main&t=" + Date.now());
    if (gRes.ok) {
      const gObj = await gRes.json();
      return gObj.sha || null;
    }
    if (gRes.status === 404) return null;
    throw new Error("GitHub GET HTTP " + gRes.status + ": " + (await gRes.text()));
  }

  function writeRepoBase64(path, base64Content, commitMessage) {
    const task = writeChain.then(async () => {
      if (!sessionPat) throw new Error("Sitzung gesperrt.");
      let sha = knownShas[path] || (await fetchAuthoritativeSha(path));

      for (let attempt = 0; attempt < 3; attempt++) {
        const payload = {
          message: commitMessage,
          content: base64Content,
          branch: "main"
        };
        if (sha) payload.sha = sha;

        const putRes = await ghFetch(CONTENTS_BASE + path, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (putRes.ok) {
          const okObj = await putRes.json();
          if (okObj && okObj.content && okObj.content.sha) {
            knownShas[path] = okObj.content.sha;
          }
          return okObj;
        }

        const errText = await putRes.text();
        if (putRes.status === 409 && attempt < 2) {
          const m = errText.match(/is at ([0-9a-f]{40})/i);
          if (m && m[1]) {
            sha = m[1];
          } else {
            await new Promise((r) => setTimeout(r, 350));
            sha = await fetchAuthoritativeSha(path);
          }
          continue;
        }

        throw new Error("GitHub PUT HTTP " + putRes.status + ": " + errText);
      }
      throw new Error("GitHub PUT HTTP 409: Konflikt konnte nicht aufgelöst werden.");
    });
    writeChain = task.catch(() => {});
    return task;
  }

  function writeRepoJSON(path, dataObj, commitMessage) {
    return writeRepoBase64(path, utf8ToBase64(JSON.stringify(dataObj, null, 2) + "\n"), commitMessage);
  }

  // Auto-Lock
  function resetAutoLock() {
    autoLockSeconds = autoLockMinutes * 60;
  }
  function startAutoLockLoop() {
    clearInterval(autoLockTimer);
    resetAutoLock();
    autoLockTimer = setInterval(() => {
      if (adminPanel.hidden) return;
      autoLockSeconds -= 1;
      const m = Math.floor(Math.max(0, autoLockSeconds) / 60);
      const s = Math.max(0, autoLockSeconds) % 60;
      if (autoLockPill) autoLockPill.textContent = `Auto-Lock: ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      if (autoLockSeconds <= 0) {
        setStatus(authStatus, `Automatisch nach ${autoLockMinutes} Min. Inaktivität gesperrt.`, "warn");
        showAuthMode(readVault() ? "unlock" : "setup");
      }
    }, 1000);
  }
  ["click", "keydown", "input"].forEach((ev) => document.addEventListener(ev, resetAutoLock, { passive: true }));

  // Auth Flow
  function showAuthMode(mode) {
    sessionPat = "";
    sessionPassword = "";
    clearInterval(autoLockTimer);
    adminPanel.hidden = true;
    authGate.hidden = false;
    if (mode === "unlock") {
      unlockForm.hidden = false;
      setupForm.hidden = true;
      unlockPw.value = "";
      unlockPw.focus();
    } else {
      unlockForm.hidden = true;
      setupForm.hidden = false;
      setupPat.value = "";
      setupPw.value = "";
      setupPw2.value = "";
      setupPat.focus();
    }
  }

  function enterUnlocked(pat, password) {
    sessionPat = pat;
    sessionPassword = password || "";
    unlockPw.value = "";
    setupPat.value = "";
    setupPw.value = "";
    setupPw2.value = "";
    setStatus(authStatus, "", "");
    authGate.hidden = true;
    adminPanel.hidden = false;
    startAutoLockLoop();
    if (window.MyGymiAdmin && typeof window.MyGymiAdmin.audit === "function") {
      window.MyGymiAdmin.audit("Admin entsperrt");
    }
    bootAdminData();
    if (window.MyGymiAdminPro && typeof window.MyGymiAdminPro.onUnlock === "function") {
      window.MyGymiAdminPro.onUnlock();
    }
    if (window.MyGymiAdminUltra && typeof window.MyGymiAdminUltra.onUnlock === "function") {
      window.MyGymiAdminUltra.onUnlock();
    }
  }

  unlockForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!(window.crypto && crypto.subtle)) return setStatus(authStatus, "WebCrypto benötigt HTTPS.", "err");
    const vault = readVault();
    if (!vault) return showAuthMode("setup");
    $("btn-unlock").disabled = true;
    setStatus(authStatus, "Entsperre Tresor…", "");
    try {
      const pw = unlockPw.value;
      const pat = await decryptVault(vault, pw);
      if (!pat) throw new Error("empty");
      enterUnlocked(pat, pw);
    } catch (_) {
      setStatus(authStatus, "Passwort ist falsch.", "err");
    } finally {
      $("btn-unlock").disabled = false;
    }
  });

  setupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!(window.crypto && crypto.subtle)) return setStatus(authStatus, "WebCrypto benötigt HTTPS.", "err");
    const pat = setupPat.value.trim();
    const pw = setupPw.value;
    if (!pat) return setStatus(authStatus, "Bitte ein gültiges GitHub PAT eingeben.", "err");
    if (pw.length < 6) return setStatus(authStatus, "Passwort braucht mindestens 6 Zeichen.", "err");
    if (pw !== setupPw2.value) return setStatus(authStatus, "Passwörter stimmen nicht überein.", "err");

    $("btn-setup").disabled = true;
    setStatus(authStatus, "Prüfe GitHub-Schreibrecht für mygymi-web…", "");
    try {
      const res = await fetch(REPO_API, {
        headers: { "Authorization": "Bearer " + pat, "Accept": "application/vnd.github+json" },
        cache: "no-store"
      });
      if (!res.ok) throw new Error("Token ungültig oder kein Schreibrecht auf mygymi-web.");
      const repo = await res.json();
      if (!repo || !repo.permissions || repo.permissions.push !== true) {
        throw new Error("Token ungültig oder kein Schreibrecht auf mygymi-web.");
      }
      localStorage.setItem(VAULT_KEY, JSON.stringify(await encryptVault(pat, pw)));
      enterUnlocked(pat, pw);
    } catch (err) {
      setStatus(authStatus, err.message || "Token-Prüfung fehlgeschlagen.", "err");
    } finally {
      $("btn-setup").disabled = false;
    }
  });

  $("btn-switch-setup").addEventListener("click", () => {
    try { localStorage.removeItem(VAULT_KEY); } catch (_) {}
    setStatus(authStatus, "", "");
    showAuthMode("setup");
  });
  $("btn-lock").addEventListener("click", () => {
    setStatus(authStatus, "Admin-Bereich gesperrt.", "");
    showAuthMode(readVault() ? "unlock" : "setup");
  });
  $("btn-reset-vault").addEventListener("click", () => {
    try { localStorage.removeItem(VAULT_KEY); } catch (_) {}
    setStatus(authStatus, "Tresor gelöscht.", "");
    showAuthMode("setup");
  });

  // Tab switching
  function switchAdminTab(target) {
    document.querySelectorAll("[data-admin-tab]").forEach((b) => b.classList.toggle("active", b.getAttribute("data-admin-tab") === target));
    document.querySelectorAll("[data-admin-pane]").forEach((p) => { p.hidden = p.getAttribute("data-admin-pane") !== target; });
    if (target === "tickets") loadIssues();
    if (target === "marketing") renderAdminQR();
    if (target === "security") loadTokenStatus();
    if (window.MyGymiAdminPro && typeof window.MyGymiAdminPro.onTab === "function") {
      window.MyGymiAdminPro.onTab(target);
    }
    if (window.MyGymiAdminUltra && typeof window.MyGymiAdminUltra.onTab === "function") {
      window.MyGymiAdminUltra.onTab(target);
    }
  }
  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchAdminTab(btn.getAttribute("data-admin-tab")));
  });

  // TAB 1: Overview
  async function checkService(label, url) {
    const start = performance.now();
    try {
      const res = await fetch(url, { cache: "no-store" });
      const ms = Math.round(performance.now() - start);
      return { label, ok: res.ok, detail: `HTTP ${res.status} · ${ms} ms` };
    } catch (_) {
      return { label, ok: false, detail: "Nicht erreichbar / CORS" };
    }
  }

  async function refreshOverview() {
    const healthGrid = $("health-grid");
    healthGrid.innerHTML = "<div class='admin-stat-card'>Prüfe Dienste…</div>";

    const checks = await Promise.all([
      checkService("Website (mygymi.ch)", "/?t=" + Date.now()),
      checkService("Broadcast JSON", "/config/broadcast.json?t=" + Date.now()),
      checkService("ÖV-API (search.ch)", "https://search.ch/timetable/api/stationboard.json?stop=Z%C3%BCrich%2C+Kantonsschule&limit=1"),
      checkService("App Store Lookup", "https://itunes.apple.com/lookup?id=6844428673&country=ch")
    ]);
    healthGrid.innerHTML = "";
    checks.forEach((c) => {
      const card = document.createElement("div");
      card.className = "admin-stat-card";
      card.innerHTML = `<div style="display:flex; align-items:center; gap:8px; font-weight:700;"><span class="status-dot ${c.ok ? "status-dot--ok" : "status-dot--err"}"></span><span></span></div><div style="font-size:0.8rem; color:var(--text-muted); margin-top:4px;"></div>`;
      card.querySelector("span:last-child").textContent = c.label;
      card.querySelector("div:last-child").textContent = c.detail;
      healthGrid.appendChild(card);
    });

    // App Store monitor & CH reviews
    fetch("https://itunes.apple.com/lookup?id=6844428673&country=ch")
      .then((r) => r.json())
      .then((j) => {
        const app = j && j.results && j.results[0];
        if (!app) { $("appstore-monitor").textContent = "Noch nicht im Lookup indexiert."; return; }
        $("appstore-monitor").textContent = `Version ${app.version} · Bewertung: ${app.averageUserRating ? app.averageUserRating.toFixed(1) + "★ (" + app.userRatingCount + ")" : "Noch keine Bewertungen"} · Preis: ${app.formattedPrice || "Gratis"}`;
      }).catch(() => { $("appstore-monitor").textContent = "App Store Lookup fehlgeschlagen."; });

    fetch("https://itunes.apple.com/ch/rss/customerreviews/id=6844428673/sortBy=mostRecent/json")
      .then((r) => r.json())
      .then((j) => {
        const entries = ((j && j.feed && j.feed.entry) || []).filter((e) => e["im:rating"]);
        const box = $("reviews-list");
        box.innerHTML = "";
        if (!entries.length) { box.innerHTML = "<div class='admin-item-row'>Noch keine CH-Rezensionen vorhanden.</div>"; return; }
        entries.slice(0, 5).forEach((e) => {
          const row = document.createElement("div");
          row.className = "admin-item-row";
          const txt = document.createElement("div");
          txt.innerHTML = `<strong></strong><div></div>`;
          txt.querySelector("strong").textContent = `${"★".repeat(Number(e["im:rating"].label || 5))} ${e.title.label}`;
          txt.querySelector("div").textContent = e.content.label;
          txt.querySelector("div").style.cssText = "font-size:0.82rem; color:var(--text-secondary);";
          row.appendChild(txt);
          box.appendChild(row);
        });
      }).catch(() => { $("reviews-list").innerHTML = "<div class='admin-item-row'>Rezensionen konnten nicht geladen werden.</div>"; });

    // GitHub Pages & commits
    ghFetch(REPO_API + "/pages/builds/latest").then((r) => (r.ok ? r.json() : null)).then((b) => {
      if (!b) { $("deploy-status").textContent = "Pages-Status nicht verfügbar."; return; }
      const when = b.updated_at ? new Date(b.updated_at).toLocaleString("de-CH") : "";
      $("deploy-status").textContent = `Status: ${b.status || "unbekannt"} · Zuletzt gebaut: ${when}`;
    }).catch(() => {});

    ghFetch(REPO_API + "/commits?per_page=8").then((r) => (r.ok ? r.json() : [])).then((list) => {
      const box = $("commit-list");
      box.innerHTML = "";
      list.forEach((c) => {
        const row = document.createElement("div");
        row.className = "admin-item-row";
        const msg = (c.commit && c.commit.message ? c.commit.message.split("\n")[0] : "");
        const date = c.commit && c.commit.author ? new Date(c.commit.author.date).toLocaleString("de-CH") : "";
        const left = document.createElement("div");
        left.textContent = msg;
        left.style.fontSize = "0.84rem";
        const right = document.createElement("span");
        right.className = "admin-pill";
        right.textContent = date;
        row.appendChild(left);
        row.appendChild(right);
        box.appendChild(row);
      });
    }).catch(() => {});
  }

  $("btn-refresh-overview").addEventListener("click", refreshOverview);
  $("btn-toggle-gc").addEventListener("click", () => {
    const wrap = $("gc-frame-wrap");
    wrap.hidden = !wrap.hidden;
    if (!wrap.hidden && !$("gc-iframe").src) $("gc-iframe").src = "https://mygymi.goatcounter.com";
  });
  $("btn-killswitch").addEventListener("click", async () => {
    $("b-title").value = "Intranet-Wartung";
    $("b-body").value = "Das Schul-Intranet meldet aktuell Störungen. Deine lokal gespeicherten Daten in MyGymi bleiben sichtbar.";
    $("b-style").value = "urgent";
    $("b-target").value = "both";
    $("b-active").checked = true;
    $("b-maintenance").checked = true;
    renderBroadcastPreview();
    await publishBroadcast(false);
  });

  // TAB 2: Broadcasts + History
  function isoToLocalInput(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const off = d.getTimezoneOffset();
    const local = new Date(d.getTime() - off * 60000);
    return local.toISOString().slice(0, 16);
  }
  function localInputToIso(val) {
    if (!val) return null;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  function renderBroadcastPreview() {
    const slot = $("preview-slot");
    slot.innerHTML = "";
    const title = $("b-title").value.trim();
    const body = $("b-body").value.trim();
    const isMaint = $("b-maintenance").checked;
    const isActive = $("b-active").checked || isMaint;
    if (!isActive || (!title && !body)) {
      slot.innerHTML = "<div class='admin-preview-empty'>Banner ist deaktiviert oder leer.</div>";
      return;
    }
    const raw = $("b-style").value;
    const variant = isMaint ? "urgent" : (raw === "warning" || raw === "urgent" ? raw : "info");
    const badgeLabel = isMaint ? "Wartung" : (variant === "urgent" ? "Wichtig" : (variant === "warning" ? "Hinweis" : "Info"));
    const banner = document.createElement("div");
    banner.className = "broadcast-banner broadcast-banner--" + variant;
    const inner = document.createElement("div");
    inner.className = "container broadcast-inner";
    const content = document.createElement("div");
    content.className = "broadcast-content";
    const b = document.createElement("span");
    b.className = "broadcast-badge";
    b.textContent = badgeLabel;
    content.appendChild(b);
    if (title) { const s = document.createElement("strong"); s.className = "broadcast-title"; s.textContent = title; content.appendChild(s); }
    if (body) { const sp = document.createElement("span"); sp.className = "broadcast-body"; sp.textContent = body; content.appendChild(sp); }
    inner.appendChild(content);
    slot.appendChild(banner);
    banner.appendChild(inner);
  }

  function applyBroadcastForm(d) {
    if (!d || typeof d !== "object") return;
    $("b-title").value = d.title || "";
    $("b-body").value = d.body || "";
    $("b-style").value = (d.style === "warning" || d.style === "urgent") ? d.style : "info";
    $("b-target").value = (d.target === "app" || d.target === "web") ? d.target : "both";
    $("b-action-title").value = d.actionTitle || "";
    $("b-action-url").value = d.actionURL || "";
    $("b-active").checked = d.active === true;
    $("b-maintenance").checked = d.maintenanceMode === true;
    $("b-min-build").value = d.minBuildNumber > 0 ? String(d.minBuildNumber) : "0";
    $("b-school-filter").value = d.schoolFilter || "";
    $("b-expires").value = isoToLocalInput(d.expiresAt);
    $("b-countdown").value = isoToLocalInput(d.countdownTo);
    renderBroadcastPreview();
  }

  function renderHistoryList() {
    const box = $("history-list");
    box.innerHTML = "";
    if (!historyData.length) {
      box.innerHTML = "<div class='admin-item-row'>Noch keine Meldungen im Verlauf gespeichert.</div>";
      return;
    }
    historyData.forEach((item) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      const left = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = item.title || "(Ohne Titel)";
      const sub = document.createElement("div");
      sub.style.cssText = "font-size:0.8rem; color:var(--text-secondary);";
      sub.textContent = `${item.body || ""} · ${item.target || "both"} · ${item.updatedAt ? new Date(item.updatedAt).toLocaleString("de-CH") : ""}`;
      left.appendChild(strong);
      left.appendChild(sub);
      const btn = document.createElement("button");
      btn.className = "btn btn-secondary btn-sm";
      btn.type = "button";
      btn.textContent = "Wieder laden";
      btn.addEventListener("click", () => applyBroadcastForm(item));
      row.appendChild(left);
      row.appendChild(btn);
      box.appendChild(row);
    });
  }

  async function publishBroadcast(forceDeactivate) {
    $("btn-publish").disabled = true;
    $("btn-deactivate").disabled = true;
    setStatus($("publish-status"), "Veröffentliche über GitHub API…", "");
    try {
      const minB = parseInt($("b-min-build").value, 10);
      const msg = {
        id: "msg-" + Math.floor(Date.now() / 1000),
        active: forceDeactivate ? false : $("b-active").checked,
        title: $("b-title").value.trim(),
        body: $("b-body").value.trim(),
        style: $("b-style").value,
        target: $("b-target").value,
        actionTitle: $("b-action-title").value.trim(),
        actionURL: $("b-action-url").value.trim(),
        updatedAt: new Date().toISOString()
      };
      if (!forceDeactivate && $("b-maintenance").checked) msg.maintenanceMode = true;
      if (!forceDeactivate && Number.isFinite(minB) && minB > 0) msg.minBuildNumber = minB;
      const sf = $("b-school-filter").value.trim().toUpperCase();
      if (!forceDeactivate && sf) msg.schoolFilter = sf;
      const exp = localInputToIso($("b-expires").value);
      const cnt = localInputToIso($("b-countdown").value);
      if (!forceDeactivate && exp) msg.expiresAt = exp;
      if (!forceDeactivate && cnt) msg.countdownTo = cnt;

      if (forceDeactivate) {
        $("b-active").checked = false;
        $("b-maintenance").checked = false;
        renderBroadcastPreview();
      }

      await writeRepoJSON("config/broadcast.json", msg, "chore: update app broadcast (" + msg.id + ")");
      if (!forceDeactivate && (msg.title || msg.body)) {
        historyData = [msg].concat(historyData.filter((x) => x.id !== msg.id)).slice(0, 10);
        await writeRepoJSON("config/broadcast_history.json", historyData, "chore: append broadcast history").catch(() => {});
        renderHistoryList();
      }
      const now = new Date().toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
      setStatus($("publish-status"), (forceDeactivate ? "Banner deaktiviert" : "Live veröffentlicht") + ` (${now}). In 1–2 Min. auf App & Website sichtbar.`, "ok");
    } catch (err) {
      setStatus($("publish-status"), err.message || "Fehler beim Veröffentlichen.", "err");
    } finally {
      $("btn-publish").disabled = false;
      $("btn-deactivate").disabled = false;
    }
  }

  $("btn-publish").addEventListener("click", () => publishBroadcast(false));
  $("btn-deactivate").addEventListener("click", () => publishBroadcast(true));
  $("btn-reload").addEventListener("click", async () => {
    const r = await readRepoJSON("config/broadcast.json", {});
    applyBroadcastForm(r.data);
    setStatus($("publish-status"), "Aktueller Stand neu geladen.", "");
  });
  ["b-title", "b-body", "b-style", "b-target", "b-action-title", "b-action-url", "b-active", "b-maintenance", "b-min-build", "b-expires", "b-countdown"].forEach((id) => {
    $(id).addEventListener("input", renderBroadcastPreview);
    $(id).addEventListener("change", renderBroadcastPreview);
  });
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.getAttribute("data-preset");
      if (p === "update") {
        applyBroadcastForm({ active: true, style: "info", target: "both", title: "Neues Update verfügbar", body: "Installiere die neueste Version im App Store für Verbesserungen und Fehlerbehebungen.", actionTitle: "App Store", actionURL: APP_STORE_URL });
      } else if (p === "wartung") {
        applyBroadcastForm({ active: true, maintenanceMode: true, style: "urgent", target: "both", title: "Intranet-Wartung", body: "Das Schul-Intranet meldet aktuell Störungen. Deine lokal gespeicherten Daten bleiben sichtbar." });
      } else if (p === "hinweis") {
        applyBroadcastForm({ active: true, style: "warning", target: "both", title: "Hinweis", body: "Kurze Info an alle MyGymi-Nutzer." });
      } else {
        applyBroadcastForm({ active: false, style: "info", target: "both" });
      }
    });
  });

  // TAB 3: Website Content Editors
  function renderContentEditors() {
    $("site-badge").value = siteConfig.heroBadge || "";
    $("site-notice").value = siteConfig.heroNotice || "";
    $("site-android").checked = siteConfig.showAndroidApk !== false;
    $("site-skin").value = siteConfig.themeSkin || "default";
    $("site-milestone").value = siteConfig.milestoneText || "";
    $("site-support-notice").value = siteConfig.supportNotice || "";
    $("site-ab").checked = siteConfig.abEnabled === true;
    $("site-tester").checked = siteConfig.testerCalloutEnabled !== false;
    $("site-ab-a").value = siteConfig.abHeadlineA || "";
    $("site-ab-b").value = siteConfig.abHeadlineB || "";
    $("site-whatsnew").value = ((siteConfig.whatsNewPopup && siteConfig.whatsNewPopup.items) || []).join("\n");

    const holBox = $("editor-holidays");
    if (holBox) {
      holBox.innerHTML = "";
      holidaysData.forEach((h, idx) => {
        const row = document.createElement("div");
        row.className = "admin-item-row";
        row.innerHTML = `<input class="admin-input" style="flex:1; min-width:140px;" placeholder="Name" data-k="n"><input class="admin-input" style="width:140px;" type="date" data-k="s"><input class="admin-input" style="width:140px;" type="date" data-k="e"><button class="btn btn-secondary btn-sm" type="button">×</button>`;
        row.querySelector('[data-k="n"]').value = h.name || "";
        row.querySelector('[data-k="s"]').value = h.start || "";
        row.querySelector('[data-k="e"]').value = h.end || "";
        row.querySelector("button").addEventListener("click", () => { holidaysData.splice(idx, 1); renderContentEditors(); });
        row.querySelector('[data-k="n"]').addEventListener("input", (e) => { h.name = e.target.value; });
        row.querySelector('[data-k="s"]').addEventListener("input", (e) => { h.start = e.target.value; });
        row.querySelector('[data-k="e"]').addEventListener("input", (e) => { h.end = e.target.value; });
        holBox.appendChild(row);
      });
    }

    const teBox = $("editor-testimonials");
    if (teBox) {
      teBox.innerHTML = "";
      testimonialsData.forEach((t, idx) => {
        const row = document.createElement("div");
        row.className = "admin-item-row";
        row.style.display = "grid";
        row.innerHTML = `<div style="display:flex; gap:8px;"><input class="admin-input" style="width:110px;" placeholder="Schule" data-k="sc"><input class="admin-input" style="flex:1;" placeholder="Rolle (z. B. Schüler)" data-k="rl"><button class="btn btn-secondary btn-sm" type="button">×</button></div><input class="admin-input" placeholder="Zitat" data-k="qt">`;
        row.querySelector('[data-k="sc"]').value = t.school || "";
        row.querySelector('[data-k="rl"]').value = t.role || "";
        row.querySelector('[data-k="qt"]').value = t.quote || "";
        row.querySelector("button").addEventListener("click", () => { testimonialsData.splice(idx, 1); renderContentEditors(); });
        row.querySelector('[data-k="sc"]').addEventListener("input", (e) => { t.school = e.target.value; });
        row.querySelector('[data-k="rl"]').addEventListener("input", (e) => { t.role = e.target.value; });
        row.querySelector('[data-k="qt"]').addEventListener("input", (e) => { t.quote = e.target.value; });
        teBox.appendChild(row);
      });
    }

    const clBox = $("editor-changelog");
    clBox.innerHTML = "";
    changelogData.forEach((rel, idx) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      row.style.display = "grid";
      row.innerHTML = `<div class="admin-row" style="justify-content:space-between;"><strong>Release #${idx + 1}</strong><button class="btn btn-secondary btn-sm" type="button">Entfernen</button></div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;"><input class="admin-input" placeholder="Version" data-k="version"><input class="admin-input" placeholder="Datum" data-k="date"><input class="admin-input" placeholder="Badge" data-k="badge"></div>
        <textarea class="admin-textarea" rows="3" placeholder="1 Punkt pro Zeile" data-k="items"></textarea>`;
      row.querySelector('[data-k="version"]').value = rel.version || "";
      row.querySelector('[data-k="date"]').value = rel.date || "";
      row.querySelector('[data-k="badge"]').value = rel.badge || "";
      row.querySelector('[data-k="items"]').value = (rel.items || []).join("\n");
      row.querySelector("button").addEventListener("click", () => { changelogData.splice(idx, 1); renderContentEditors(); });
      row.querySelectorAll("input,textarea").forEach((el) => el.addEventListener("input", () => {
        rel.version = row.querySelector('[data-k="version"]').value;
        rel.date = row.querySelector('[data-k="date"]').value;
        rel.badge = row.querySelector('[data-k="badge"]').value;
        rel.items = row.querySelector('[data-k="items"]').value.split("\n").map((s) => s.trim()).filter(Boolean);
      }));
      clBox.appendChild(row);
    });

    const fqBox = $("editor-faq");
    fqBox.innerHTML = "";
    faqData.forEach((fq, idx) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      row.style.display = "grid";
      row.innerHTML = `<div class="admin-row" style="justify-content:space-between;"><strong>Frage #${idx + 1}</strong><button class="btn btn-secondary btn-sm" type="button">Entfernen</button></div>
        <input class="admin-input" placeholder="Frage" data-k="q"><textarea class="admin-textarea" rows="2" placeholder="Antwort" data-k="a"></textarea>`;
      row.querySelector('[data-k="q"]').value = fq.question || "";
      row.querySelector('[data-k="a"]').value = fq.answer || "";
      row.querySelector("button").addEventListener("click", () => { faqData.splice(idx, 1); renderContentEditors(); });
      row.querySelector('[data-k="q"]').addEventListener("input", (e) => { fq.question = e.target.value; });
      row.querySelector('[data-k="a"]').addEventListener("input", (e) => { fq.answer = e.target.value; });
      fqBox.appendChild(row);
    });

    const scBox = $("editor-schools");
    scBox.innerHTML = "";
    schoolsData.forEach((sc, idx) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      row.innerHTML = `<input class="admin-input" style="width:90px;" placeholder="KSH" data-k="ac"><input class="admin-input" style="flex:1; min-width:160px;" placeholder="Schulname" data-k="nm"><select class="admin-select" style="width:150px;" data-k="st"><option value="tested">Getestet</option><option value="supported">Unterstützt</option></select><button class="btn btn-secondary btn-sm" type="button">×</button>`;
      row.querySelector('[data-k="ac"]').value = sc.acronym || "";
      row.querySelector('[data-k="nm"]').value = sc.name || "";
      row.querySelector('[data-k="st"]').value = sc.status === "tested" ? "tested" : "supported";
      row.querySelector("button").addEventListener("click", () => { schoolsData.splice(idx, 1); renderContentEditors(); });
      row.querySelector('[data-k="ac"]').addEventListener("input", (e) => { sc.acronym = e.target.value; });
      row.querySelector('[data-k="nm"]').addEventListener("input", (e) => { sc.name = e.target.value; });
      row.querySelector('[data-k="st"]').addEventListener("change", (e) => { sc.status = e.target.value; });
      scBox.appendChild(row);
    });

    const rmBox = $("editor-roadmap");
    rmBox.innerHTML = "";
    roadmapData.forEach((rm, idx) => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      row.style.display = "grid";
      row.innerHTML = `<div style="display:flex; gap:8px;"><input class="admin-input" style="flex:1;" placeholder="Titel" data-k="t"><select class="admin-select" style="width:150px;" data-k="s"><option value="planned">Geplant</option><option value="in_progress">In Arbeit</option><option value="done">Fertig</option></select><button class="btn btn-secondary btn-sm" type="button">×</button></div>
        <input class="admin-input" placeholder="Beschreibung" data-k="d">`;
      row.querySelector('[data-k="t"]').value = rm.title || "";
      row.querySelector('[data-k="d"]').value = rm.detail || "";
      row.querySelector('[data-k="s"]').value = rm.status || "planned";
      row.querySelector("button").addEventListener("click", () => { roadmapData.splice(idx, 1); renderContentEditors(); });
      row.querySelector('[data-k="t"]').addEventListener("input", (e) => { rm.title = e.target.value; });
      row.querySelector('[data-k="d"]').addEventListener("input", (e) => { rm.detail = e.target.value; });
      row.querySelector('[data-k="s"]').addEventListener("change", (e) => { rm.status = e.target.value; });
      rmBox.appendChild(row);
    });
  }

  async function saveContentFile(path, data, label) {
    setStatus($("content-status"), `Speichere ${label}…`, "");
    try {
      await writeRepoJSON(path, data, `chore: update ${path}`);
      setStatus($("content-status"), `${label} gespeichert (in 1–2 Min. live).`, "ok");
    } catch (err) {
      setStatus($("content-status"), err.message, "err");
    }
  }

  $("btn-save-site").addEventListener("click", () => {
    siteConfig.heroBadge = $("site-badge").value.trim();
    siteConfig.heroNotice = $("site-notice").value.trim();
    siteConfig.showAndroidApk = $("site-android").checked;
    siteConfig.themeSkin = $("site-skin").value;
    siteConfig.milestoneText = $("site-milestone").value.trim();
    siteConfig.supportNotice = $("site-support-notice").value.trim();
    siteConfig.abEnabled = $("site-ab").checked;
    siteConfig.testerCalloutEnabled = $("site-tester").checked;
    siteConfig.abHeadlineA = $("site-ab-a").value;
    siteConfig.abHeadlineB = $("site-ab-b").value;
    siteConfig.whatsNewPopup = {
      version: (siteConfig.whatsNewPopup && siteConfig.whatsNewPopup.version) || "1.0",
      title: "Neu in MyGymi",
      items: $("site-whatsnew").value.split("\n").map((s) => s.trim()).filter(Boolean)
    };
    saveContentFile("config/site.json", siteConfig, "Startseite");
  });
  $("btn-add-holiday").addEventListener("click", () => { holidaysData.push({ name: "", start: "", end: "" }); renderContentEditors(); });
  $("btn-save-holidays").addEventListener("click", () => saveContentFile("config/holidays.json", holidaysData, "Ferien"));
  $("btn-add-testimonial").addEventListener("click", () => { testimonialsData.push({ school: "KSH", role: "Schüler", quote: "" }); renderContentEditors(); });
  $("btn-save-testimonials").addEventListener("click", () => saveContentFile("config/testimonials.json", testimonialsData, "Stimmen"));
  $("btn-add-changelog").addEventListener("click", () => { changelogData.unshift({ version: "1.0.1", date: new Date().toISOString().slice(0, 10), badge: "Update", items: [""] }); renderContentEditors(); });
  $("btn-save-changelog").addEventListener("click", () => saveContentFile("config/changelog.json", changelogData, "Changelog"));
  $("btn-add-faq").addEventListener("click", () => { faqData.push({ question: "", answer: "" }); renderContentEditors(); });
  $("btn-save-faq").addEventListener("click", () => saveContentFile("config/faq.json", faqData, "FAQ"));
  $("btn-add-school").addEventListener("click", () => { schoolsData.push({ acronym: "", name: "", status: "supported" }); renderContentEditors(); });
  $("btn-save-schools").addEventListener("click", () => saveContentFile("config/schools.json", schoolsData, "Schulen"));
  $("btn-add-roadmap").addEventListener("click", () => { roadmapData.push({ title: "", detail: "", status: "planned" }); renderContentEditors(); });
  $("btn-save-roadmap").addEventListener("click", () => saveContentFile("config/roadmap.json", roadmapData, "Roadmap"));

  // TAB 4: Tickets (GitHub Issues)
  async function loadIssues() {
    const box = $("tickets-list");
    box.innerHTML = "<div class='admin-item-row'>Lade Tickets…</div>";
    try {
      const res = await ghFetch(`${REPO_API}/issues?state=${activeIssueState}&per_page=20`);
      if (!res.ok) throw new Error("GitHub Issues HTTP " + res.status);
      const issues = (await res.json()).filter((i) => !i.pull_request);
      box.innerHTML = "";
      if (!issues.length) {
        box.innerHTML = "<div class='admin-item-row'>Keine Tickets in dieser Ansicht.</div>";
        return;
      }
      issues.forEach((iss) => {
        const card = document.createElement("div");
        card.className = "admin-item-row";
        card.style.display = "grid";
        const head = document.createElement("div");
        head.style.cssText = "display:flex; justify-content:space-between; align-items:center; gap:8px;";
        const title = document.createElement("strong");
        title.textContent = `#${iss.number} ${iss.title}`;
        const stateBtn = document.createElement("button");
        stateBtn.className = "btn btn-secondary btn-sm";
        stateBtn.type = "button";
        stateBtn.textContent = iss.state === "open" ? "Schliessen" : "Wieder öffnen";
        stateBtn.addEventListener("click", async () => {
          await ghFetch(`${REPO_API}/issues/${iss.number}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ state: iss.state === "open" ? "closed" : "open" })
          });
          loadIssues();
        });
        head.appendChild(title);
        head.appendChild(stateBtn);

        const body = document.createElement("div");
        body.style.cssText = "font-size:0.84rem; color:var(--text-secondary); white-space:pre-wrap;";
        body.textContent = iss.body || "(Kein Text)";

        const replyRow = document.createElement("div");
        replyRow.className = "admin-row";
        const inp = document.createElement("input");
        inp.className = "admin-input";
        inp.style.flex = "1";
        inp.placeholder = "Antwort kommentieren…";
        const sendBtn = document.createElement("button");
        sendBtn.className = "btn btn-primary btn-sm";
        sendBtn.type = "button";
        sendBtn.textContent = "Senden";
        sendBtn.addEventListener("click", async () => {
          const txt = inp.value.trim();
          if (!txt) return;
          await ghFetch(`${REPO_API}/issues/${iss.number}/comments`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ body: txt })
          });
          inp.value = "";
          setStatus($("tickets-status"), `Antwort zu #${iss.number} gesendet.`, "ok");
        });
        replyRow.appendChild(inp);
        replyRow.appendChild(sendBtn);

        card.appendChild(head);
        card.appendChild(body);
        card.appendChild(replyRow);
        box.appendChild(card);
      });
    } catch (err) {
      box.innerHTML = "";
      setStatus($("tickets-status"), err.message, "err");
    }
  }
  document.querySelectorAll("[data-issue-state]").forEach((b) => b.addEventListener("click", () => {
    activeIssueState = b.getAttribute("data-issue-state");
    loadIssues();
  }));
  $("btn-reload-issues").addEventListener("click", loadIssues);

  // TAB 5: Marketing & QR
  function syncMarketingUrl() {
    const src = $("mkt-src").value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    $("mkt-url").value = src ? `https://www.mygymi.ch/?src=${src}` : "https://www.mygymi.ch/";
  }
  document.querySelectorAll("[data-src-preset]").forEach((b) => b.addEventListener("click", () => {
    $("mkt-src").value = b.getAttribute("data-src-preset");
    syncMarketingUrl();
  }));
  $("mkt-src").addEventListener("input", syncMarketingUrl);
  $("btn-copy-mkt").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("mkt-url").value);
      setStatus($("marketing-status"), "Kampagnen-Link kopiert.", "ok");
    } catch (_) {
      setStatus($("marketing-status"), "Bitte Link manuell kopieren.", "err");
    }
  });
  syncMarketingUrl();

  function renderAdminQR() {
    if (!(window.MyGymiQR && typeof window.MyGymiQR.renderCanvas === "function")) return;
    const canvas = $("qr-canvas");
    const img = new Image();
    img.onload = () => window.MyGymiQR.renderCanvas(canvas, APP_STORE_URL, { size: 1024, ecc: "H", logoImg: img });
    img.onerror = () => window.MyGymiQR.renderCanvas(canvas, APP_STORE_URL, { size: 1024, ecc: "H" });
    img.src = "../assets/images/mygymi-logo.png";
  }

  $("btn-download-qr").addEventListener("click", () => {
    renderAdminQR();
    const a = document.createElement("a");
    a.download = "mygymi-appstore-qr.png";
    a.href = $("qr-canvas").toDataURL("image/png");
    a.click();
  });

  $("btn-print-poster").addEventListener("click", () => {
    renderAdminQR();
    const qrData = $("qr-canvas").toDataURL("image/png");
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>MyGymi Poster</title><style>body{font-family:-apple-system,BlinkMacSystemFont,sans-serif;text-align:center;padding:48px;color:#070E1E}h1{font-size:46px;margin:16px 0 8px}p{font-size:22px;color:#334155;max-width:600px;margin:0 auto 28px}img.qr{width:360px;height:360px;border:1px solid #cbd5e1;border-radius:20px;padding:12px}.meta{margin-top:24px;font-size:18px;font-weight:600}</style></head><body><h1>MyGymi</h1><p>Stundenplan, Notenrechner, Ausfälle, Live-ÖV &amp; freie Schulzimmer fürs TAM Intranet (iOS).</p><img class="qr" src="${qrData}" alt="QR"><div class="meta">Kostenlos im App Store · www.mygymi.ch</div><script>window.onload=function(){window.print();}<\/script></body></html>`);
    win.document.close();
  });

  // TAB 6: Security & Backup
  async function loadTokenStatus() {
    try {
      const [userRes, repoRes] = await Promise.all([ghFetch("https://api.github.com/user"), ghFetch(REPO_API)]);
      const u = userRes.ok ? await userRes.json() : null;
      const r = repoRes.ok ? await repoRes.json() : null;
      const exp = repoRes.headers.get("github-authentication-token-expiration") || "kein Ablaufdatum";
      $("token-info").textContent = `Benutzer: ${u ? u.login : "?"} · Schreibrecht (push): ${r && r.permissions && r.permissions.push ? "Ja" : "Nein"} · Ablauf: ${exp}`;
    } catch (_) {
      $("token-info").textContent = "Token-Status konnte nicht abgefragt werden.";
    }
  }

  $("btn-change-pw").addEventListener("click", async () => {
    const p1 = $("new-pw").value;
    const p2 = $("new-pw2").value;
    if (p1.length < 6) return setStatus($("security-status"), "Mindestens 6 Zeichen erforderlich.", "err");
    if (p1 !== p2) return setStatus($("security-status"), "Passwörter stimmen nicht überein.", "err");
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(await encryptVault(sessionPat, p1)));
      $("new-pw").value = "";
      $("new-pw2").value = "";
      setStatus($("security-status"), "Admin-Passwort aktualisiert.", "ok");
    } catch (_) {
      setStatus($("security-status"), "Fehler beim Verschlüsseln.", "err");
    }
  });

  $("btn-backup-all").addEventListener("click", async () => {
    const files = ["config/broadcast.json", "config/broadcast_history.json", "config/site.json", "config/changelog.json", "config/faq.json", "config/schools.json", "config/roadmap.json"];
    const bundle = { exportedAt: new Date().toISOString(), files: {} };
    for (const f of files) {
      bundle.files[f] = (await readRepoJSON(f, null)).data;
    }
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `mygymi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setStatus($("security-status"), "Backup heruntergeladen.", "ok");
  });

  async function bootAdminData() {
    refreshOverview();
    const [b, h, s, c, f, sc, rm, hol, tes] = await Promise.all([
      readRepoJSON("config/broadcast.json", {}),
      readRepoJSON("config/broadcast_history.json", []),
      readRepoJSON("config/site.json", {}),
      readRepoJSON("config/changelog.json", []),
      readRepoJSON("config/faq.json", []),
      readRepoJSON("config/schools.json", []),
      readRepoJSON("config/roadmap.json", []),
      readRepoJSON("config/holidays.json", []),
      readRepoJSON("config/testimonials.json", [])
    ]);
    historyData = Array.isArray(h.data) ? h.data : [];
    siteConfig = s.data || {};
    changelogData = Array.isArray(c.data) ? c.data : [];
    faqData = Array.isArray(f.data) ? f.data : [];
    schoolsData = Array.isArray(sc.data) ? sc.data : [];
    roadmapData = Array.isArray(rm.data) ? rm.data : [];
    holidaysData = Array.isArray(hol.data) ? hol.data : [];
    testimonialsData = Array.isArray(tes.data) ? tes.data : [];

    applyBroadcastForm(b.data);
    renderHistoryList();
    renderContentEditors();
  }

  // Shared Admin Bridge for admin_pro.js
  window.MyGymiAdmin = {
    getPat: () => sessionPat,
    getPassword: () => sessionPassword,
    ghFetch: ghFetch,
    readRepoJSON: readRepoJSON,
    writeRepoJSON: writeRepoJSON,
    writeRepoBase64: writeRepoBase64,
    encryptWithPassword: encryptVault,
    decryptWithPassword: decryptVault,
    base64ToUtf8: base64ToUtf8,
    setStatus: setStatus,
    toast: showToast,
    setAutoLockMinutes: function (mins) {
      autoLockMinutes = Math.max(1, Math.min(120, Number(mins) || 15));
      resetAutoLock();
      showToast(`Auto-Lock auf ${autoLockMinutes} Min. gestellt.`, "ok");
    },
    extendAutoLock: function (extraSec) {
      autoLockSeconds += (Number(extraSec) || 900);
      showToast("Session um 15 Minuten verlängert.", "ok");
    },
    switchTab: switchAdminTab,
    lockNow: () => {
      setStatus(authStatus, "Admin-Bereich gesperrt.", "");
      showAuthMode(readVault() ? "unlock" : "setup");
    },
    audit: function (action) {
      try {
        const key = "mygymi_admin_audit_v1";
        const arr = JSON.parse(localStorage.getItem(key) || "[]");
        arr.unshift({ time: new Date().toLocaleString("de-CH"), action: action });
        localStorage.setItem(key, JSON.stringify(arr.slice(0, 50)));
      } catch (_) {}
    }
  };

  if (!(window.crypto && crypto.subtle)) {
    setStatus(authStatus, "WebCrypto wird in diesem Browser nicht unterstützt (HTTPS erforderlich).", "err");
  }
  showAuthMode(readVault() ? "unlock" : "setup");
})();
