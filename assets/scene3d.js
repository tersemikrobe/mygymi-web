import * as THREE from "./vendor/three.module.min.js";

const DEFAULT_CFG = {
  enabled: true,
  frameColor: "natural",
  lighting: "studio",
  scrollIntensity: 1.0,
  floatStrength: 1.0,
  floatingCards: true,
  allowDragOrbit: true,
  autoIdleSpin: true,
  mobileMode: "full",
  chapters: [
    {
      kicker: "MyGymi · iOS",
      title: "Dein Intranet.\nNeu gedacht.",
      body: "Das Schweizer TAM-/IN2-Intranet als native iPhone-App – gestochen scharf, sofort geladen und komplett lokal auf deinem Gerät.",
      screen: "01_start.png"
    },
    {
      kicker: "Noten & Pluspunkte",
      title: "Jeder Schnitt.\nAuf einen Blick.",
      body: "Schweizer Halbnoten-Rundung, doppelte Minuspunkte unter 4.0, automatische MU+BG-Kombination und der Was-wäre-wenn-Prüfungsrechner.",
      screen: "02_noten.png"
    },
    {
      kicker: "Stundenplan & Freie Zimmer",
      title: "Ausfall vor dem\nersten Klingeln.",
      body: "Tag- und Wochenplan mit Ausfällen, Zimmerwechseln und Live-Finder für freie Schulzimmer in jeder Freistunde.",
      screen: "03_stundenplan.png"
    },
    {
      kicker: "Live-ÖV, Legi & Absenzen",
      title: "Alles für den\nSchulweg dabei.",
      body: "SBB/ZVV-Abfahrten in Echtzeit, digitaler Schülerausweis per Wischgeste und fertige Entschuldigungs-PDFs direkt aus der App.",
      screen: "04_oev_pruefungen.png"
    },
    {
      kicker: "Privat & Lokal",
      title: "Kein eigener Server.\nNur dein iPhone.",
      body: "Login-Tokens liegen ausschliesslich im iOS-Keychain. Kostenlos im App Store für alle Zürcher TAM-/IN2-Kantonsschulen.",
      screen: "06_absenzen.png"
    }
  ]
};

const TITANIUM_FINISHES = {
  natural: { metal: 0xb9b4ab, back: 0x2a2927, rim: 0xd6d1c8 },
  black: { metal: 0x24262b, back: 0x131418, rim: 0x454850 },
  white: { metal: 0xe4e7ed, back: 0xd5dae2, rim: 0xffffff },
  blue: { metal: 0x2b3b54, back: 0x172133, rim: 0x6280ad }
};

const LIGHTING_PRESETS = {
  studio: { key: 0xffffff, fill: 0x60a5fa, rim: 0xbae6fd, bgGlow: "radial-gradient(ellipse 72% 58% at 64% 48%, rgba(56,189,248,0.16), transparent 72%)" },
  midnight: { key: 0xe0f2fe, fill: 0x2563eb, rim: 0x38bdf8, bgGlow: "radial-gradient(ellipse 72% 58% at 64% 48%, rgba(37,99,235,0.24), transparent 72%)" },
  gold: { key: 0xfff3db, fill: 0xf59e0b, rim: 0xfde68a, bgGlow: "radial-gradient(ellipse 72% 58% at 64% 48%, rgba(245,158,11,0.15), transparent 72%)" },
  ice: { key: 0xf0f9ff, fill: 0x38bdf8, rim: 0xffffff, bgGlow: "radial-gradient(ellipse 72% 58% at 64% 48%, rgba(125,211,252,0.22), transparent 72%)" }
};

