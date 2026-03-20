const HARDCODED_CASE_TEMPLATE = {
  topic: "Computer Science",
  difficulty: "Medium",
  suspects: [
    {
      name: "Bram Ironhorn",
      species: "Bull",
      badge: "BL",
      palette: ["#9f4a26", "#d57e4a", "#f2bc8d", "#ffd070"],
    },
    {
      name: "Mira Nightwhisk",
      species: "Cat",
      badge: "CT",
      palette: ["#4d4757", "#807591", "#c7bdd5", "#ffc878"],
    },
    {
      name: "Pip Tallow",
      species: "Pig",
      badge: "PG",
      palette: ["#734b33", "#b57f57", "#efc29c", "#ffd37a"],
    },
    {
      name: "Nox Hopper",
      species: "Rabbit",
      badge: "RB",
      palette: ["#37334a", "#686289", "#b8b2da", "#ffd68f"],
    },
    {
      name: "Rook Emberpaw",
      species: "Dog",
      badge: "DG",
      palette: ["#5f432d", "#8d6949", "#e6c9a8", "#e4bc73"],
    },
  ],
  trueStatements: [
    "Big O describes growth rate as input size increases, not exact stopwatch time.",
    "Hash table lookups are typically O(1) average case.",
    "Recursion is a function calling itself on smaller subproblems.",
    "Binary search requires sorted data to guarantee logarithmic time.",
  ],
  falseStatement: "Big O always gives the exact runtime for every input size on every machine.",
  explanation:
    "Big O is asymptotic growth notation. It does not encode exact runtime constants, hardware effects, or every specific input behavior.",
  misconceptionCategory: "Algorithm complexity interpretation",
};

const ASSET_PATHS = {
  suspects: [
    "assets/characters/bull.png",
    "assets/characters/cat.png",
    "assets/characters/pig.png",
    "assets/characters/rabbit.png",
    "assets/characters/dog.png",
  ],
  table: "assets/table/round-table.png",
  roomBackground: "assets/background/tavern-room.png",
};

const gameState = {
  score: 0,
  streak: 0,
  roundCount: 0,
  activeRound: null,
  selectedSuspect: null,
  canAccuse: false,
  mouseLocked: false,
  scene: null,
};

const startScreenEl = document.getElementById("startScreen");
const resultScreenEl = document.getElementById("resultScreen");
const subtitleLineEl = document.getElementById("subtitleLine");
const mouseLockBtn = document.getElementById("mouseLockBtn");
const submitAccusationBtn = document.getElementById("submitAccusationBtn");
const startRoundBtn = document.getElementById("startRoundBtn");
const nextRoundBtn = document.getElementById("nextRoundBtn");
const changeSettingsBtn = document.getElementById("changeSettingsBtn");
const scoreValueEl = document.getElementById("scoreValue");
const streakValueEl = document.getElementById("streakValue");
const roundValueEl = document.getElementById("roundValue");
const resultStatusEl = document.getElementById("resultStatus");
const resultHeadingEl = document.getElementById("resultHeading");
const resultBodyEl = document.getElementById("resultBody");
const resultCategoryEl = document.getElementById("resultCategory");
const payloadPreviewEl = document.getElementById("payloadPreview");
const assetStatusEl = document.getElementById("assetStatus");
const BUILD_TAG = "portraits41";

function init() {
  bindEvents();
  initPhaserGame();
  setMouseLockState(false);
  updateHud();
  setSubtitle("Press Start Round to begin the interrogation.");
  setAssetStatus(`Asset status (${BUILD_TAG}):\nWaiting for scene...`);
}

function bindEvents() {
  mouseLockBtn.addEventListener("click", () => {
    if (!gameState.scene) {
      return;
    }
    if (gameState.scene.isMouseLocked()) {
      gameState.scene.exitMouseLock();
    } else {
      gameState.scene.requestMouseLock();
    }
  });

  startRoundBtn.addEventListener("click", startRound);
  submitAccusationBtn.addEventListener("click", submitAccusation);
  nextRoundBtn.addEventListener("click", () => {
    resultScreenEl.classList.add("hidden");
    startRound();
  });
  changeSettingsBtn.addEventListener("click", () => {
    resultScreenEl.classList.add("hidden");
    startScreenEl.classList.remove("hidden");
    gameState.canAccuse = false;
    gameState.selectedSuspect = null;
    submitAccusationBtn.disabled = true;
    if (gameState.scene) {
      gameState.scene.exitMouseLock();
      gameState.scene.resetSceneState();
    }
    setSubtitle("Briefing screen open. Press Start Round when ready.");
  });
}

function startRound() {
  if (!gameState.scene) {
    setSubtitle("Scene is still loading. Try again in a moment.");
    return;
  }

  gameState.selectedSuspect = null;
  gameState.canAccuse = false;
  submitAccusationBtn.disabled = true;
  startRoundBtn.disabled = true;
  startRoundBtn.textContent = "Starting...";

  const round = buildHardcodedRound();
  gameState.activeRound = round;
  gameState.roundCount += 1;
  updateHud();

  startScreenEl.classList.add("hidden");
  resultScreenEl.classList.add("hidden");
  gameState.scene.prepareRound(round);
  gameState.scene.requestMouseLock();

  if (gameState.mouseLocked) {
    setSubtitle("Mouse look locked. Turn your head and look up/down with mouse movement.");
  } else {
    setSubtitle("Round started. Click inside the scene to lock mouse look.");
  }

  startRoundBtn.disabled = false;
  startRoundBtn.textContent = "Start Round";
}

function onDialogueFinished() {
  gameState.canAccuse = true;
  submitAccusationBtn.disabled = false;
  if (gameState.mouseLocked) {
    setSubtitle("Aim at a suspect and click to select. Then aim at the table button and click to submit.");
  } else {
    setSubtitle("Click a suspect to select, then click the table button (or Submit Accusation).");
  }
}

