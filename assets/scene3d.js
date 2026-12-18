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
  initFullPage3D(cfg);
}

function initFullPage3D(cfg) {
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (cfg.fullPage3D === false || reducedMotion) return;

  // 1. Tag dynamic & static cards for spatial 3D depth + hover tilt
  const bindTilt3D = (card) => {
    if (!card || card.dataset.tiltBound === "1") return;
    card.dataset.tiltBound = "1";
    card.classList.add("card-3d-spatial");
    if (window.innerWidth < 860) return;

    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / Math.max(1, r.width);
      const py = (e.clientY - r.top) / Math.max(1, r.height);
      const nx = px - 0.5;
      const ny = py - 0.5;
      card.dataset.tiltHover = "1";
      card.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
      card.style.transform = `perspective(1050px) translate3d(0, -4px, 18px) rotateY(${(nx * 14).toFixed(2)}deg) rotateX(${(-ny * 13).toFixed(2)}deg) scale(1.03)`;
    });
    card.addEventListener("pointerleave", () => {
      delete card.dataset.tiltHover;
      updateDepth();
    });
  };

  let depthEls = [];
  let depthCards = [];
  const refreshDepthTargets = () => {
    const dynamicSelectors = [
      "#schools-grid .school-pill-card",
      "#roadmap-grid .legal-card",
      "#testimonials-grid .legal-card",
      ".spec-list .spec-row",
      ".download-grid .download-card"
    ];
    dynamicSelectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el, idx) => {
        el.classList.add("card-3d-spatial");
        el.setAttribute("data-depth-3d-card", "");
        el.setAttribute("data-tilt-3d", "");
        el.dataset.stagger = String(idx % 6);
        bindTilt3D(el);
      });
    });
    document.querySelectorAll("[data-tilt-3d]").forEach(bindTilt3D);
    depthEls = Array.from(document.querySelectorAll("[data-depth-3d]"));
    depthCards = Array.from(document.querySelectorAll("[data-depth-3d-card]"));
  };

  refreshDepthTargets();
  ["schools-grid", "roadmap-grid", "testimonials-grid"].forEach((id) => {
    const container = document.getElementById(id);
    if (!container || typeof MutationObserver === "undefined") return;
    const obs = new MutationObserver(() => {
      refreshDepthTargets();
      updateDepth();
    });
    obs.observe(container, { childList: true });
  });

  let ticking = false;
  function updateDepth() {
    ticking = false;
    const vh = window.innerHeight || 900;
    const isMob = window.innerWidth < 860;

    depthEls.forEach((el) => {
      if (el.dataset.tiltHover === "1") return;
      const r = el.getBoundingClientRect();
      const center = r.top + r.height * 0.5;
      const norm = (center - vh * 0.52) / (vh * 0.72);
      const clamped = Math.max(-1, Math.min(1, norm));
      const absN = Math.abs(clamped);
      const ty = clamped > 0 ? clamped * (isMob ? 26 : 48) : clamped * 16;
      const tz = -absN * (isMob ? 42 : 92);
      const rx = clamped * (isMob ? -4.5 : -9.5);
      const sc = 1 - absN * (isMob ? 0.04 : 0.08);
      el.style.transform = `perspective(1200px) translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      el.style.opacity = String(Math.max(0.45, 1 - absN * 0.42));
    });

    depthCards.forEach((card) => {
      if (card.dataset.tiltHover === "1") return;
      const r = card.getBoundingClientRect();
      const center = r.top + r.height * 0.5;
      const stag = Number(card.dataset.stagger || 0);
      const norm = (center - vh * 0.54) / (vh * 0.70);
      const clamped = Math.max(-1, Math.min(1, norm));
      const absN = Math.abs(clamped);
      const sideDir = stag % 2 === 0 ? 1 : -1;
      const ty = clamped * (isMob ? 18 : 34) + absN * stag * 2.5;
      const tz = -absN * (isMob ? 36 : 86);
      const rx = clamped * (isMob ? -7 : -15);
      const ry = absN * sideDir * (isMob ? 4 : 9);
      const sc = 1 - absN * (isMob ? 0.045 : 0.085);
      card.style.transform = `perspective(1100px) translate3d(0, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      card.style.opacity = String(Math.max(0.48, 1 - absN * 0.36));
    });
  }

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateDepth);
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    refreshDepthTargets();
    onScroll();
  }, { passive: true });
  updateDepth();

  // Gentle ambient 3D levitation on visible testimonial cards when idle
  const testiGrid = document.getElementById("testimonials-grid");
  if (testiGrid) {
    let floatT = 0;
    const floatLoop = () => {
      requestAnimationFrame(floatLoop);
      const tr = testiGrid.getBoundingClientRect();
      if (tr.bottom < -60 || tr.top > window.innerHeight + 60) return;
      floatT += 0.025;
      const cards = testiGrid.querySelectorAll(".legal-card");
      cards.forEach((c, idx) => {
        if (c.dataset.tiltHover === "1") return;
        const fy = Math.sin(floatT + idx * 1.4) * 5;
        const fry = Math.cos(floatT * 0.8 + idx) * 2.4;
        c.style.transform = `perspective(1100px) translate3d(0, ${fy.toFixed(1)}px, 12px) rotateY(${fry.toFixed(2)}deg)`;
      });
    };
    floatLoop();
  }

  // 2. 3D Cover-Flow screenshot carousel
  const gallery = document.getElementById("screen-gallery");
  if (gallery) {
    const cards = Array.from(gallery.querySelectorAll(".screen-card"));
    if (cards.length >= 3) {
      gallery.classList.add("is-coverflow");
      let activeIdx = 0;
      const layoutCoverFlow = () => {
        const isMob = window.innerWidth < 860;
        const stepX = isMob ? 132 : 208;
        cards.forEach((card, i) => {
          const offset = i - activeIdx;
          const abs = Math.abs(offset);
          const x = offset * stepX;
          const z = abs === 0 ? 110 : -abs * (isMob ? 72 : 108);
          const ry = Math.max(-56, Math.min(56, -offset * 30));
          const sc = abs === 0 ? 1.07 : Math.max(0.70, 1 - abs * 0.13);
          card.style.transform = `translate3d(${x}px, 0, ${z}px) rotateY(${ry}deg) scale(${sc})`;
          card.style.zIndex = String(20 - abs);
          card.style.opacity = abs > 3 ? "0" : String(Math.max(0.32, 1 - abs * 0.24));
          card.style.pointerEvents = abs > 3 ? "none" : "auto";
        });
      };
      cards.forEach((card, i) => {
        card.addEventListener("click", (e) => {
          if (i !== activeIdx) {
            e.stopImmediatePropagation();
            e.preventDefault();
            activeIdx = i;
            layoutCoverFlow();
          }
        }, true);
      });
      const prev = document.getElementById("gallery-prev");
      const next = document.getElementById("gallery-next");
      if (prev) prev.addEventListener("click", () => { activeIdx = (activeIdx - 1 + cards.length) % cards.length; layoutCoverFlow(); });
      if (next) next.addEventListener("click", () => { activeIdx = (activeIdx + 1) % cards.length; layoutCoverFlow(); });
      window.addEventListener("resize", layoutCoverFlow);
      layoutCoverFlow();
    }
  }

  // 3. Embedded WebGL Stage 2: 3D Orbital Ring of Zurich Kantonsschulen
  initSchools3DOrbit(cfg);

  // 4. Embedded WebGL Stage 3: 3D Direct-Connection Architecture
  initArchitecture3D(cfg);

  // 5. Embedded WebGL Stage 4: Download Finale (Floating Glass Emblem + Titanium Orbit Rings)
  const fCanvas = document.getElementById("finale-3d-canvas");
  if (fCanvas) {
    let fRenderer;
    try {
      fRenderer = new THREE.WebGLRenderer({ canvas: fCanvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch (_) {
      return;
    }
    fRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    fRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    fRenderer.toneMappingExposure = 1.2;

    const fScene = new THREE.Scene();
    fScene.environment = buildStudioEnv(fRenderer, LIGHTING_PRESETS[cfg.lighting] || LIGHTING_PRESETS.studio);
    const fCam = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    fCam.position.set(0, 0, 5.4);

    fScene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const fk = new THREE.DirectionalLight(0xffffff, 2.1);
    fk.position.set(3, 5, 5);
    fScene.add(fk);
    const fr = new THREE.DirectionalLight(0x38bdf8, 1.8);
    fr.position.set(-4, -2, 3);
    fScene.add(fr);

    const emblem = new THREE.Group();
    fScene.add(emblem);

    const slabGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(1.38, 1.38, 0.30), {
      depth: 0.22,
      bevelEnabled: true,
      bevelSegments: 5,
      bevelSize: 0.04,
      bevelThickness: 0.04
    });
    slabGeo.center();
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e3a8a,
      metalness: 0.35,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06
    });
    emblem.add(new THREE.Mesh(slabGeo, glassMat));

    const logoTex = new THREE.TextureLoader().load("assets/images/mygymi-logo.png");
    logoTex.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshBasicMaterial({
      map: logoTex,
      alphaMap: createScreenAlphaMap(1.3, 1.3, 0.22),
      transparent: true
    });
    const faceGeo = new THREE.PlaneGeometry(1.32, 1.32);
    const front = new THREE.Mesh(faceGeo, faceMat);
    front.position.z = 0.155;
    const back = new THREE.Mesh(faceGeo, faceMat);
    back.rotation.y = Math.PI;
    back.position.z = -0.155;
    emblem.add(front, back);

    const ringMat = new THREE.MeshPhysicalMaterial({
      color: (TITANIUM_FINISHES[cfg.frameColor] || TITANIUM_FINISHES.natural).metal,
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.5
    });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.022, 16, 90), ringMat);
    ring1.rotation.set(0.95, 0.3, 0);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.014, 14, 90), ringMat);
    ring2.rotation.set(-0.75, 0.6, 0.4);
    emblem.add(ring1, ring2);

    const fResize = () => {
      const wrap = fCanvas.parentElement;
      const w = (wrap && wrap.clientWidth) || window.innerWidth;
      const h = (wrap && wrap.clientHeight) || 260;
      fRenderer.setSize(w, h, false);
      fCam.aspect = w / Math.max(1, h);
      fCam.updateProjectionMatrix();
    };
    fResize();
    window.addEventListener("resize", fResize);

    const fClock = new THREE.Clock();
    function fAnimate() {
      requestAnimationFrame(fAnimate);
      const r = fCanvas.getBoundingClientRect();
      if (r.bottom < -120 || r.top > window.innerHeight + 120) return;
      const t = fClock.getElapsedTime();
      emblem.rotation.y = t * 0.45;
      emblem.rotation.x = Math.sin(t * 0.7) * 0.14;
      emblem.position.y = Math.sin(t * 1.3) * 0.07;
      ring1.rotation.z = t * 0.35;
      ring2.rotation.z = -t * 0.25;
      fRenderer.render(fScene, fCam);
    }
    fAnimate();
  }
}