const CARDS_SPEC = [
  { chapter: 1, title: "NOTEN & SCHNITT", main: "5.35", sub: "+4.5 Pluspunkte · MU+BG", accent: "#38BDF8", side: -1, y: 0.72, z: 0.55 },
  { chapter: 2, title: "AUSFALL-PUSH", main: "PH entfällt", sub: "10:15 – 11:00 · Gerade eben", accent: "#F87171", side: 1, y: 0.55, z: 0.62 },
  { chapter: 2, title: "FREIE ZIMMER", main: "C204 frei", sub: "Bis 11:35 · 14 Räume frei", accent: "#34D399", side: -1, y: -0.78, z: 0.48 },
  { chapter: 3, title: "DIGITALER LEGI", main: "Schülerausweis", sub: "QR-Code per Wischgeste", accent: "#A78BFA", side: -1, y: 0.65, z: 0.58 },
  { chapter: 3, title: "LIVE SBB / ZVV", main: "Tram 8 · in 3'", sub: "Zürich, Kantonsschule", accent: "#38BDF8", side: 1, y: -0.68, z: 0.54 }
];

function createRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function createScreenAlphaMap(w, h, radiusRatio) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = Math.round(512 * (h / w));
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#FFFFFF";
  const r = c.width * radiusRatio;
  ctx.beginPath();
  ctx.roundRect(0, 0, c.width, c.height, r);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createCardTexture(spec) {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 256;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 640, 256);
  grad.addColorStop(0, "rgba(18, 22, 34, 0.96)");
  grad.addColorStop(1, "rgba(10, 12, 20, 0.98)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(6, 6, 628, 244, 34);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Accent bar
  ctx.fillStyle = spec.accent;
  ctx.beginPath();
  ctx.roundRect(30, 38, 10, 180, 5);
  ctx.fill();

  ctx.fillStyle = spec.accent;
  ctx.font = "700 24px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(spec.title, 62, 72);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 54px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(spec.main, 62, 146);

  ctx.fillStyle = "rgba(226, 232, 240, 0.82)";
  ctx.font = "500 28px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(spec.sub, 62, 204);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildStudioEnv(renderer, preset) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x05070d);

  const addPanel = (w, h, color, pos, rot) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(m);
  };

  addPanel(16, 10, preset.key, [0, 9, 4], [Math.PI / 2, 0, 0]);
  addPanel(12, 16, preset.fill, [-10, 1, 5], [0, Math.PI / 2.4, 0]);
  addPanel(12, 16, preset.rim, [10, 2, -4], [0, -Math.PI / 1.8, 0]);
  addPanel(14, 8, 0xffffff, [0, -8, 6], [-Math.PI / 2.4, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function applyChapterContent(cfg) {
  const chapters = Array.isArray(cfg.chapters) && cfg.chapters.length ? cfg.chapters : DEFAULT_CFG.chapters;
  chapters.forEach((ch, idx) => {
    const el = document.querySelector(`.scrolly-chapter[data-chapter="${idx}"]`);
    if (!el) return;
    const kickerEl = el.querySelector(".chapter-kicker");
    const titleEl = el.querySelector(".chapter-title");
    const bodyEl = el.querySelector(".chapter-body");
    if (kickerEl && ch.kicker) kickerEl.textContent = ch.kicker;
    if (titleEl && ch.title && !(idx === 0 && window.__mygymiABActive)) {
      titleEl.innerHTML = "";
      String(ch.title).split("\n").forEach((line, li) => {
        if (li > 0) titleEl.appendChild(document.createElement("br"));
        titleEl.appendChild(document.createTextNode(line));
      });
    }
    if (bodyEl && ch.body) bodyEl.textContent = ch.body;
  });
}

async function init3DStage() {
  const canvas = document.getElementById("stage-3d-canvas");
  const track = document.getElementById("scrolly-3d-track");
  const sticky = document.getElementById("stage-3d-sticky");
  if (!canvas || !track || !sticky) return;

  let cfg = { ...DEFAULT_CFG };
  try {
    const bucket = Math.floor(Date.now() / 60000);
    const res = await fetch(`config/scene3d.json?t=${bucket}`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      if (json && typeof json === "object") cfg = { ...DEFAULT_CFG, ...json };
    }
  } catch (_) {}

  applyChapterContent(cfg);

  const isMobile = window.innerWidth < 860;
  if (cfg.enabled === false) {
    canvas.style.display = "none";
    const fb = document.getElementById("stage-3d-fallback");
    if (fb) fb.hidden = false;
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
  } catch (_) {
    canvas.style.display = "none";
    const fb = document.getElementById("stage-3d-fallback");
    if (fb) fb.hidden = false;
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const lightPreset = LIGHTING_PRESETS[cfg.lighting] || LIGHTING_PRESETS.studio;
  scene.environment = buildStudioEnv(renderer, lightPreset);

  const glowEl = document.getElementById("stage-3d-glow");
  if (glowEl) glowEl.style.background = lightPreset.bgGlow;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, isMobile ? 9.4 : 7.6);

  // Studio lights
  const amb = new THREE.AmbientLight(0xffffff, 0.55);
  scene.add(amb);
  const keyLight = new THREE.DirectionalLight(lightPreset.key, 2.2);
  keyLight.position.set(4.5, 6, 6);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(lightPreset.fill, 1.3);
  fillLight.position.set(-5.5, 1.5, 4);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(lightPreset.rim, 1.7);
  rimLight.position.set(3, -2, -5.5);
  scene.add(rimLight);

  // Build Titanium iPhone 16 Pro
  const phoneGroup = new THREE.Group();
  scene.add(phoneGroup);

  const phoneW = 1.98;
  const phoneH = 4.18;
  const phoneD = 0.21;
  const finish = TITANIUM_FINISHES[cfg.frameColor] || TITANIUM_FINISHES.natural;

  const chassisShape = createRoundedRectShape(phoneW, phoneH, 0.30);
  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: phoneD,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025
  });
  chassisGeo.center();

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: finish.metal,
    metalness: 0.9,
    roughness: 0.24,
    clearcoat: 0.35,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.5
  });
  const chassisMesh = new THREE.Mesh(chassisGeo, titaniumMat);
  phoneGroup.add(chassisMesh);

  // Physical side buttons
  const addSideBtn = (x, y, h) => {
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.035, h, 0.065), titaniumMat);
    btn.position.set(x, y, 0);
    phoneGroup.add(btn);
  };
  addSideBtn(phoneW / 2 + 0.025, 0.55, 0.44);
  addSideBtn(-phoneW / 2 - 0.025, 0.95, 0.16);
  addSideBtn(-phoneW / 2 - 0.025, 0.56, 0.30);
  addSideBtn(-phoneW / 2 - 0.025, 0.14, 0.30);

  // Front glass bezel
  const bezelGeo = new THREE.ShapeGeometry(createRoundedRectShape(phoneW - 0.04, phoneH - 0.04, 0.28), 24);
  const bezelMat = new THREE.MeshPhysicalMaterial({
    color: 0x050608,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05
  });
  const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
  bezelMesh.position.z = phoneD / 2 + 0.026;
  phoneGroup.add(bezelMesh);

  // Dual screen planes for smooth crossfading across 6 real app screenshots
  const scrW = phoneW - 0.12;
  const scrH = phoneH - 0.12;
  const alphaMap = createScreenAlphaMap(scrW, scrH, 0.13);
  const texLoader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const screenNames = [
    "01_start.png",
    "02_noten.png",
    "03_stundenplan.png",
    "04_oev_pruefungen.png",
    "05_freie_zimmer.png",
    "06_absenzen.png"
  ];
  const textures = {};
  screenNames.forEach((name) => {
    const t = texLoader.load(`assets/images/screens/${name}`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    textures[name] = t;
  });

  const scrGeo = new THREE.PlaneGeometry(scrW, scrH);
  const scrMatA = new THREE.MeshBasicMaterial({
    map: textures["01_start.png"],
    alphaMap,
    transparent: true,
    opacity: 1
  });
  const scrMatB = new THREE.MeshBasicMaterial({
    map: textures["02_noten.png"],
    alphaMap,
    transparent: true,
    opacity: 0
  });
  const scrMeshA = new THREE.Mesh(scrGeo, scrMatA);
  const scrMeshB = new THREE.Mesh(scrGeo, scrMatB);
  scrMeshA.position.z = phoneD / 2 + 0.028;
  scrMeshB.position.z = phoneD / 2 + 0.029;
  phoneGroup.add(scrMeshA, scrMeshB);

  // Dynamic Island pill
  const diGeo = new THREE.ShapeGeometry(createRoundedRectShape(0.46, 0.115, 0.055), 12);
  const diMesh = new THREE.Mesh(diGeo, new THREE.MeshBasicMaterial({ color: 0x040507 }));
  diMesh.position.set(0, scrH / 2 - 0.15, phoneD / 2 + 0.031);
  phoneGroup.add(diMesh);

  // Back satin glass + triple camera bump (visible on 360° spin & chapter 4)
  const backMat = new THREE.MeshPhysicalMaterial({
    color: finish.back,
    metalness: 0.25,
    roughness: 0.42,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2
  });
  const backMesh = new THREE.Mesh(bezelGeo, backMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -phoneD / 2 - 0.026;
  phoneGroup.add(backMesh);

  const bumpShape = createRoundedRectShape(0.78, 0.78, 0.18);
  const bumpGeo = new THREE.ExtrudeGeometry(bumpShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.015,
    bevelThickness: 0.015
  });
  const bumpMesh = new THREE.Mesh(bumpGeo, backMat);
  bumpMesh.rotation.y = Math.PI;
  bumpMesh.position.set(phoneW / 2 - 0.50, phoneH / 2 - 0.52, -phoneD / 2 - 0.02);
  phoneGroup.add(bumpMesh);

  const lensRingMat = titaniumMat;
  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x050914,
    metalness: 0.85,
    roughness: 0.05,
    clearcoat: 1.0
  });
  const lensOffsets = [
    [0.16, 0.16],
    [0.16, -0.16],
    [-0.16, 0.0]
  ];
  lensOffsets.forEach(([lx, ly]) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.06, 28), lensRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(phoneW / 2 - 0.50 + lx, phoneH / 2 - 0.52 + ly, -phoneD / 2 - 0.075);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.065, 24), lensGlassMat);
    glass.rotation.x = Math.PI / 2;
    glass.position.copy(ring.position);
    phoneGroup.add(ring, glass);
  });

  // Floating 3D Feature Cards
  const cardsGroup = new THREE.Group();
  scene.add(cardsGroup);
  const cardMeshes = [];
  if (cfg.floatingCards !== false && !(isMobile && cfg.mobileMode === "light")) {
    const cardShape = createRoundedRectShape(1.52, 0.61, 0.09);
    const cardSlabGeo = new THREE.ExtrudeGeometry(cardShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.01,
      bevelThickness: 0.01
    });
    cardSlabGeo.center();
    const cardEdgeMat = new THREE.MeshPhysicalMaterial({
      color: 0x161c2c,
      metalness: 0.6,
      roughness: 0.25,
      clearcoat: 0.8
    });
    const cardFaceGeo = new THREE.PlaneGeometry(1.50, 0.59);

    CARDS_SPEC.forEach((spec) => {
      const grp = new THREE.Group();
      const slab = new THREE.Mesh(cardSlabGeo, cardEdgeMat);
      const faceMat = new THREE.MeshBasicMaterial({
        map: createCardTexture(spec),
        transparent: true,
        opacity: 0.98
      });
      const face = new THREE.Mesh(cardFaceGeo, faceMat);
      face.position.z = 0.027;
      grp.add(slab, face);
      grp.scale.setScalar(0.001);
      grp.visible = false;
      cardsGroup.add(grp);
      cardMeshes.push({ grp, spec });
    });
  }

  // Finish switcher UI
  document.querySelectorAll("[data-finish]").forEach((btn) => {
    const key = btn.getAttribute("data-finish");
    if (key === (cfg.frameColor || "natural")) btn.classList.add("is-active");
    btn.addEventListener("click", () => {
      const f = TITANIUM_FINISHES[key];
      if (!f) return;
      titaniumMat.color.setHex(f.metal);
      backMat.color.setHex(f.back);
      document.querySelectorAll("[data-finish]").forEach((b) => b.classList.toggle("is-active", b === btn));
    });
  });

  // Chapter navigation dots
  const chapterEls = Array.from(document.querySelectorAll(".scrolly-chapter"));
  const dotEls = Array.from(document.querySelectorAll("[data-chapter-dot]"));
  dotEls.forEach((dot, idx) => {
    dot.addEventListener("click", () => {
      const trackTop = track.offsetTop;
      const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
      const targetP = idx / 4;
      window.scrollTo({ top: trackTop + maxScroll * targetP, behavior: "smooth" });
    });
  });

  // Pointer 360° drag orbit + subtle mouse parallax
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let targetUserYaw = 0;
  let targetUserPitch = 0;
  let userYaw = 0;
  let userPitch = 0;
  let pointerNX = 0;
  let pointerNY = 0;

  if (cfg.allowDragOrbit !== false) {
    canvas.addEventListener("pointerdown", (e) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        targetUserYaw += dx * 0.0085;
        targetUserPitch = Math.max(-0.65, Math.min(0.65, targetUserPitch + dy * 0.006));
      } else if (!isMobile) {
        pointerNX = (e.clientX / window.innerWidth - 0.5) * 2;
        pointerNY = (e.clientY / window.innerHeight - 0.5) * 2;
      }
    });
    const endDrag = () => { isDragging = false; };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
  }

  function resize() {
    const w = sticky.clientWidth || window.innerWidth;
    const h = sticky.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  // Scroll keyframes: [posX, posY, posZ, rotX, rotY, rotZ, scale, screenKey]
  const chapScreens = (cfg.chapters || DEFAULT_CFG.chapters).map((c) => c.screen || "01_start.png");
  const getKeyframes = () => {
    const mob = window.innerWidth < 860;
    const si = Number(cfg.scrollIntensity ?? 1.0);
    if (mob) {
      return [
        { px: 0.0, py: -1.16, pz: 0.0, rx: 0.06, ry: -0.22 * si, rz: 0.03, sc: 0.72, scr: chapScreens[0] || "01_start.png" },
        { px: 0.0, py: -1.02, pz: 0.30, rx: 0.02, ry: 0.22 * si, rz: -0.02, sc: 0.78, scr: chapScreens[1] || "02_noten.png" },
        { px: 0.0, py: -1.02, pz: 0.35, rx: -0.04, ry: -0.24 * si, rz: 0.02, sc: 0.80, scr: chapScreens[2] || "03_stundenplan.png" },
        { px: 0.0, py: -1.02, pz: 0.25, rx: 0.05, ry: 0.26 * si, rz: -0.03, sc: 0.78, scr: chapScreens[3] || "04_oev_pruefungen.png" },
        { px: 0.0, py: -1.02, pz: 0.05, rx: 0.08, ry: Math.PI * 0.88 * si, rz: 0.02, sc: 0.76, scr: chapScreens[4] || "06_absenzen.png" }
      ];
    }
    return [
      { px: 1.15, py: 0.0, pz: 0.0, rx: 0.06, ry: -0.34 * si, rz: 0.04, sc: 0.89, scr: chapScreens[0] || "01_start.png" },
      { px: -1.08, py: 0.04, pz: 0.65, rx: -0.03, ry: 0.36 * si, rz: -0.03, sc: 1.04, scr: chapScreens[1] || "02_noten.png" },
      { px: 1.06, py: -0.02, pz: 0.78, rx: 0.04, ry: -0.38 * si, rz: 0.03, sc: 1.08, scr: chapScreens[2] || "03_stundenplan.png" },
      { px: -1.02, py: 0.02, pz: 0.60, rx: -0.06, ry: 0.34 * si, rz: -0.04, sc: 1.02, scr: chapScreens[3] || "04_oev_pruefungen.png" },
      { px: 0.90, py: 0.0, pz: 0.16, rx: 0.08, ry: Math.PI * 0.86 * si, rz: 0.03, sc: 0.94, scr: chapScreens[4] || "06_absenzen.png" }
    ];
  };

  let smoothProgress = 0;
  let activeScreenA = "01_start.png";
  let activeScreenB = "02_noten.png";
  const clock = new THREE.Clock();

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    const rect = track.getBoundingClientRect();
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    const rawProgress = Math.max(0, Math.min(1, -rect.top / maxScroll));
    smoothProgress = lerp(smoothProgress, rawProgress, 0.085);

    const kfs = getKeyframes();
    const segFloat = smoothProgress * (kfs.length - 1);
    const idx0 = Math.min(kfs.length - 1, Math.floor(segFloat));
    const idx1 = Math.min(kfs.length - 1, idx0 + 1);
    const localT = segFloat - idx0;
    const easedT = localT * localT * (3 - 2 * localT);

    const k0 = kfs[idx0];
    const k1 = kfs[idx1];

    // Crossfade screen textures cleanly
    if (activeScreenA !== k0.scr && textures[k0.scr]) {
      activeScreenA = k0.scr;
      scrMatA.map = textures[k0.scr];
      scrMatA.needsUpdate = true;
    }
    if (activeScreenB !== k1.scr && textures[k1.scr]) {
      activeScreenB = k1.scr;
      scrMatB.map = textures[k1.scr];
      scrMatB.needsUpdate = true;
    }
    scrMatA.opacity = idx0 === idx1 ? 1 : 1 - easedT;
    scrMatB.opacity = idx0 === idx1 ? 0 : easedT;

    // Smooth user orbit + subtle idle float
    userYaw = lerp(userYaw, targetUserYaw, 0.08);
    userPitch = lerp(userPitch, targetUserPitch, 0.08);
    const floatMult = Number(cfg.floatStrength ?? 1.0);
    const idleFloatY = Math.sin(t * 1.15) * 0.06 * floatMult;
    const idleSpinY = cfg.autoIdleSpin !== false ? Math.sin(t * 0.65) * 0.055 * floatMult : 0;

    phoneGroup.position.set(
      lerp(k0.px, k1.px, easedT),
      lerp(k0.py, k1.py, easedT) + idleFloatY,
      lerp(k0.pz, k1.pz, easedT)
    );
    phoneGroup.rotation.set(
      lerp(k0.rx, k1.rx, easedT) + userPitch + pointerNY * 0.05,
      lerp(k0.ry, k1.ry, easedT) + userYaw + idleSpinY + pointerNX * 0.08,
      lerp(k0.rz, k1.rz, easedT)
    );
    const sc = lerp(k0.sc, k1.sc, easedT);
    phoneGroup.scale.setScalar(sc);

    // Update chapter overlays & dots
    const nearestChapter = Math.round(segFloat);
    chapterEls.forEach((el, ci) => {
      const dist = Math.abs(segFloat - ci);
      const isActive = dist < 0.48;
      el.classList.toggle("is-active", isActive);
    });
    dotEls.forEach((dot, ci) => {
      dot.classList.toggle("is-active", ci === nearestChapter);
    });

    const scrollCue = document.getElementById("scroll-3d-cue");
    if (scrollCue) scrollCue.style.opacity = String(Math.max(0, 1 - rawProgress * 7));

    // Animate 3D floating cards around the phone
    cardMeshes.forEach(({ grp, spec }, ci) => {
      const dist = Math.abs(segFloat - spec.chapter);
      const vis = Math.max(0, 1 - dist / 0.62);
      if (vis <= 0.02) {
        grp.visible = false;
        return;
      }
      grp.visible = true;
      const easedVis = vis * vis * (3 - 2 * vis);
      const xOff = spec.side * (window.innerWidth < 860 ? 0.92 : 1.38);
      grp.position.set(
        phoneGroup.position.x + xOff,
        phoneGroup.position.y + spec.y + Math.sin(t * 1.4 + ci * 1.7) * 0.045 * floatMult,
        phoneGroup.position.z + spec.z + easedVis * 0.25
      );
      grp.rotation.set(
        0.04 * Math.sin(t + ci),
        -spec.side * 0.16 + pointerNX * 0.06,
        spec.side * 0.02
      );
      grp.scale.setScalar(0.55 + 0.45 * easedVis);
    });

    renderer.render(scene, camera);
  }

  animate();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init3DStage);
} else {
  init3DStage();
}