function submitAccusation() {
  if (!gameState.activeRound || !gameState.canAccuse) {
    const statementCount = gameState.activeRound?.statements?.length ?? HARDCODED_CASE_TEMPLATE.suspects.length;
    setSubtitle(`Wait until all ${statementCount} statements are finished.`);
    return;
  }

  if (gameState.selectedSuspect === null) {
    setSubtitle("Select a suspect before submitting accusation.");
    return;
  }

  const round = gameState.activeRound;
  const correct = gameState.selectedSuspect === round.imposterIndex;
  const imposterName = round.suspects[round.imposterIndex].name;
  const accusedName = round.suspects[gameState.selectedSuspect].name;
  gameState.canAccuse = false;
  submitAccusationBtn.disabled = true;
  gameState.scene?.lockAfterAccusation(round.imposterIndex);
  gameState.scene?.exitMouseLock();

  if (correct) {
    gameState.streak += 1;
    gameState.score += 120 + (gameState.streak - 1) * 30;
  } else {
    gameState.streak = 0;
    gameState.score = Math.max(0, gameState.score - 50);
  }
  updateHud();

  resultStatusEl.classList.remove("good", "bad");
  if (correct) {
    resultStatusEl.classList.add("good");
    resultStatusEl.textContent = "Accusation Confirmed";
    resultHeadingEl.textContent = `You exposed ${imposterName}`;
    resultBodyEl.textContent = `Correct. ${imposterName} delivered the incorrect claim.`;
    setSubtitle(`Correct accusation. ${imposterName} was the imposter.`);
  } else {
    resultStatusEl.classList.add("bad");
    resultStatusEl.textContent = "Accusation Failed";
    resultHeadingEl.textContent = `${accusedName} was innocent`;
    resultBodyEl.textContent = `Wrong suspect. ${imposterName} was the imposter.`;
    setSubtitle(`Incorrect accusation. ${imposterName} was the real imposter.`);
  }

  resultCategoryEl.textContent = `Misconception: ${round.misconceptionCategory}`;
  resultBodyEl.textContent += ` ${round.explanation}`;
  payloadPreviewEl.textContent = JSON.stringify(
    {
      topic: round.topic,
      difficulty: round.difficulty,
      suspects: round.suspects.map((suspect) => ({
        name: suspect.name,
        species: suspect.species,
      })),
      statements: round.statements,
      imposterIndex: round.imposterIndex,
      explanation: round.explanation,
      misconceptionCategory: round.misconceptionCategory,
    },
    null,
    2
  );

  resultScreenEl.classList.remove("hidden");
}

function buildHardcodedRound() {
  const suspects = HARDCODED_CASE_TEMPLATE.suspects.map((suspect) => ({ ...suspect }));
  const truths = shuffle([...HARDCODED_CASE_TEMPLATE.trueStatements]);
  const suspectCount = suspects.length;
  const imposterIndex = randomInt(0, suspectCount - 1);
  const statements = [];
  let truthCursor = 0;

  for (let index = 0; index < suspectCount; index += 1) {
    if (index === imposterIndex) {
      statements.push(HARDCODED_CASE_TEMPLATE.falseStatement);
    } else {
      const fallbackTruth = HARDCODED_CASE_TEMPLATE.trueStatements[truthCursor % HARDCODED_CASE_TEMPLATE.trueStatements.length];
      statements.push(truths[truthCursor] ?? fallbackTruth);
      truthCursor += 1;
    }
  }

  return {
    topic: HARDCODED_CASE_TEMPLATE.topic,
    difficulty: HARDCODED_CASE_TEMPLATE.difficulty,
    suspects,
    statements,
    imposterIndex,
    explanation: HARDCODED_CASE_TEMPLATE.explanation,
    misconceptionCategory: HARDCODED_CASE_TEMPLATE.misconceptionCategory,
  };
}

function updateHud() {
  scoreValueEl.textContent = String(gameState.score);
  streakValueEl.textContent = String(gameState.streak);
  roundValueEl.textContent = String(gameState.roundCount);
}

function setSubtitle(text) {
  subtitleLineEl.classList.remove("subtitle-animate");
  void subtitleLineEl.offsetWidth;
  subtitleLineEl.textContent = text;
  subtitleLineEl.classList.add("subtitle-animate");
}

function setMouseLockState(locked) {
  gameState.mouseLocked = locked;
  mouseLockBtn.textContent = locked ? "Exit Mouse Look" : "Lock Mouse Look";
  mouseLockBtn.classList.toggle("game-btn-danger", locked);
  mouseLockBtn.classList.toggle("game-btn-ghost", !locked);
}

function setAssetStatus(text) {
  if (!assetStatusEl) {
    return;
  }
  assetStatusEl.textContent = text;
}