const FALLBACK_SCHOOLS = [
  { acronym: "KSH", name: "Kantonsschule Hottingen", status: "tested" },
  { acronym: "KZO", name: "Kantonsschule Zürcher Oberland", status: "supported" },
  { acronym: "RG", name: "Realgymnasium Rämibühl", status: "supported" },
  { acronym: "MNG", name: "Mathematisch-Naturwissenschaftliches Gymnasium", status: "supported" },
  { acronym: "LG", name: "Literargymnasium Rämibühl", status: "supported" },
  { acronym: "KUE", name: "Kantonsschule Enge", status: "supported" },
  { acronym: "KSL", name: "Kantonsschule Limmattal", status: "supported" },
  { acronym: "KWI", name: "Kantonsschule Wiedikon", status: "supported" },
  { acronym: "KME", name: "Kantonsschule Hohe Promenade", status: "supported" },
  { acronym: "KNW", name: "Kantonsschule Zürich Nord", status: "supported" },
  { acronym: "KBU", name: "Kantonsschule Bülach", status: "supported" },
  { acronym: "KST", name: "Kantonsschule Stadelhofen", status: "supported" }
];

function createSchoolBadgeTexture(school) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 300;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 512, 300);
  grad.addColorStop(0, "#0F1D3B");
  grad.addColorStop(1, "#070D1D");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(10, 10, 492, 280, 34);
  ctx.fill();

  const isTested = school.status === "tested";
  ctx.strokeStyle = isTested ? "rgba(52, 211, 153, 0.72)" : "rgba(56, 189, 248, 0.55)";
  ctx.lineWidth = 4;
  ctx.stroke();

  // LED indicator dot
  ctx.fillStyle = isTested ? "#34D399" : "#38BDF8";
  ctx.beginPath();
  ctx.arc(444, 62, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F4F7FF";
  ctx.font = "700 84px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(school.acronym || "GYM", 44, 128);

  ctx.fillStyle = isTested ? "#34D399" : "#60A5FA";
  ctx.font = "600 22px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(isTested ? "VERIFIZIERT" : "TAM / IN2", 44, 174);

  ctx.fillStyle = "rgba(218, 228, 250, 0.84)";
  ctx.font = "500 26px -apple-system, BlinkMacSystemFont, sans-serif";
  const label = String(school.name || "").replace("Kantonsschule ", "Kanti ");
  ctx.fillText(label.slice(0, 28), 44, 236);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

async function initSchools3DOrbit(cfg) {
  const canvas = document.getElementById("schools-3d-canvas");
  if (!canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (_) {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.environment = buildStudioEnv(renderer, LIGHTING_PRESETS[cfg.lighting] || LIGHTING_PRESETS.studio);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.set(0, 1.15, 7.2);
  camera.lookAt(0, -0.05, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(4, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x38bdf8, 1.7);
  rim.position.set(-5, 2, -4);
  scene.add(rim);

  let schools = FALLBACK_SCHOOLS;
  try {
    const res = await fetch(`/config/schools.json?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length) schools = data.slice(0, 14);
    }
  } catch (_) {}

  const orbitRoot = new THREE.Group();
  scene.add(orbitRoot);

  // Central Titanium Gyroscope + Core
  const metalCol = (TITANIUM_FINISHES[cfg.frameColor] || TITANIUM_FINISHES.natural).metal;
  const ringMat = new THREE.MeshPhysicalMaterial({ color: metalCol, metalness: 0.92, roughness: 0.22, clearcoat: 0.6 });
  const gyroOuter = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.024, 16, 110), ringMat);
  gyroOuter.rotation.x = Math.PI / 2;
  orbitRoot.add(gyroOuter);

  const gyroInner = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.028, 16, 80), ringMat);
  gyroInner.rotation.set(0.7, 0.4, 0);
  orbitRoot.add(gyroInner);

  const coreMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.46, 2),
    new THREE.MeshPhysicalMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.15,
      clearcoat: 1.0
    })
  );
  orbitRoot.add(coreMesh);

  // 3D Extruded School Badges arranged in orbital ring
  const badgeShape = createRoundedRectShape(1.16, 0.68, 0.09);
  const badgeGeo = new THREE.ExtrudeGeometry(badgeShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.015,
    bevelThickness: 0.015
  });
  badgeGeo.center();
  const slabMat = new THREE.MeshPhysicalMaterial({ color: 0x18233a, metalness: 0.72, roughness: 0.25, clearcoat: 0.8 });
  const faceGeo = new THREE.PlaneGeometry(1.13, 0.65);

  const radius = 2.75;
  const badges = [];
  schools.forEach((s, idx) => {
    const angle = (idx / schools.length) * Math.PI * 2;
    const holder = new THREE.Group();
    const slab = new THREE.Mesh(badgeGeo, slabMat);
    const tex = createSchoolBadgeTexture(s);
    const faceFront = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    faceFront.position.z = 0.042;
    const faceBack = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    faceBack.rotation.y = Math.PI;
    faceBack.position.z = -0.042;
    holder.add(slab, faceFront, faceBack);
    holder.position.set(Math.cos(angle) * radius, Math.sin(angle * 2) * 0.22, Math.sin(angle) * radius);
    orbitRoot.add(holder);
    badges.push({ holder, angle });
  });

  // Pointer drag spin with smooth inertia
  let dragging = false;
  let lastX = 0;
  let spinVel = 0.0045;
  let rotY = 0.25;
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    spinVel = dx * 0.0045;
    rotY += dx * 0.008;
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  const resize = () => {
    const wrap = canvas.parentElement;
    const w = (wrap && wrap.clientWidth) || window.innerWidth;
    const h = (wrap && wrap.clientHeight) || 340;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const r = canvas.getBoundingClientRect();
    if (r.bottom < -120 || r.top > window.innerHeight + 120) return;
    const t = clock.getElapsedTime();
    if (!dragging) {
      spinVel += (0.0042 - spinVel) * 0.04;
      rotY += spinVel;
    }
    orbitRoot.rotation.y = rotY;
    orbitRoot.rotation.x = Math.sin(t * 0.45) * 0.07;
    gyroInner.rotation.y = -t * 0.8;
    gyroInner.rotation.z = t * 0.4;
    coreMesh.rotation.y = t * 0.6;
    badges.forEach(({ holder }, idx) => {
      holder.lookAt(camera.position);
      holder.position.y += Math.sin(t * 1.4 + idx) * 0.0012;
    });
    renderer.render(scene, camera);
  }
  animate();
}

function createArchNodeTexture(title, sub, accentHex) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 280;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 512, 280);
  grad.addColorStop(0, "#102042");
  grad.addColorStop(1, "#070E1E");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(12, 12, 488, 256, 36);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(54, 62, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F4F7FF";
  ctx.font = "700 48px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(title, 44, 140);

  ctx.fillStyle = "#A9BCE0";
  ctx.font = "500 26px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(sub, 44, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function initArchitecture3D(cfg) {
  const canvas = document.getElementById("arch-3d-canvas");
  if (!canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (_) {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.environment = buildStudioEnv(renderer, LIGHTING_PRESETS[cfg.lighting] || LIGHTING_PRESETS.studio);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 0.35, 6.4);

  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(4, 6, 5);
  scene.add(key);
  const accentL = new THREE.DirectionalLight(0x38bdf8, 1.6);
  accentL.position.set(-4, -2, 3);
  scene.add(accentL);

  const root = new THREE.Group();
  scene.add(root);

  const makeNode = (pos, title, sub, accentHex) => {
    const grp = new THREE.Group();
    const shape = createRoundedRectShape(1.56, 0.86, 0.11);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.02,
      bevelThickness: 0.02
    });
    geo.center();
    const slabMat = new THREE.MeshPhysicalMaterial({ color: 0x16223b, metalness: 0.78, roughness: 0.22, clearcoat: 0.9 });
    grp.add(new THREE.Mesh(geo, slabMat));
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 0.82),
      new THREE.MeshBasicMaterial({ map: createArchNodeTexture(title, sub, accentHex), transparent: true })
    );
    face.position.z = 0.062;
    grp.add(face);
    grp.position.copy(pos);
    root.add(grp);
    return grp;
  };

  const pPhone = new THREE.Vector3(-1.85, 0.0, 0.25);
  const pTam = new THREE.Vector3(1.75, 0.72, -0.25);
  const pSbb = new THREE.Vector3(1.75, -0.72, -0.25);

  const nodePhone = makeNode(pPhone, "iPhone · App", "iOS Keychain lokal", "#3B82F6");
  const nodeTam = makeNode(pTam, "TAM / IN2", "Direkt ans Schulportal", "#34D399");
  const nodeSbb = makeNode(pSbb, "search.ch", "Live SBB/ZVV-Daten", "#38BDF8");

  const curveTam = new THREE.QuadraticBezierCurve3(pPhone, new THREE.Vector3(0, 0.78, 0.55), pTam);
  const curveSbb = new THREE.QuadraticBezierCurve3(pPhone, new THREE.Vector3(0, -0.78, 0.55), pSbb);

  const tubeMatTam = new THREE.MeshPhysicalMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.5, roughness: 0.2 });
  const tubeMatSbb = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5, roughness: 0.2 });
  root.add(new THREE.Mesh(new THREE.TubeGeometry(curveTam, 40, 0.022, 12, false), tubeMatTam));
  root.add(new THREE.Mesh(new THREE.TubeGeometry(curveSbb, 40, 0.022, 12, false), tubeMatSbb));

  const orbGeo = new THREE.SphereGeometry(0.068, 16, 16);
  const orbTam1 = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0x6ee7b7 }));
  const orbTam2 = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0x93c5fd }));
  const orbSbb1 = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
  root.add(orbTam1, orbTam2, orbSbb1);

  let dragging = false;
  let lastX = 0;
  let targetRotY = 0;
  let curRotY = 0;
  canvas.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    targetRotY = Math.max(-0.55, Math.min(0.55, targetRotY + (e.clientX - lastX) * 0.006));
    lastX = e.clientX;
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  const resize = () => {
    const wrap = canvas.parentElement;
    const w = (wrap && wrap.clientWidth) || window.innerWidth;
    const h = (wrap && wrap.clientHeight) || 320;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const r = canvas.getBoundingClientRect();
    if (r.bottom < -120 || r.top > window.innerHeight + 120) return;
    const t = clock.getElapsedTime();
    curRotY += (targetRotY - curRotY) * 0.08;
    root.rotation.y = curRotY + Math.sin(t * 0.55) * 0.14;
    root.rotation.x = Math.cos(t * 0.4) * 0.05;
    nodePhone.position.y = Math.sin(t * 1.2) * 0.06;
    nodeTam.position.y = 0.72 + Math.cos(t * 1.1) * 0.05;
    nodeSbb.position.y = -0.72 + Math.sin(t * 1.1 + 1) * 0.05;

    orbTam1.position.copy(curveTam.getPointAt((t * 0.42) % 1));
    orbTam2.position.copy(curveTam.getPointAt(1 - ((t * 0.42 + 0.5) % 1)));
    orbSbb1.position.copy(curveSbb.getPointAt((t * 0.36 + 0.25) % 1));

    renderer.render(scene, camera);
  }
  animate();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init3DStage);
} else {
  init3DStage();
}