function isGameplayVisible() {
  return startScreenEl.classList.contains("hidden") && resultScreenEl.classList.contains("hidden");
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(list) {
  for (let index = list.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [list[index], list[swapIndex]] = [list[swapIndex], list[index]];
  }
  return list;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function hexColor(hex) {
  return Phaser.Display.Color.HexStringToColor(hex).color;
}

function initPhaserGame() {
  if (!window.Phaser) {
    startRoundBtn.disabled = true;
    setSubtitle("Phaser failed to load.");
    return;
  }

  const config = {
    // Use Canvas renderer to avoid WebGL cross-origin texture restrictions with local assets.
    type: Phaser.CANVAS,
    parent: "gameContainer",
    width: 1280,
    height: 720,
    backgroundColor: "#0a0404",
    render: {
      pixelArt: true,
      antialias: false,
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 1280,
      height: 720,
    },
    scene: [InterrogationScene],
  };

  // eslint-disable-next-line no-new
  new Phaser.Game(config);
}

class InterrogationScene extends Phaser.Scene {
  constructor() {
    super("InterrogationScene");
    this.yaw = 0;
    this.pitch = 0;
    this.yawTarget = 0;
    this.pitchTarget = 0;
    this.maxYaw = 185;
    this.maxPitchUp = 34;
    this.maxPitchDown = 136;
    this.upLookVisualFactor = 0.45;
    this.sensitivityX = 0.23;
    this.sensitivityY = 0.16;
    this.edgeResistanceMin = 0.12;
    this.edgeResistanceCurve = 1.6;
    this.characterSizeMultiplier = 1.72;
    this.round = null;
    this.dialogueEvent = null;
    this.suspects = [];
    this.hoverIndex = -1;
    this.activeSpeakerIndex = -1;
    this.panorama = null;
    this.roomBackdrop = null;
    this.suspectArtKeys = ["suspect-art-0", "suspect-art-1", "suspect-art-2", "suspect-art-3", "suspect-art-4"];
    this.tableArtKey = "table-art";
    this.assetMeta = [];
    this.manualLoadStarted = new Set();
    this.manualLoadFailed = new Set();
    this.manualLoaders = new Map();
    this.manualLoadTimers = new Map();
    this.assetSummaryCache = "";
    this.assetPollEvent = null;
    this.sceneWarnings = [];
    this.tableSubmit = null;
    this.tableSubmitPointerHover = false;
    this.tableSubmitReticleHover = false;
  }

  preload() {
    this.assetMeta = [
      {
        key: this.suspectArtKeys[0],
        path: ASSET_PATHS.suspects[0],
        label: "Bull portrait",
        domId: "asset-bull",
      },
      {
        key: this.suspectArtKeys[1],
        path: ASSET_PATHS.suspects[1],
        label: "Cat portrait",
        domId: "asset-cat",
      },
      {
        key: this.suspectArtKeys[2],
        path: ASSET_PATHS.suspects[2],
        label: "Pig portrait",
        domId: "asset-pig",
      },
      {
        key: this.suspectArtKeys[3],
        path: ASSET_PATHS.suspects[3],
        label: "Rabbit portrait",
        domId: "asset-rabbit",
      },
      {
        key: this.suspectArtKeys[4],
        path: ASSET_PATHS.suspects[4],
        label: "Dog portrait",
        domId: "asset-dog",
      },
      { key: this.tableArtKey, path: ASSET_PATHS.table, label: "Table art", domId: "asset-table" },
      { key: "room-bg", path: ASSET_PATHS.roomBackground, label: "Room background", domId: "asset-roombg" },
    ];

    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file) => {
      console.warn(`Asset failed to load: ${file.key}`);
      this.updateAssetStatusPanel();
    });
    this.load.on(Phaser.Loader.Events.COMPLETE, () => {
      this.updateAssetStatusPanel();
    });

    this.suspectArtKeys.forEach((key, index) => {
      this.load.image(key, ASSET_PATHS.suspects[index]);
    });
    this.load.image(this.tableArtKey, ASSET_PATHS.table);
    this.load.image("room-bg", ASSET_PATHS.roomBackground);
  }

  create() {
    const safeStep = (label, fn) => {
      try {
        fn();
      } catch (error) {
        const message = error?.message ?? "unknown";
        this.sceneWarnings.push(`${label}: ${message}`);
        console.error(`Scene step failed (${label}):`, error);
      }
    };

    safeStep("layers", () => this.createLayers());

    if (!this.bgLayer || !this.suspectLayer || !this.tableLayer || !this.foreLayer || !this.uiLayer) {
      setAssetStatus(`Asset status (${BUILD_TAG}):\nScene setup failed at layer creation.`);
      return;
    }

    safeStep("environment", () => this.createEnvironment());
    safeStep("suspects", () => this.createSuspects());
    safeStep("table", () => this.createTableAndForeground());
    safeStep("reticle", () => this.createReticle());
    safeStep("input", () => this.bindInput());
    safeStep("placeholder data", () => this.loadPlaceholderSuspects());
    safeStep("scene reset", () => this.resetSceneState());

    gameState.scene = this;
    safeStep("DOM promotion", () => this.promoteDomPreloadedAssets());
    safeStep("manual injection", () => this.tryManualAssetInjection());
    safeStep("asset polling", () => this.startAssetPolling());
    this.updateAssetStatusPanel();
  }

  textureReady(key) {
    if (!this.textures.exists(key)) {
      return false;
    }
    const texture = this.textures.get(key);
    if (!texture) {
      return false;
    }
    const image = texture.getSourceImage();
    return Boolean(image && image.width > 16 && image.height > 16);
  }

  updateAssetStatusPanel() {
    const lines = [`Asset status (${BUILD_TAG}):`];

    this.assetMeta.forEach((asset) => {
      const ready = this.textureReady(asset.key);
      const failed = this.manualLoadFailed.has(asset.key);
      const started = this.manualLoadStarted.has(asset.key);
      const domImage = document.getElementById(asset.domId);
      const domReady = Boolean(domImage && domImage.complete && domImage.naturalWidth > 16);
      const state = ready ? "OK" : failed ? "ERROR" : started ? "Retrying..." : "Missing";
      const domFlag = domReady ? " dom:yes" : " dom:no";
      lines.push(`${asset.label}: ${state}`);
      if (!ready) {
        lines.push(`  ${domFlag}`);
      }
    });

    if (this.sceneWarnings.length > 0) {
      lines.push(`Warnings: ${this.sceneWarnings[this.sceneWarnings.length - 1]}`);
    }

    const summary = lines.join("\n");
    if (summary !== this.assetSummaryCache) {
      this.assetSummaryCache = summary;
      setAssetStatus(summary);
    }
  }

  promoteDomPreloadedAssets() {
    let promoted = false;
    this.assetMeta.forEach((asset) => {
      const domImage = document.getElementById(asset.domId);
      if (!domImage) {
        return;
      }
      if (domImage.complete && domImage.naturalWidth > 16 && domImage.naturalHeight > 16) {
        if (this.injectTextureFromImage(asset.key, domImage)) {
          promoted = true;
        }
      }
    });

    if (promoted) {
      this.rebuildPortraitAndTableIfNeeded();
    }
  }

  injectTextureFromImage(key, image) {
    if (!image) {
      return false;
    }
    const width = image.naturalWidth ?? image.width ?? 0;
    const height = image.naturalHeight ?? image.height ?? 0;
    if (width < 16 || height < 16) {
      return false;
    }

    if (this.textures.exists(key) && !this.textureReady(key)) {
      this.textures.remove(key);
    }
    if (!this.textures.exists(key)) {
      this.textures.addImage(key, image);
    }
    return this.textureReady(key);
  }

  tryManualAssetInjection() {
    this.assetMeta.forEach((asset) => {
      if (this.textureReady(asset.key)) {
        return;
      }

      if (this.manualLoaders.has(asset.key)) {
        return;
      }

      this.manualLoadStarted.add(asset.key);
      const loader = new Image();
      this.manualLoaders.set(asset.key, loader);

      const finalize = () => {
        const timer = this.manualLoadTimers.get(asset.key);
        if (timer) {
          window.clearTimeout(timer);
        }
        this.manualLoadTimers.delete(asset.key);
        this.manualLoaders.delete(asset.key);
      };

      loader.onload = () => {
        if (this.injectTextureFromImage(asset.key, loader)) {
          this.manualLoadFailed.delete(asset.key);
          this.rebuildPortraitAndTableIfNeeded();
        } else {
          this.manualLoadFailed.add(asset.key);
        }
        finalize();
        this.updateAssetStatusPanel();
      };
      loader.onerror = () => {
        this.manualLoadFailed.add(asset.key);
        finalize();
        this.updateAssetStatusPanel();
      };

      const timeoutHandle = window.setTimeout(() => {
        this.manualLoadFailed.add(asset.key);
        finalize();
        this.updateAssetStatusPanel();
      }, 8000);
      this.manualLoadTimers.set(asset.key, timeoutHandle);

      loader.src = new URL(asset.path, window.location.href).href;
    });

    this.promoteDomPreloadedAssets();
    this.updateAssetStatusPanel();
  }

  startAssetPolling() {
    this.assetPollEvent?.remove(false);
    this.assetPollEvent = this.time.addEvent({
      delay: 1400,
      loop: true,
      callback: () => {
        this.tryManualAssetInjection();
        if (this.assetMeta.length > 0 && this.assetMeta.every((asset) => this.textureReady(asset.key))) {
          this.assetPollEvent?.remove(false);
          this.assetPollEvent = null;
          this.updateAssetStatusPanel();
        }
      },
    });
  }

  rebuildPortraitAndTableIfNeeded() {
    const snapshot = this.suspects.map((suspect) => ({
      data: suspect.data,
      locked: suspect.locked,
      idlePhase: suspect.idlePhase,
    }));

    this.createEnvironment();
    this.createSuspects();
    this.createTableAndForeground();

    this.suspects.forEach((suspect, index) => {
      const previous = snapshot[index];
      if (!previous) {
        return;
      }
      suspect.locked = previous.locked;
      suspect.idlePhase = previous.idlePhase;
      if (previous.data) {
        this.applySuspectData(index, previous.data);
      }
    });
    this.refreshAllSuspects();
    this.updateAssetStatusPanel();
  }

  update(time) {
    this.yaw = Phaser.Math.Linear(this.yaw, this.yawTarget, 0.5);
    this.pitch = Phaser.Math.Linear(this.pitch, this.pitchTarget, 0.5);

    this.applyLayerTransforms();
    this.applySuspectMotion(time);

    if (this.isMouseLocked()) {
      this.updateReticleTarget();
    }

    if (this.activeSpeakerIndex >= 0) {
      this.refreshSuspectVisual(this.activeSpeakerIndex);
    }

    if (this.reticleDot && this.reticleRing) {
      const reticleHot = gameState.canAccuse && (this.hoverIndex !== -1 || this.tableSubmitReticleHover);
      this.reticleDot.setFillStyle(reticleHot ? 0xffddb0 : 0xc9b199, 1);
      this.reticleRing.setStrokeStyle(2, reticleHot ? 0xffc789 : 0xc19f7e, reticleHot ? 0.95 : 0.7);
    }

    this.refreshTableSubmitButtonVisual();
  }

  createLayers() {
    this.base = {
      bg: new Phaser.Math.Vector2(640, 360),
      suspects: new Phaser.Math.Vector2(640, 360),
      table: new Phaser.Math.Vector2(640, 360),
      fore: new Phaser.Math.Vector2(640, 360),
    };

    this.bgLayer = this.add.container(this.base.bg.x, this.base.bg.y);
    this.suspectLayer = this.add.container(this.base.suspects.x, this.base.suspects.y);
    this.tableLayer = this.add.container(this.base.table.x, this.base.table.y);
    this.foreLayer = this.add.container(this.base.fore.x, this.base.fore.y);
    this.uiLayer = this.add.container(640, 360);
  }

  createEnvironment() {
    this.bgLayer.removeAll(true);
    this.panorama = null;
    this.roomBackdrop = null;

    if (this.textureReady("room-bg")) {
      const roomBackdrop = this.add.image(0, -30, "room-bg").setOrigin(0.5, 0.5);
      // Keep overscan for mouse-look while showing more of the room.
      const roomScale = Math.max(1840 / roomBackdrop.width, 860 / roomBackdrop.height);
      roomBackdrop.setScale(roomScale);
      roomBackdrop.setTint(0x7f614e);
      roomBackdrop.setAlpha(0.86);
      this.roomBackdrop = roomBackdrop;

      const ambientDark = this.add.rectangle(0, 32, 2600, 1500, 0x060202, 0.23);
      const edgeVignetteTop = this.add.rectangle(0, -470, 2500, 260, 0x050202, 0.25);
      const edgeVignetteBottom = this.add.rectangle(0, 390, 2500, 360, 0x030101, 0.56);
      this.bgLayer.add([roomBackdrop, ambientDark, edgeVignetteTop, edgeVignetteBottom]);
      return;
    }

    this.ensurePanoramaTexture();
    const wall = this.add.rectangle(0, -78, 1860, 980, 0x1b0606, 1);
    const shade = this.add.rectangle(0, 120, 1860, 700, 0x0c0303, 0.92);
    this.panorama = this.add.tileSprite(0, -212, 2350, 390, "panorama-strip");
    this.panorama.setAlpha(0.84);
    this.bgLayer.add([wall, shade, this.panorama]);
  }

  createSuspects() {
    this.suspectLayer.removeAll(true);
    this.suspects = [];

    const seats = [
      // Side suspects are closer to player at the left/right edge of table.
      { anchorX: -690, anchorY: 280, baseScale: 1.06 },
      { anchorX: -360, anchorY: 200, baseScale: 0.94 },
      { anchorX: 0, anchorY: 150, baseScale: 0.88 },
      { anchorX: 360, anchorY: 200, baseScale: 0.94 },
      { anchorX: 690, anchorY: 280, baseScale: 1.06 },
    ];

    // Swap Bull (index 0) and Pig (index 2) seat positions.
    const seatBySuspectIndex = [2, 1, 0, 3, 4];
    const perSuspectOffset = {
      // Bull: slightly lower.
      0: { x: 0, y: 34 },
      // Pig: slightly left and down.
      2: { x: -55, y: 28 },
      // Rabbit: slightly higher.
      3: { x: 0, y: -26 },
      // Dog: slightly right and down.
      4: { x: 55, y: 28 },
    };
    const perSuspectScale = {
      // Pig slightly bigger.
      2: 1.08,
      // Dog slightly bigger.
      4: 1.08,
    };

    this.suspectArtKeys.forEach((_, index) => {
      const sourceSeat = seats[seatBySuspectIndex[index] ?? index] ?? seats[index];
      const offset = perSuspectOffset[index] ?? { x: 0, y: 0 };
      // Keep Bull (suspect index 0) bigger than others, but less oversized.
      const bullBoost = index === 0 ? 1.24 : 1;
      const scaleBoost = perSuspectScale[index] ?? 1;
      const seat = {
        ...sourceSeat,
        anchorX: sourceSeat.anchorX + offset.x,
        anchorY: sourceSeat.anchorY + offset.y,
        baseScale: sourceSeat.baseScale * bullBoost * scaleBoost,
      };
      const suspect = this.createSuspect(index, seat);
      this.suspects.push(suspect);
      this.suspectLayer.add(suspect.container);
    });
  }

  createSuspect(index, seat) {
    const container = this.add.container(seat.anchorX, seat.anchorY);
    const hasPortrait = this.textureReady(this.suspectArtKeys[index]);
    const glow = this.add.ellipse(0, 30, 220, 260, 0xff9a5a, 0.12);
    let portrait = null;
    let portraitShadow = null;
    let portraitBaseY = 142;
    let earLeft = null;
    let earRight = null;
    let body = null;
    let face = null;
    let eyeLeft = null;
    let eyeRight = null;
    let badge = null;
    let badgeText = null;

    let frameY = 42;
    let frameW = 136;
    let frameH = 200;
    let nameY = -136;
    let speciesY = -112;
    let hitZoneY = 30;
    let hitZoneW = 220;
    let hitZoneH = 252;

    if (hasPortrait) {
      portrait = this.add.image(0, portraitBaseY, this.suspectArtKeys[index]).setOrigin(0.5, 1);
      const targetHeight = seat.baseScale > 1 ? 362 : 312;
      const portraitScale = targetHeight / portrait.height;
      portrait.setScale(portraitScale);

      const portraitWidth = portrait.width * portraitScale;
      const portraitHeight = portrait.height * portraitScale;
      portraitShadow = this.add.ellipse(
        0,
        portraitBaseY + 12,
        Math.max(126, portraitWidth * 0.52),
        34,
        0x080303,
        0.78
      );

      container.add([portraitShadow, portrait]);

      frameW = Math.max(132, portraitWidth * 0.72);
      frameH = Math.max(188, portraitHeight * 0.85);
      frameY = portraitBaseY - portraitHeight * 0.47;
      nameY = frameY - frameH * 0.52 - 22;
      speciesY = nameY + 24;
      hitZoneW = Math.max(240, portraitWidth * 0.82);
      hitZoneH = Math.max(262, portraitHeight + 36);
      hitZoneY = frameY + 20;
    } else {
      earLeft = this.add.triangle(-40, -60, 0, 0, 32, -20, 15, 30, 0xc46f42, 1);
      earRight = this.add.triangle(40, -60, 0, 0, -32, -20, -15, 30, 0xc46f42, 1);
      body = this.add.rectangle(0, 44, 116, 182, 0xaf5d31, 1);
      body.setStrokeStyle(3, 0x3c170f, 0.66);
      face = this.add.ellipse(0, 10, 84, 74, 0xeebb8d, 1);
      face.setStrokeStyle(2, 0x3d170f, 0.56);
      eyeLeft = this.add.circle(-18, 2, 3, 0x170707, 1);
      eyeRight = this.add.circle(18, 2, 3, 0x170707, 1);
      badge = this.add.circle(0, 106, 20, 0xf3c875, 1);
      badge.setStrokeStyle(2, 0x39130d, 0.7);
      badgeText = this.add.text(0, 106, "X", {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: "9px",
        color: "#3a130c",
      }).setOrigin(0.5);
    }

    const frame = this.add.rectangle(0, frameY, frameW, frameH, 0x000000, 0);
    frame.setStrokeStyle(2, 0x8d4f34, 0.55);

    const nameBack = this.add.rectangle(0, nameY, 220, 22, 0x1f0908, 0.9);
    nameBack.setStrokeStyle(1, 0xffab67, 0.45);
    const nameText = this.add.text(0, nameY, "UNKNOWN", {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: "10px",
      color: "#ffe9cf",
    }).setOrigin(0.5);

    const speciesBack = this.add.rectangle(0, speciesY, 100, 18, 0x1a0807, 0.9);
    speciesBack.setStrokeStyle(1, 0xffab67, 0.36);
    const speciesText = this.add.text(0, speciesY, "???", {
      fontFamily: '"VT323", monospace',
      fontSize: "20px",
      color: "#d9b493",
    }).setOrigin(0.5);

    const hitZone = this.add.zone(0, hitZoneY, hitZoneW, hitZoneH).setInteractive({ useHandCursor: true });
    hitZone.on("pointerover", () => {
      if (!this.isMouseLocked()) {
        this.hoverIndex = index;
        this.refreshSuspectVisual(index);
      }
    });
    hitZone.on("pointerout", () => {
      if (!this.isMouseLocked() && this.hoverIndex === index) {
        this.hoverIndex = -1;
        this.refreshSuspectVisual(index);
      }
    });
    hitZone.on("pointerdown", () => {
      if (!this.isMouseLocked()) {
        this.onSuspectClicked(index);
      }
    });

    const fallbackParts = [earLeft, earRight, body, face, eyeLeft, eyeRight, badge, badgeText].filter(Boolean);
    if (fallbackParts.length > 0) {
      container.add(fallbackParts);
    }

    container.add([
      glow,
      frame,
      nameBack,
      nameText,
      speciesBack,
      speciesText,
      hitZone,
    ]);
    container.sendToBack(glow);
    container.setScale(seat.baseScale * this.characterSizeMultiplier);

    return {
      index,
      anchorX: seat.anchorX,
      anchorY: seat.anchorY,
      baseScale: seat.baseScale,
      idlePhase: Math.random() * Math.PI * 2,
      portrait,
      portraitShadow,
      portraitBaseY,
      container,
      glow,
      frame,
      earLeft,
      earRight,
      body,
      face,
      eyeLeft,
      eyeRight,
      badge,
      badgeText,
      nameText,
      speciesText,
      locked: false,
      data: null,
    };
  }

  createTableAndForeground() {
    this.tableLayer.removeAll(true);
    this.foreLayer.removeAll(true);
    this.tableSubmit = null;
    this.tableSubmitPointerHover = false;
    this.tableSubmitReticleHover = false;

    // Soft layered falloff under the table to avoid hard shadow edges.
    const underTableDarkCore = this.add.ellipse(0, 322, 1500, 250, 0x030101, 0.26);
    const underTableDarkMid = this.add.ellipse(0, 432, 1880, 420, 0x020101, 0.22);
    const underTableDarkWide = this.add.ellipse(0, 582, 2280, 640, 0x010001, 0.25);
    const underTableDarkFar = this.add.ellipse(0, 760, 2800, 900, 0x010001, 0.3);
    this.tableLayer.add([underTableDarkFar, underTableDarkWide, underTableDarkMid, underTableDarkCore]);

    const tableGlow = this.add.ellipse(0, 146, 1180, 340, 0xff793d, 0.2);
    this.tableLayer.add(tableGlow);

    if (this.textureReady(this.tableArtKey)) {
      const tableArt = this.add.image(0, 244, this.tableArtKey).setOrigin(0.5, 0.57);
      const tableScale = 1550 / tableArt.width;
      tableArt.setScale(tableScale);
      this.tableLayer.add(tableArt);
      const tableHighlight = this.add.ellipse(36, 186, 560, 120, 0xffcf90, 0.12);
      this.tableLayer.add(tableHighlight);
    } else {
      const tableTop = this.add.ellipse(0, 204, 1180, 330, 0x4b1f11, 1);
      tableTop.setStrokeStyle(3, 0xffb06d, 0.34);
      const tableHighlight = this.add.ellipse(36, 174, 560, 120, 0xffcf90, 0.13);
      this.tableLayer.add([tableTop, tableHighlight]);
    }

    const submitShadow = this.add.ellipse(0, 238, 296, 68, 0x0a0404, 0.38);
    const submitBack = this.add.rectangle(0, 208, 252, 56, 0x2b110f, 0.92);
    submitBack.setStrokeStyle(2, 0xffa76a, 0.62);
    const submitInner = this.add.rectangle(0, 208, 236, 42, 0x70291a, 0.94);
    const submitLabel = this.add.text(0, 208, "SUBMIT ACCUSATION", {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: "10px",
      color: "#ffdcb8",
    }).setOrigin(0.5);
    const submitZone = this.add.zone(0, 208, 270, 68).setInteractive({ useHandCursor: true });
    submitZone.on("pointerover", () => {
      this.tableSubmitPointerHover = true;
      this.refreshTableSubmitButtonVisual();
    });
    submitZone.on("pointerout", () => {
      this.tableSubmitPointerHover = false;
      this.refreshTableSubmitButtonVisual();
    });
    submitZone.on("pointerdown", () => {
      this.onTableSubmitPressed();
    });
    this.tableLayer.add([submitShadow, submitBack, submitInner, submitLabel, submitZone]);
    this.tableSubmit = {
      shadow: submitShadow,
      back: submitBack,
      inner: submitInner,
      label: submitLabel,
      zone: submitZone,
    };
    this.refreshTableSubmitButtonVisual();

    const handLeft = this.add.ellipse(-565, 462, 250, 116, 0x090303, 0.52).setAngle(8);
    const handRight = this.add.ellipse(565, 462, 250, 116, 0x090303, 0.52).setAngle(-8);
    this.foreLayer.add([handLeft, handRight]);
  }

  createReticle() {
    this.reticleRing = this.add.circle(0, 0, 15, 0x000000, 0);
    this.reticleRing.setStrokeStyle(2, 0xc19f7e, 0.7);
    this.reticleDot = this.add.circle(0, 0, 2, 0xc9b199, 1);
    this.uiLayer.add([this.reticleRing, this.reticleDot]);
  }

  bindInput() {
    this.input.on("pointermove", (pointer) => {
      if (!this.isMouseLocked()) {
        return;
      }

      const dx = pointer.event?.movementX ?? 0;
      const dy = pointer.event?.movementY ?? 0;

      // Direct first-person mapping (not inverted).
      const yawResistance = this.getLookResistance(this.yawTarget, this.maxYaw);
      this.yawTarget = clamp(this.yawTarget + dx * this.sensitivityX * yawResistance, -this.maxYaw, this.maxYaw);
      this.pitchTarget = clamp(
        this.pitchTarget + dy * this.sensitivityY,
        -this.maxPitchUp,
        this.maxPitchDown
      );
    });

    this.input.on("pointerdown", () => {
      if (this.isMouseLocked()) {
        if (this.tableSubmitReticleHover) {
          this.onTableSubmitPressed();
          return;
        }
        if (gameState.canAccuse && this.hoverIndex !== -1) {
          this.onSuspectClicked(this.hoverIndex);
        }
        return;
      }

      if (isGameplayVisible()) {
        this.requestMouseLock();
      }
    });

    this.handlePointerLockChange = () => {
      const locked = this.isMouseLocked();
      setMouseLockState(locked);

      if (locked) {
        this.tableSubmitPointerHover = false;
        this.tableSubmitReticleHover = false;
        this.refreshTableSubmitButtonVisual();
        if (isGameplayVisible()) {
          setSubtitle("Mouse look engaged. Look left/right/up/down. Press Esc to release.");
        }
      } else {
        this.hoverIndex = -1;
        this.tableSubmitReticleHover = false;
        this.refreshTableSubmitButtonVisual();
        this.refreshAllSuspects();
        if (isGameplayVisible()) {
          setSubtitle("Mouse look released. Click Lock Mouse Look to continue first-person control.");
        }
      }
    };

    this.handlePointerLockError = () => {
      setMouseLockState(false);
      if (isGameplayVisible()) {
        setSubtitle("Pointer lock blocked. Click inside the scene and try again.");
      }
    };

    document.addEventListener("pointerlockchange", this.handlePointerLockChange);
    document.addEventListener("pointerlockerror", this.handlePointerLockError);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener("pointerlockchange", this.handlePointerLockChange);
      document.removeEventListener("pointerlockerror", this.handlePointerLockError);
      this.assetPollEvent?.remove(false);
      this.assetPollEvent = null;
    });
  }

  applyLayerTransforms() {
    const yawNorm = this.yaw / this.maxYaw;
    const pitchNorm = this.getPitchNorm(this.pitch);
    const roomShift = -yawNorm * 930;
    const roomLift = -pitchNorm * 260;

    // Background moves least; panoramic strip scrolls to reveal new direction.
    this.bgLayer.setPosition(
      this.base.bg.x + roomShift * 0.3,
      this.base.bg.y + roomLift * 0.3
    );
    this.bgLayer.setRotation(0);
    if (this.panorama) {
      this.panorama.tilePositionX = yawNorm * 1140;
      this.panorama.tilePositionY = pitchNorm * 170;
    }

    // Characters and table are fixed in the same room, so move together.
    this.suspectLayer.setPosition(
      this.base.suspects.x + roomShift,
      this.base.suspects.y + roomLift * 0.92
    );
    this.suspectLayer.setRotation(0);

    this.tableLayer.setPosition(
      this.base.table.x + roomShift,
      this.base.table.y + roomLift * 0.92
    );
    this.tableLayer.setRotation(0);

    // Foreground moves the most.
    this.foreLayer.setPosition(
      this.base.fore.x + roomShift * 1.18,
      this.base.fore.y + roomLift * 1.26
    );
    this.foreLayer.setRotation(0);
  }

  applySuspectMotion(time) {
    const t = time * 0.0014;
    const yawNorm = this.yaw / this.maxYaw;
    const pitchNorm = this.getPitchNorm(this.pitch);

    this.suspects.forEach((suspect) => {
      const idle = Math.sin(t + suspect.idlePhase) * 1.8;
      suspect.container.x = suspect.anchorX;
      suspect.container.y = suspect.anchorY + idle;
      suspect.container.setScale(suspect.baseScale * this.characterSizeMultiplier);
      suspect.container.angle = 0;

      // Slight viewing-angle illusion while keeping seats physically fixed.
      const lookShift = clamp(yawNorm * 4.2, -3.2, 3.2);
      if (suspect.portrait) {
        suspect.portrait.x = lookShift * 0.5;
        suspect.portrait.y = suspect.portraitBaseY + pitchNorm * 2.4;
        if (suspect.portraitShadow) {
          suspect.portraitShadow.x = lookShift * 0.14;
        }
      } else {
        suspect.face.x = lookShift * 0.26;
        suspect.face.y = pitchNorm * 1.3;
        suspect.eyeLeft.x = -18 + lookShift * 0.2;
        suspect.eyeRight.x = 18 + lookShift * 0.2;
        suspect.eyeLeft.y = 2 + pitchNorm * 0.5;
        suspect.eyeRight.y = 2 + pitchNorm * 0.5;
        suspect.badge.x = lookShift * 0.12;
      }
    });
  }

  loadPlaceholderSuspects() {
    HARDCODED_CASE_TEMPLATE.suspects.forEach((suspect, index) => {
      this.applySuspectData(index, suspect);
    });
  }

  prepareRound(round) {
    this.stopDialogue();
    this.round = round;
    this.activeSpeakerIndex = -1;
    this.hoverIndex = -1;
    gameState.selectedSuspect = null;

    this.suspects.forEach((suspect, index) => {
      suspect.locked = false;
      this.applySuspectData(index, round.suspects[index]);
    });
    this.refreshAllSuspects();
    this.playDialogue(round);
  }

  playDialogue(round) {
    let index = 0;
    const speakNext = () => {
      if (!this.round || this.round !== round) {
        return;
      }
      if (index >= round.statements.length) {
        this.activeSpeakerIndex = -1;
        this.refreshAllSuspects();
        onDialogueFinished();
        return;
      }

      this.activeSpeakerIndex = index;
      this.refreshAllSuspects();
      setSubtitle(`${round.suspects[index].name}: "${round.statements[index]}"`);
      const duration = clamp(2500 + round.statements[index].length * 14, 2800, 5000);
      this.dialogueEvent = this.time.delayedCall(duration, () => {
        index += 1;
        speakNext();
      });
    };

    speakNext();
  }

  stopDialogue() {
    if (this.dialogueEvent) {
      this.dialogueEvent.remove(false);
      this.dialogueEvent = null;
    }
  }

  onSuspectClicked(index) {
    if (!gameState.canAccuse || !this.round) {
      setSubtitle(`Listen to all ${this.round?.statements?.length ?? this.suspects.length} statements before accusing.`);
      return;
    }

    gameState.selectedSuspect = index;
    this.refreshAllSuspects();
    this.refreshTableSubmitButtonVisual();
    setSubtitle(`Selected ${this.round.suspects[index].name}. Click the table button to submit.`);
  }

  onTableSubmitPressed() {
    submitAccusation();
  }

  lockAfterAccusation(imposterIndex) {
    this.activeSpeakerIndex = imposterIndex;
    this.suspects.forEach((suspect, index) => {
      suspect.locked = index !== imposterIndex;
    });
    this.refreshAllSuspects();
  }

  resetSceneState() {
    this.stopDialogue();
    this.activeSpeakerIndex = -1;
    this.hoverIndex = -1;
    this.yaw = 0;
    this.pitch = 0;
    this.yawTarget = 0;
    this.pitchTarget = 0;

    this.suspects.forEach((suspect) => {
      suspect.locked = false;
    });
    this.tableSubmitPointerHover = false;
    this.tableSubmitReticleHover = false;
    this.refreshTableSubmitButtonVisual();
    this.refreshAllSuspects();
  }

  applySuspectData(index, data) {
    const suspect = this.suspects[index];
    if (!suspect || !data) {
      return;
    }
    suspect.data = data;
    suspect.nameText.setText(data.name.toUpperCase());
    suspect.speciesText.setText(data.species);
    if (suspect.badgeText) {
      suspect.badgeText.setText(data.badge);
    }
    if (suspect.earLeft) {
      suspect.earLeft.setFillStyle(hexColor(data.palette[0]), 1);
    }
    if (suspect.earRight) {
      suspect.earRight.setFillStyle(hexColor(data.palette[0]), 1);
    }
    if (suspect.body) {
      suspect.body.setFillStyle(hexColor(data.palette[1]), 1);
    }
    if (suspect.face) {
      suspect.face.setFillStyle(hexColor(data.palette[2]), 1);
    }
    if (suspect.badge) {
      suspect.badge.setFillStyle(hexColor(data.palette[3]), 1);
    }
  }

  updateReticleTarget() {
    if (!gameState.canAccuse) {
      if (this.hoverIndex !== -1) {
        this.hoverIndex = -1;
        this.refreshAllSuspects();
      }
      if (this.tableSubmitReticleHover) {
        this.tableSubmitReticleHover = false;
        this.refreshTableSubmitButtonVisual();
      }
      return;
    }

    const centerX = this.scale.width * 0.5;
    const centerY = this.scale.height * 0.5;
    let bestIndex = -1;
    let bestDistance = Number.POSITIVE_INFINITY;

    this.suspects.forEach((suspect) => {
      const bounds = suspect.frame.getBounds();
      const distance = Phaser.Math.Distance.Between(centerX, centerY, bounds.centerX, bounds.centerY);
      if (distance < 235 && distance < bestDistance) {
        bestDistance = distance;
        bestIndex = suspect.index;
      }
    });

    if (bestIndex !== this.hoverIndex) {
      this.hoverIndex = bestIndex;
      this.refreshAllSuspects();
    }

    let submitHover = false;
    if (this.tableSubmit && this.tableSubmit.zone && gameState.selectedSuspect !== null) {
      const bounds = this.tableSubmit.zone.getBounds();
      const submitDistance = Phaser.Math.Distance.Between(centerX, centerY, bounds.centerX, bounds.centerY);
      submitHover = submitDistance < 140;
    }
    if (submitHover !== this.tableSubmitReticleHover) {
      this.tableSubmitReticleHover = submitHover;
      this.refreshTableSubmitButtonVisual();
    }
  }

  refreshTableSubmitButtonVisual() {
    if (!this.tableSubmit) {
      return;
    }

    const actionable = Boolean(gameState.canAccuse && gameState.selectedSuspect !== null);
    const hovered = Boolean(this.tableSubmitPointerHover || this.tableSubmitReticleHover);
    const active = actionable && hovered;

    this.tableSubmit.inner.setFillStyle(actionable ? (active ? 0xa53f21 : 0x7d301d) : 0x3a201a, 0.94);
    this.tableSubmit.back.setFillStyle(actionable ? 0x2f130f : 0x23120f, 0.92);
    this.tableSubmit.back.setStrokeStyle(2, active ? 0xffddb0 : actionable ? 0xffa76a : 0x8b6a56, active ? 1 : 0.62);
    this.tableSubmit.shadow.setFillStyle(0x0a0404, actionable ? (active ? 0.46 : 0.38) : 0.28);
    this.tableSubmit.label.setColor(actionable ? (active ? "#fff1d7" : "#ffdcb8") : "#a18a79");
    this.tableSubmit.zone.input.cursor = actionable ? "pointer" : "default";
  }

  refreshAllSuspects() {
    this.suspects.forEach((suspect) => this.refreshSuspectVisual(suspect.index));
  }

  refreshSuspectVisual(index) {
    const suspect = this.suspects[index];
    if (!suspect) {
      return;
    }

    const hovered = this.hoverIndex === index;
    const selected = gameState.selectedSuspect === index;
    const speaking = this.activeSpeakerIndex === index;
    const locked = suspect.locked;

    suspect.container.alpha = locked ? 0.45 : 1;

    let glowAlpha = 0.1;
    let strokeColor = 0x8d4f34;
    let strokeAlpha = 0.56;
    let strokeWidth = 2;

    if (hovered) {
      glowAlpha = Math.max(glowAlpha, 0.38);
      strokeColor = 0xffba7d;
      strokeAlpha = 0.98;
      strokeWidth = 3;
    }

    if (selected) {
      glowAlpha = Math.max(glowAlpha, 0.5);
      strokeColor = 0xffddab;
      strokeAlpha = 1;
      strokeWidth = 3;
    }

    if (speaking) {
      const pulse = 0.22 + Math.abs(Math.sin(this.time.now / 150)) * 0.3;
      glowAlpha = Math.max(glowAlpha, 0.33 + pulse);
      strokeColor = 0xff8b5c;
      strokeAlpha = 1;
      strokeWidth = 3;
    }

    if (locked && !selected && !speaking) {
      glowAlpha *= 0.35;
    }

    suspect.glow.setAlpha(glowAlpha);
    suspect.frame.setStrokeStyle(strokeWidth, strokeColor, strokeAlpha);
  }

  requestMouseLock() {
    if (this.isMouseLocked()) {
      return;
    }
    const canvas = this.game.canvas;
    if (!canvas || !canvas.requestPointerLock) {
      setSubtitle("Pointer lock not supported by this browser.");
      return;
    }
    const maybePromise = canvas.requestPointerLock();
    if (maybePromise && typeof maybePromise.catch === "function") {
      maybePromise.catch(() => {
        this.handlePointerLockError?.();
      });
    }
  }

  exitMouseLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  isMouseLocked() {
    return document.pointerLockElement === this.game.canvas;
  }

  getLookResistance(axisValue, axisLimit) {
    const axisNorm = clamp(Math.abs(axisValue) / Math.max(axisLimit, 1), 0, 1);
    const curved = Math.pow(axisNorm, this.edgeResistanceCurve);
    return clamp(1 - (1 - this.edgeResistanceMin) * curved, this.edgeResistanceMin, 1);
  }

  getPitchNorm(pitchValue) {
    if (pitchValue >= 0) {
      return clamp(pitchValue / Math.max(this.maxPitchDown, 1), -1, 1);
    }
    const upNorm = clamp(pitchValue / Math.max(this.maxPitchUp, 1), -1, 1);
    return upNorm * this.upLookVisualFactor;
  }

  ensurePanoramaTexture() {
    const key = "panorama-strip";
    if (this.textures.exists(key)) {
      return;
    }

    const width = 1024;
    const height = 256;
    const g = this.add.graphics();
    const topColor = Phaser.Display.Color.ValueToColor(0x2b0d09);
    const bottomColor = Phaser.Display.Color.ValueToColor(0x100404);

    for (let y = 0; y < height; y += 8) {
      const t = y / (height - 1);
      const r = Math.floor(Phaser.Math.Linear(topColor.red, bottomColor.red, t));
      const gr = Math.floor(Phaser.Math.Linear(topColor.green, bottomColor.green, t));
      const b = Math.floor(Phaser.Math.Linear(topColor.blue, bottomColor.blue, t));
      g.fillStyle(Phaser.Display.Color.GetColor(r, gr, b), 1);
      g.fillRect(0, y, width, 8);
    }

    for (let x = 0; x < width; x += 96) {
      const towerHeight = 140 + Math.floor((Math.sin(x * 0.012) + 1) * 28);
      const topY = height - towerHeight;
      g.fillStyle(0x2a120e, 0.95);
      g.fillRect(x, topY, 62, towerHeight);

      g.fillStyle(0xff904f, 0.09);
      g.fillRect(x + 8, topY + 14, 44, 10);
      g.fillRect(x + 12, topY + 46, 36, 7);
      g.fillRect(x + 10, topY + 74, 40, 9);
    }

    for (let x = 0; x < width; x += 192) {
      g.fillStyle(0x5e2f1f, 0.82);
      g.fillRect(x, height - 166, 14, 166);
      g.fillStyle(0xffa25f, 0.26);
      g.fillRect(x + 4, height - 156, 6, 146);
    }

    for (let x = 0; x < width; x += 256) {
      g.fillStyle(0xff9e5a, 0.18);
      g.fillRect(x, 104 + Math.floor(Math.sin(x * 0.02) * 12), 140, 3);
    }

    g.generateTexture(key, width, height);
    g.destroy();
  }

  createVentFan(x, y, direction) {
    const container = this.add.container(x, y);
    const casing = this.add.circle(0, 0, 44, 0x1e100d, 0.95);
    casing.setStrokeStyle(3, 0x8a4d2e, 0.5);
    const inner = this.add.circle(0, 0, 30, 0x2d1712, 0.95);
    inner.setStrokeStyle(2, 0xff9158, 0.24);

    const blades = [];
    for (let blade = 0; blade < 4; blade += 1) {
      const rect = this.add.rectangle(0, 0, 8, 36, 0x6c3b25, 0.9);
      rect.setAngle(blade * 45);
      blades.push(rect);
    }

    const cap = this.add.circle(0, 0, 6, 0x170907, 1);
    container.add([casing, inner, ...blades, cap]);
    this.tweens.add({
      targets: container,
      angle: direction > 0 ? 360 : -360,
      duration: 2200,
      repeat: -1,
    });
    return container;
  }

  createFogPuffs() {
    for (let index = 0; index < 16; index += 1) {
      const puff = this.add.ellipse(
        Phaser.Math.Between(-760, 760),
        Phaser.Math.Between(-200, 220),
        Phaser.Math.Between(120, 260),
        Phaser.Math.Between(26, 68),
        0xffb883,
        Phaser.Math.FloatBetween(0.03, 0.09)
      );
      puff.setAngle(Phaser.Math.Between(-8, 8));
      this.bgLayer.add(puff);
      this.tweens.add({
        targets: puff,
        x: puff.x + Phaser.Math.Between(-150, 150),
        y: puff.y + Phaser.Math.Between(-26, 26),
        alpha: { from: puff.alpha, to: puff.alpha * 0.45 },
        duration: Phaser.Math.Between(3300, 5600),
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    }
  }
}

window.addEventListener("load", init);
