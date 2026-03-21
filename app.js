"use strict";

const DESIGN_WIDTH = 1280;
const DESIGN_HEIGHT = 720;

const ASSET_PATHS = {
  room: "src/stage1/assets/background/tavern-room.png",
  table: "src/stage1/assets/table/round-table.png",
  suspectsBase: [
    "src/stage1/assets/characters/pig.png",
    "src/stage1/assets/characters/cat.png",
    "src/stage1/assets/characters/bull.png",
    "src/stage1/assets/characters/rabbit.png",
    "src/stage1/assets/characters/dog.png",
  ],
  suspectsBlink: [
    "src/stage1/assets/characters/pigblink.png",
    "src/stage1/assets/characters/catblink.png",
    "src/stage1/assets/characters/bullblink.png",
    "src/stage1/assets/characters/rabbitblink.png",
    "src/stage1/assets/characters/dogblink.png",
  ],
  suspectsTalk: [
    "src/stage1/assets/characters/pigtalk.png",
    "src/stage1/assets/characters/cattalk.png",
    "src/stage1/assets/characters/bulltalk.png",
    "src/stage1/assets/characters/rabbittalk.png",
    "src/stage1/assets/characters/dogtalk.png",
  ],
};

const CASE_TEMPLATE = {
  topic: "Computer Science",
  difficulty: "Medium",
  suspects: [
    { name: "Pip Tallow", species: "Pig", badge: "PG" },
    { name: "Mira Nightwhisk", species: "Cat", badge: "CT" },
    { name: "Bram Ironhorn", species: "Bull", badge: "BL" },
    { name: "Nox Hopper", species: "Rabbit", badge: "RB" },
    { name: "Rook Emberpaw", species: "Dog", badge: "DG" },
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

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(list) {
  for (let index = list.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const temp = list[index];
    list[index] = list[swapIndex];
    list[swapIndex] = temp;
  }
  return list;
}

function makeRound() {
  const suspects = CASE_TEMPLATE.suspects.map((suspect) => ({
    name: suspect.name,
    species: suspect.species,
    badge: suspect.badge,
  }));
  const truths = shuffle(CASE_TEMPLATE.trueStatements.slice());
  const imposterIndex = randomInt(0, suspects.length - 1);
  const statements = [];
  let truthCursor = 0;

  for (let index = 0; index < suspects.length; index += 1) {
    if (index === imposterIndex) {
      statements.push(CASE_TEMPLATE.falseStatement);
    } else {
      const fallback = CASE_TEMPLATE.trueStatements[truthCursor % CASE_TEMPLATE.trueStatements.length];
      statements.push(truths[truthCursor] || fallback);
      truthCursor += 1;
    }
  }

  return {
    topic: CASE_TEMPLATE.topic,
    difficulty: CASE_TEMPLATE.difficulty,
    suspects,
    statements,
    imposterIndex,
    explanation: CASE_TEMPLATE.explanation,
    misconceptionCategory: CASE_TEMPLATE.misconceptionCategory,
  };
}

class ImposterProtocolMiniGame {
  constructor() {
    this.systemInfo = wx.getSystemInfoSync ? wx.getSystemInfoSync() : {};
    this.viewWidth = this.systemInfo.screenWidth || DESIGN_WIDTH;
    this.viewHeight = this.systemInfo.screenHeight || DESIGN_HEIGHT;
    this.dpr = this.systemInfo.pixelRatio || 1;
    this.safeTop = (this.systemInfo.safeArea && this.systemInfo.safeArea.top) || 0;
    this.safeBottom =
      (this.systemInfo.safeArea && this.viewHeight - this.systemInfo.safeArea.bottom) || 0;

    this.canvas = wx.createCanvas();
    this.ctx = this.canvas.getContext("2d");
    this.canvas.width = Math.floor(this.viewWidth * this.dpr);
    this.canvas.height = Math.floor(this.viewHeight * this.dpr);
    this.ctx.scale(this.dpr, this.dpr);

    this.screen = "boot";
    this.subtitle = "Preparing session...";
    this.statusLine = "Loading mini-game runtime";
    this.loadingProgress = 0;
    this.assetsLoaded = 0;
    this.assetsTotal = 0;
    this.assetFailures = [];

    this.assets = {
      room: null,
      table: null,
      suspectsBase: [],
      suspectsBlink: [],
      suspectsTalk: [],
    };

    this.score = 0;
    this.streak = 0;
    this.roundCount = 0;
    this.selectedSuspect = null;
    this.canAccuse = false;
    this.round = null;
    this.result = null;
    this.activeSpeakerIndex = -1;

    this.yaw = 0;
    this.pitch = 0;
    this.yawTarget = 0;
    this.pitchTarget = 0;
    this.maxYaw = 265;
    this.maxPitchUp = 34;
    this.maxPitchDown = 146;
    this.upLookVisualFactor = 0.45;
    this.sensitivityX = 0.34;
    this.sensitivityY = 0.22;
    this.edgeResistanceMin = 0.36;
    this.edgeResistanceCurve = 2.2;
    this.lookFollowActive = 0.54;
    this.lookFollowIdle = 0.32;
    this.characterSizeMultiplier = 2.5;
    this.hoveredSuspect = -1;

    this.talkingSuspectIndex = -1;
    this.talkEndsAt = 0;
    this.nextMouthToggleAt = 0;
    this.mouthOpenFrame = false;
    this.statementsRevealed = [];
    this.revealedCount = 0;
    this.suspectBlink = [];

    this.interact = {
      startButton: null,
      submitButton: null,
      lookToggleButton: null,
      nextButton: null,
      backButton: null,
      suspects: [],
    };

    this.touch = {
      active: false,
      lastX: 0,
      lastY: 0,
      startX: 0,
      startY: 0,
      startTime: 0,
      moved: 0,
    };

    this.hidden = false;
    this.lastFrameTime = 0;
    this.pointer = {
      x: this.viewWidth * 0.5,
      y: this.viewHeight * 0.5,
    };
    this.pointerLockAvailable = false;
    this.pointerLocked = false;
    this.pointerLockRejected = false;
    this.pointerLockRequestInFlight = false;
    this.pointerLockTargets = [];
    this.activePointerLockTarget = null;
    this.fallbackMouseLookEnabled = false;
    this.touchLookEnabled = true;
    this.mouseSensitivityX = 0.9;
    this.mouseSensitivityY = 0.7;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.wxMouseLastX = null;
    this.wxMouseLastY = null;
    this.preferWxMouseMove = false;
    this.lastWxMouseMoveAt = 0;
    this.lastLookInputAt = 0;
    this.pointerLockLastFailAt = 0;
    this.pointerLockChangeHandler = null;
    this.desktopMouseMoveHandler = null;
    this.desktopClickHandler = null;
    this.desktopMouseTrackHandler = null;
    this.desktopKeyDownHandler = null;

    this.resetBlinkTimers(Date.now());
    this.bindLifecycle();
    this.bindDesktopInput();
    this.bindWxMouseMove();
    this.bindTouch();
    this.setupUpdateManager();
    this.beginLoad();
    this.loop = this.loop.bind(this);
    this.requestNextFrame();
  }

  bindLifecycle() {
    if (wx.onHide) {
      wx.onHide(() => {
        this.hidden = true;
      });
    }
    if (wx.onShow) {
      wx.onShow(() => {
        this.hidden = false;
        this.lastFrameTime = 0;
      });
    }
    if (wx.onMemoryWarning) {
      wx.onMemoryWarning(() => {
        this.statusLine = "Memory pressure detected - continuing in low memory mode.";
      });
    }
  }

  setupUpdateManager() {
    if (!wx.getUpdateManager) {
      return;
    }
    const manager = wx.getUpdateManager();
    manager.onUpdateReady(() => {
      wx.showModal({
        title: "Update available",
        content: "A new version is ready. Restart now?",
        success: (res) => {
          if (res.confirm) {
            manager.applyUpdate();
          }
        },
      });
    });
  }

  bindDesktopInput() {
    if (
      typeof document === "undefined" ||
      !this.canvas ||
      typeof this.canvas.addEventListener !== "function"
    ) {
      return;
    }

    const candidates = [document.body, document.documentElement, this.canvas];
    this.pointerLockTargets = candidates.filter((element) => {
      if (!element) {
        return false;
      }
      const fn =
        element.requestPointerLock ||
        element.mozRequestPointerLock ||
        element.webkitRequestPointerLock;
      return typeof fn === "function";
    });
    this.pointerLockAvailable = this.pointerLockTargets.length > 0;

    // On desktop we use pointer lock + delta movement, not drag-to-pan touch look.
    this.touchLookEnabled = false;

    this.pointerLockChangeHandler = () => {
      const lockedElement =
        document.pointerLockElement ||
        document.mozPointerLockElement ||
        document.webkitPointerLockElement ||
        null;
      const locked = Boolean(lockedElement);
      this.pointerLocked = locked;
      this.activePointerLockTarget = lockedElement;
      if (locked) {
        this.pointerLockRequestInFlight = false;
        this.pointerLockRejected = false;
        this.fallbackMouseLookEnabled = false;
        this.setDesktopCursorHidden(true);
      } else if (this.fallbackMouseLookEnabled && this.screen === "play") {
        this.setDesktopCursorHidden(true);
      } else {
        this.setDesktopCursorHidden(false);
      }
      if (this.screen === "play") {
        this.subtitle = locked
          ? "Mouse look locked. Move mouse to turn your head. Press Esc to release."
          : "Mouse look unlocked. Click LOCK MOUSE LOOK to re-enter.";
      }
    };
    this.desktopMouseMoveHandler = (event) => {
      this.onDesktopMouseMove(event);
    };
    this.desktopMouseTrackHandler = (event) => {
      const point = this.clientToView(event.clientX, event.clientY);
      const wxStale = Date.now() - this.lastWxMouseMoveAt > 180;
      if (!this.preferWxMouseMove || wxStale) {
        this.onFallbackMouseMove(point.x, point.y);
      }
      this.pointer.x = point.x;
      this.pointer.y = point.y;
    };
    this.desktopClickHandler = (event) => {
      this.onDesktopClick(event);
    };
    this.desktopKeyDownHandler = (event) => {
      if (event.key === "Escape" && this.pointerLocked) {
        this.exitPointerLock();
      }
    };

    if (this.pointerLockAvailable) {
      document.addEventListener("pointerlockchange", this.pointerLockChangeHandler);
      document.addEventListener("mozpointerlockchange", this.pointerLockChangeHandler);
      document.addEventListener("webkitpointerlockchange", this.pointerLockChangeHandler);
    } else {
      this.fallbackMouseLookEnabled = true;
    }
    document.addEventListener("mousemove", this.desktopMouseMoveHandler);
    document.addEventListener("mousemove", this.desktopMouseTrackHandler);
    document.addEventListener("keydown", this.desktopKeyDownHandler);
    this.canvas.addEventListener("click", this.desktopClickHandler);
  }

  setDesktopCursorHidden(hidden) {
    if (this.canvas && this.canvas.style) {
      this.canvas.style.cursor = hidden ? "none" : "default";
    }
    if (typeof document !== "undefined" && document.body && document.body.style) {
      document.body.style.cursor = hidden ? "none" : "";
    }
  }

  bindWxMouseMove() {
    if (typeof wx === "undefined" || typeof wx.onMouseMove !== "function") {
      return;
    }

    // Prefer native mini-game mouse deltas when available.
    this.preferWxMouseMove = true;

    wx.onMouseMove((event) => {
      if (this.screen !== "play") {
        this.wxMouseLastX = null;
        this.wxMouseLastY = null;
        return;
      }
      this.lastWxMouseMoveAt = Date.now();
      if (!this.pointerLocked && !this.fallbackMouseLookEnabled) {
        return;
      }

      let dx = 0;
      let dy = 0;
      const hasMovement = typeof event.movementX === "number" || typeof event.movementY === "number";
      if (hasMovement) {
        dx = event.movementX || 0;
        dy = event.movementY || 0;
      } else {
        const currentX =
          typeof event.clientX === "number" ? event.clientX :
          typeof event.x === "number" ? event.x :
          null;
        const currentY =
          typeof event.clientY === "number" ? event.clientY :
          typeof event.y === "number" ? event.y :
          null;
        if (currentX === null || currentY === null) {
          return;
        }
        if (this.wxMouseLastX === null || this.wxMouseLastY === null) {
          this.wxMouseLastX = currentX;
          this.wxMouseLastY = currentY;
          return;
        }
        dx = currentX - this.wxMouseLastX;
        dy = currentY - this.wxMouseLastY;
        this.wxMouseLastX = currentX;
        this.wxMouseLastY = currentY;
      }

      if (dx === 0 && dy === 0) {
        return;
      }

      const widthNorm = DESIGN_WIDTH / Math.max(this.viewWidth, 1);
      const heightNorm = DESIGN_HEIGHT / Math.max(this.viewHeight, 1);
      const baseX = this.pointerLocked ? this.mouseSensitivityX : this.mouseSensitivityX * 0.55;
      const baseY = this.pointerLocked ? this.mouseSensitivityY : this.mouseSensitivityY * 0.55;
      this.applyLookDelta(dx, dy, baseX, baseY, widthNorm, heightNorm);
    });
  }

  requestPointerLock() {
    const now = Date.now();
    if (
      !this.pointerLockAvailable ||
      this.pointerLocked ||
      this.pointerLockRequestInFlight
    ) {
      return;
    }
    if (now - this.pointerLockLastFailAt < 1000) {
      return;
    }
    this.pointerLockRequestInFlight = true;
    const target = this.pointerLockTargets[0];
    if (!target) {
      this.pointerLockRequestInFlight = false;
      this.handlePointerLockFailure(new Error("No pointer lock targets available."));
      return;
    }
    const requestFn =
      target.requestPointerLock ||
      target.mozRequestPointerLock ||
      target.webkitRequestPointerLock;
    if (typeof requestFn !== "function") {
      this.pointerLockRequestInFlight = false;
      this.handlePointerLockFailure(new Error("Pointer lock request function not available."));
      return;
    }

    try {
      const result = requestFn.call(target);
      if (result && typeof result.then === "function") {
        result
          .then(() => {
            this.pointerLockRequestInFlight = false;
          })
          .catch((error) => {
            this.handlePointerLockFailure(error);
          });
        return;
      }
      this.pointerLockRequestInFlight = false;
    } catch (error) {
      this.handlePointerLockFailure(error);
    }
  }

  exitPointerLock() {
    if (typeof document === "undefined" || !this.pointerLocked) {
      return;
    }
    const exitFn =
      document.exitPointerLock ||
      document.mozExitPointerLock ||
      document.webkitExitPointerLock;
    if (typeof exitFn === "function") {
      exitFn.call(document);
    }
    this.pointerLockRequestInFlight = false;
  }

  onDesktopMouseMove(event) {
    if (!this.pointerLocked || this.screen !== "play") {
      return;
    }
    const dx = event.movementX || event.mozMovementX || event.webkitMovementX || 0;
    const dy = event.movementY || event.mozMovementY || event.webkitMovementY || 0;
    this.applyLookDelta(dx, dy, this.mouseSensitivityX, this.mouseSensitivityY, 1, 1);
  }

  onDesktopClick(event) {
    if (!this.canvas) {
      return;
    }
    if (this.screen === "play" && !this.pointerLocked) {
      if (this.pointerLockAvailable && !this.pointerLockRejected) {
        this.requestPointerLock();
        // First click in gameplay should enter look mode (lock cursor), not select UI.
        return;
      }
      const centerX = this.viewWidth * 0.5;
      const centerY = this.viewHeight * 0.5;
      this.handleTap(centerX, centerY);
      return;
    }
    let x = this.viewWidth * 0.5;
    let y = this.viewHeight * 0.5;
    if (!this.pointerLocked) {
      const point = this.clientToView(event.clientX, event.clientY);
      x = point.x;
      y = point.y;
      this.pointer.x = x;
      this.pointer.y = y;
    }
    this.handleTap(x, y);
  }

  onFallbackMouseMove(viewX, viewY) {
    if (!this.fallbackMouseLookEnabled || this.pointerLocked || this.screen !== "play") {
      this.lastMouseX = viewX;
      this.lastMouseY = viewY;
      return;
    }

    if (this.lastMouseX === null || this.lastMouseY === null) {
      this.lastMouseX = viewX;
      this.lastMouseY = viewY;
      return;
    }

    const dx = viewX - this.lastMouseX;
    const dy = viewY - this.lastMouseY;
    this.lastMouseX = viewX;
    this.lastMouseY = viewY;

    const widthNorm = DESIGN_WIDTH / Math.max(this.viewWidth, 1);
    const heightNorm = DESIGN_HEIGHT / Math.max(this.viewHeight, 1);
    this.applyLookDelta(dx, dy, this.mouseSensitivityX * 0.5, this.mouseSensitivityY * 0.5, widthNorm, heightNorm);
  }

  handlePointerLockFailure(error) {
    this.pointerLockRequestInFlight = false;
    this.pointerLockLastFailAt = Date.now();
    this.pointerLockRejected = true;
    this.pointerLocked = false;
    this.fallbackMouseLookEnabled = true;
    this.setDesktopCursorHidden(this.screen === "play");
    this.subtitle =
      "Pointer lock blocked by this runtime. Using fallback mouse look (move mouse, no click-hold).";
  }

  clientToView(clientX, clientY) {
    if (!this.canvas || typeof this.canvas.getBoundingClientRect !== "function") {
      return { x: clientX, y: clientY };
    }
    const rect = this.canvas.getBoundingClientRect();
    const localX = clamp(clientX - rect.left, 0, rect.width);
    const localY = clamp(clientY - rect.top, 0, rect.height);
    const x = (localX / Math.max(rect.width, 1)) * this.viewWidth;
    const y = (localY / Math.max(rect.height, 1)) * this.viewHeight;
    return { x, y };
  }

  applyLookDelta(dx, dy, sensitivityX, sensitivityY, widthNorm, heightNorm) {
    this.lastLookInputAt = Date.now();
    const yawResistance = this.getLookResistance(this.yawTarget, this.maxYaw);
    this.yawTarget = clamp(
      this.yawTarget + dx * sensitivityX * widthNorm * yawResistance,
      -this.maxYaw,
      this.maxYaw
    );
    this.pitchTarget = clamp(
      this.pitchTarget + dy * sensitivityY * heightNorm,
      -this.maxPitchUp,
      this.maxPitchDown
    );
  }

  getAimPoint() {
    if (this.pointerLocked || (this.fallbackMouseLookEnabled && this.screen === "play")) {
      return { x: this.viewWidth * 0.5, y: this.viewHeight * 0.5 };
    }
    return { x: this.pointer.x, y: this.pointer.y };
  }

  bindTouch() {
    wx.onTouchStart((event) => {
      const touch = event.touches && event.touches[0];
      if (!touch) {
        return;
      }
      this.touch.active = true;
      this.touch.startX = touch.clientX;
      this.touch.startY = touch.clientY;
      this.touch.lastX = touch.clientX;
      this.touch.lastY = touch.clientY;
      this.touch.startTime = Date.now();
      this.touch.moved = 0;
    });

    wx.onTouchMove((event) => {
      if (!this.touch.active) {
        return;
      }
      const touch = event.touches && event.touches[0];
      if (!touch) {
        return;
      }

      const dx = touch.clientX - this.touch.lastX;
      const dy = touch.clientY - this.touch.lastY;

      this.touch.moved += Math.abs(dx) + Math.abs(dy);
      this.touch.lastX = touch.clientX;
      this.touch.lastY = touch.clientY;

      if (this.screen !== "play" || !this.touchLookEnabled) {
        return;
      }

      const widthNorm = DESIGN_WIDTH / Math.max(this.viewWidth, 1);
      const heightNorm = DESIGN_HEIGHT / Math.max(this.viewHeight, 1);
      this.applyLookDelta(dx, dy, this.sensitivityX, this.sensitivityY, widthNorm, heightNorm);
    });

    const endTouch = (event) => {
      if (!this.touch.active) {
        return;
      }

      const changed = event.changedTouches && event.changedTouches[0];
      const endX = changed ? changed.clientX : this.touch.lastX;
      const endY = changed ? changed.clientY : this.touch.lastY;
      const duration = Date.now() - this.touch.startTime;
      const wasTap = duration < 260 && this.touch.moved < 16;

      this.touch.active = false;
      if (wasTap && !this.pointerLockAvailable) {
        this.handleTap(endX, endY);
      }
    };

    wx.onTouchEnd(endTouch);
    wx.onTouchCancel(() => {
      this.touch.active = false;
    });
  }

  beginLoad() {
    this.screen = "boot";
    this.subtitle = "Downloading game package...";
    this.statusLine = "Booting core assets";
    this.loadingProgress = 0;

    const startAssetLoad = () => this.loadAssets();
    if (!wx.loadSubpackage) {
      startAssetLoad();
      return;
    }

    const initialPackageName = "stage1";
    const loadTask = wx.loadSubpackage({
      name: initialPackageName,
      success: () => {
        this.statusLine = `${initialPackageName} package loaded.`;
        this.loadingProgress = 0.08;
        this.preloadSecondarySubpackages();
        startAssetLoad();
      },
      fail: () => {
        this.statusLine = `Subpackage ${initialPackageName} failed, trying direct asset load.`;
        startAssetLoad();
      },
    });

    if (loadTask && loadTask.onProgressUpdate) {
      loadTask.onProgressUpdate((res) => {
        this.loadingProgress = clamp(((res.progress || 0) / 100) * 0.5, 0, 0.5);
        this.statusLine = `Downloading ${initialPackageName} package ${res.progress || 0}%`;
      });
    }
  }

  preloadSecondarySubpackages() {
    if (!wx.preDownloadSubpackage && !wx.loadSubpackage) {
      return;
    }
    const names = ["stage2", "moduleB"];
    for (let index = 0; index < names.length; index += 1) {
      const name = names[index];
      if (wx.preDownloadSubpackage) {
        wx.preDownloadSubpackage({
          name,
          success: () => {},
          fail: () => {},
        });
      } else if (wx.loadSubpackage) {
        wx.loadSubpackage({
          name,
          success: () => {},
          fail: () => {},
        });
      }
    }
  }

  loadAssets() {
    const assetList = [{ key: "room", path: ASSET_PATHS.room }, { key: "table", path: ASSET_PATHS.table }];
    for (let index = 0; index < ASSET_PATHS.suspectsBase.length; index += 1) {
      assetList.push({ key: `suspect-base-${index}`, path: ASSET_PATHS.suspectsBase[index] });
      assetList.push({ key: `suspect-blink-${index}`, path: ASSET_PATHS.suspectsBlink[index], optional: true });
      assetList.push({ key: `suspect-talk-${index}`, path: ASSET_PATHS.suspectsTalk[index], optional: true });
    }

    this.assetsTotal = assetList.length;
    this.assetsLoaded = 0;
    this.assetFailures = [];
    this.statusLine = "Loading images...";

    assetList.forEach((asset) => {
      const image = wx.createImage();
      image.onload = () => {
        this.onAssetLoaded(asset, image);
      };
      image.onerror = () => {
        this.onAssetFailed(asset);
      };
      image.src = asset.path;
    });
  }

  onAssetLoaded(asset, image) {
    const key = asset.key;
    if (key === "room") {
      this.assets.room = image;
    } else if (key === "table") {
      this.assets.table = image;
    } else if (key.indexOf("suspect-base-") === 0) {
      const suspectIndex = Number(key.split("-")[2]);
      this.assets.suspectsBase[suspectIndex] = image;
    } else if (key.indexOf("suspect-blink-") === 0) {
      const suspectIndex = Number(key.split("-")[2]);
      this.assets.suspectsBlink[suspectIndex] = image;
    } else if (key.indexOf("suspect-talk-") === 0) {
      const suspectIndex = Number(key.split("-")[2]);
      this.assets.suspectsTalk[suspectIndex] = image;
    }
    this.assetsLoaded += 1;
    this.loadingProgress = 0.5 + (this.assetsLoaded / Math.max(this.assetsTotal, 1)) * 0.5;
    this.statusLine = `Loaded ${this.assetsLoaded}/${this.assetsTotal} assets`;
    this.finishLoadIfReady();
  }

  onAssetFailed(asset) {
    const key = asset.key;
    this.assetsLoaded += 1;
    if (!asset.optional) {
      this.assetFailures.push(key);
    }
    this.loadingProgress = 0.5 + (this.assetsLoaded / Math.max(this.assetsTotal, 1)) * 0.5;
    this.statusLine = asset.optional
      ? `Optional asset missing: ${key}`
      : `Asset failed: ${key}`;
    this.finishLoadIfReady();
  }

  finishLoadIfReady() {
    if (this.assetsLoaded < this.assetsTotal) {
      return;
    }
    this.screen = "start";
    this.subtitle = "Tap Start Round to begin the interrogation.";
    this.statusLine =
      this.assetFailures.length === 0
        ? "All assets ready."
        : `Loaded with ${this.assetFailures.length} fallback assets`;
  }

  requestNextFrame() {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(this.loop);
      return;
    }
    setTimeout(() => this.loop(Date.now()), 16);
  }

  loop(timeMs) {
    if (!this.hidden) {
      if (!this.lastFrameTime) {
        this.lastFrameTime = timeMs || Date.now();
      }
      const now = timeMs || Date.now();
      const dt = clamp((now - this.lastFrameTime) / 1000, 0, 0.05);
      this.lastFrameTime = now;
      this.update(now, dt);
      this.draw(now);
    }
    this.requestNextFrame();
  }

  update(now) {
    const recentLookInput = Date.now() - this.lastLookInputAt < 120;
    const activelyLooking =
      (this.screen === "play" && this.pointerLocked) ||
      (this.screen === "play" && this.touchLookEnabled && this.touch.active) ||
      (this.screen === "play" && this.fallbackMouseLookEnabled && recentLookInput);
    const follow = activelyLooking ? this.lookFollowActive : this.lookFollowIdle;
    this.yaw = lerp(this.yaw, this.yawTarget, follow);
    this.pitch = lerp(this.pitch, this.pitchTarget, follow);
    this.updateDialogue(now);
    this.updateSuspectBlink(now);
  }

  updateDialogue(now) {
    if (!this.round || this.screen !== "play") {
      return;
    }

    if (this.talkingSuspectIndex !== -1) {
      if (now >= this.nextMouthToggleAt) {
        this.mouthOpenFrame = !this.mouthOpenFrame;
        this.nextMouthToggleAt = now + 120;
      }
      if (now >= this.talkEndsAt) {
        this.talkingSuspectIndex = -1;
        this.mouthOpenFrame = false;
        this.activeSpeakerIndex = -1;
      }
    } else {
      this.mouthOpenFrame = false;
    }

    if (!this.canAccuse && this.revealedCount >= this.round.suspects.length && this.talkingSuspectIndex === -1) {
      this.activeSpeakerIndex = -1;
      this.canAccuse = true;
      this.subtitle = "All statements heard. Select a suspect, then press SUBMIT ACCUSATION.";
    }
  }

  triggerSuspectSpeech(index, now) {
    if (!this.round || this.canAccuse) {
      return;
    }
    const safeNow = now || Date.now();
    const speaker = this.round.suspects[index];
    const statement = this.round.statements[index];
    this.activeSpeakerIndex = index;
    this.talkingSuspectIndex = index;
    this.mouthOpenFrame = true;
    this.nextMouthToggleAt = safeNow + 120;
    const duration = clamp(1600 + statement.length * 20, 2000, 5400);
    this.talkEndsAt = safeNow + duration;

    if (!this.statementsRevealed[index]) {
      this.statementsRevealed[index] = true;
      this.revealedCount += 1;
    }

    this.subtitle = `${speaker.name}: "${statement}"`;
  }

  updateSuspectBlink(now) {
    if (!this.suspectBlink || this.suspectBlink.length !== CASE_TEMPLATE.suspects.length) {
      this.resetBlinkTimers(now);
    }
    for (let index = 0; index < this.suspectBlink.length; index += 1) {
      if (index === this.talkingSuspectIndex) {
        continue;
      }
      const blink = this.suspectBlink[index];
      if (!blink) {
        continue;
      }
      if (now >= blink.until && now >= blink.nextAt) {
        // Keep blinks readable; short flashes were too subtle.
        blink.until = now + randomInt(180, 320);
        blink.nextAt = now + randomInt(700, 1700);
      }
    }
  }

  resetBlinkTimers(now) {
    const startAt = now || Date.now();
    this.suspectBlink = CASE_TEMPLATE.suspects.map(() => ({
      until: 0,
      nextAt: startAt + randomInt(160, 900),
    }));
  }
  handleTap(x, y) {
    if (this.screen === "boot") {
      return;
    }

    if (this.screen === "start") {
      if (this.pointInRect(x, y, this.interact.startButton)) {
        this.startRound();
      }
      return;
    }

    if (this.screen === "result") {
      if (this.pointInRect(x, y, this.interact.nextButton)) {
        this.startRound();
        return;
      }
      if (this.pointInRect(x, y, this.interact.backButton)) {
        this.screen = "start";
        this.subtitle = "Tap Start Round to begin the interrogation.";
        this.setDesktopCursorHidden(false);
      }
      return;
    }

    if (this.screen !== "play") {
      return;
    }

    if (this.pointInRect(x, y, this.interact.lookToggleButton)) {
      if (this.pointerLocked) {
        this.exitPointerLock();
      } else {
        if (this.pointerLockRejected) {
          this.pointerLockRejected = false;
          this.subtitle = "Retrying mouse lock...";
        }
        this.requestPointerLock();
      }
      return;
    }

    if (this.canAccuse && this.selectedSuspect !== null && this.pointInRect(x, y, this.interact.submitButton)) {
      this.submitAccusation();
      return;
    }

    const suspectHitIndex = this.findSuspectHit(x, y);
    if (suspectHitIndex === -1) {
      if (!this.canAccuse) {
        const remaining = Math.max(0, CASE_TEMPLATE.suspects.length - this.revealedCount);
        this.subtitle = remaining > 0
          ? `Click ${remaining} suspect${remaining === 1 ? "" : "s"} to hear statements.`
          : "Select a suspect, then press SUBMIT ACCUSATION.";
      }
      return;
    }

    if (!this.canAccuse) {
      this.triggerSuspectSpeech(suspectHitIndex, Date.now());
      return;
    }

    this.selectedSuspect = suspectHitIndex;
    const suspectName = this.round && this.round.suspects[suspectHitIndex]
      ? this.round.suspects[suspectHitIndex].name
      : "suspect";
    this.subtitle = `Selected ${suspectName}. Tap SUBMIT ACCUSATION on the table.`;
  }

  findSuspectHit(x, y) {
    for (let index = this.interact.suspects.length - 1; index >= 0; index -= 1) {
      const suspectHit = this.interact.suspects[index];
      if (this.pointInRect(x, y, suspectHit.rect)) {
        return suspectHit.index;
      }
    }
    return -1;
  }

  pointInRect(x, y, rect) {
    if (!rect) {
      return false;
    }
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  startRound() {
    this.round = makeRound();
    this.roundCount += 1;
    this.selectedSuspect = null;
    this.canAccuse = false;
    this.result = null;
    this.screen = "play";
    this.subtitle = "Click each suspect to hear their statement.";
    this.activeSpeakerIndex = -1;
    this.talkingSuspectIndex = -1;
    this.talkEndsAt = 0;
    this.nextMouthToggleAt = 0;
    this.mouthOpenFrame = false;
    this.statementsRevealed = this.round.suspects.map(() => false);
    this.revealedCount = 0;
    this.resetBlinkTimers(Date.now());
    this.yawTarget = 0;
    this.pitchTarget = 0;
    this.hoveredSuspect = -1;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.wxMouseLastX = null;
    this.wxMouseLastY = null;
    if (this.pointerLockAvailable && !this.pointerLockRejected) {
      this.requestPointerLock();
    } else if (this.fallbackMouseLookEnabled) {
      this.setDesktopCursorHidden(true);
    }
  }

  submitAccusation() {
    if (!this.round || !this.canAccuse || this.selectedSuspect === null) {
      this.subtitle = "Choose a suspect before submitting.";
      return;
    }
    const correct = this.selectedSuspect === this.round.imposterIndex;
    const imposter = this.round.suspects[this.round.imposterIndex];
    const accused = this.round.suspects[this.selectedSuspect];

    if (correct) {
      this.streak += 1;
      this.score += 120 + (this.streak - 1) * 30;
    } else {
      this.streak = 0;
      this.score = Math.max(0, this.score - 50);
    }

    this.result = {
      correct,
      imposterName: imposter.name,
      accusedName: accused.name,
      explanation: this.round.explanation,
      misconceptionCategory: this.round.misconceptionCategory,
    };
    if (this.pointerLocked) {
      this.exitPointerLock();
    }
    this.setDesktopCursorHidden(false);
    this.canAccuse = false;
    this.activeSpeakerIndex = this.round.imposterIndex;
    this.screen = "result";
    this.subtitle = correct
      ? `Correct. ${imposter.name} was the imposter.`
      : `Incorrect. ${imposter.name} was the imposter.`;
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

  getSuspectFrame(index, now) {
    const basePortrait = this.assets.suspectsBase[index] || null;
    const blinkPortrait = this.assets.suspectsBlink[index] || null;
    const talkPortrait = this.assets.suspectsTalk[index] || null;

    const isTalking =
      this.screen === "play" &&
      this.talkingSuspectIndex === index &&
      this.mouthOpenFrame &&
      this.activeSpeakerIndex === index &&
      now < this.talkEndsAt;
    if (isTalking && talkPortrait) {
      return talkPortrait;
    }

    const blink = this.suspectBlink[index];
    const isBlinking =
      this.screen === "play" &&
      this.talkingSuspectIndex !== index &&
      !!blink &&
      now < blink.until;
    if (isBlinking && blinkPortrait) {
      return blinkPortrait;
    }

    return basePortrait || blinkPortrait || talkPortrait;
  }

  draw(now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewWidth, this.viewHeight);

    this.interact.suspects = [];
    this.interact.submitButton = null;
    this.interact.lookToggleButton = null;
    this.interact.startButton = null;
    this.interact.nextButton = null;
    this.interact.backButton = null;
    this.hoveredSuspect = -1;

    this.drawBackground();
    this.drawPlayScene(now);
    this.drawHud();

    if (this.screen === "boot") {
      this.drawBootOverlay();
    } else if (this.screen === "start") {
      this.drawStartOverlay();
    } else if (this.screen === "result") {
      this.drawResultOverlay();
    }
  }

  drawBackground() {
    const ctx = this.ctx;
    const yawNorm = this.yaw / this.maxYaw;
    const pitchNorm = this.getPitchNorm(this.pitch);

    if (this.assets.room) {
      const image = this.assets.room;
      const coverScale = Math.max(this.viewWidth / image.width, this.viewHeight / image.height) * 1.3;
      const drawW = image.width * coverScale;
      const drawH = image.height * coverScale;
      const shiftX = -yawNorm * 150;
      const shiftY = -pitchNorm * 46;
      const drawX = (this.viewWidth - drawW) * 0.5 + shiftX;
      const drawY = (this.viewHeight - drawH) * 0.5 + shiftY - 24;
      ctx.drawImage(image, drawX, drawY, drawW, drawH);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, this.viewHeight);
      grad.addColorStop(0, "#2a130d");
      grad.addColorStop(1, "#120806");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
    }

    // Intentionally removed translucent scene wash/gradient overlays.
  }
  drawPlayScene(now) {
    const ctx = this.ctx;
    const sceneScale = Math.min(this.viewWidth / DESIGN_WIDTH, this.viewHeight / DESIGN_HEIGHT);
    const centerX = this.viewWidth * 0.5;
    const centerY = this.viewHeight * 0.5;
    const yawNorm = this.yaw / this.maxYaw;
    const pitchNorm = this.getPitchNorm(this.pitch);
    const viewportHeightFactor = clamp(DESIGN_HEIGHT / Math.max(this.viewHeight, 1), 1, 1.35);
    const portraitBaseScale = this.characterSizeMultiplier * viewportHeightFactor;
    const suspectShiftX = -yawNorm * 420 * sceneScale;
    const suspectShiftY = -pitchNorm * 110 * sceneScale;
    const tableShiftX = -yawNorm * 540 * sceneScale;
    const tableShiftY = -pitchNorm * 140 * sceneScale;
    const foregroundShiftX = -yawNorm * 620 * sceneScale;
    const foregroundShiftY = -pitchNorm * 165 * sceneScale;
    const aimPoint = this.getAimPoint();
    const bobT = now * 0.0018;

    const seats = [
      { x: -705, y: 570, scale: 1.35, depth: 1.1 },
      { x: -400, y: 400, scale: 0.98, depth: 0.92 },
      { x: 0, y: 400, scale: 1.18, depth: 0.84 },
      { x: 420, y: 356, scale: 0.98, depth: 0.92 },
      { x: 705, y: 570, scale: 1.30, depth: 1.1 },
    ];

    // Draw Cat first, then Pig, so Pig appears above Cat on overlap.
    const renderOrder = [1, 0, 2, 3, 4];
    for (let drawIndex = 0; drawIndex < renderOrder.length; drawIndex += 1) {
      const index = renderOrder[drawIndex];
      const seat = seats[index];
      const seatScale = seat.scale;
      const idleBob = Math.sin(bobT + index * 0.9) * 2.4 * sceneScale;
      const depthFactor = seat.depth;
      const px = centerX + seat.x * sceneScale + suspectShiftX * depthFactor;
      const py = centerY + seat.y * sceneScale + suspectShiftY * depthFactor + idleBob;

      const suspectData = this.round ? this.round.suspects[index] : CASE_TEMPLATE.suspects[index];
      const portrait = this.getSuspectFrame(index, now);
      let rect;
      if (portrait) {
        const targetHeight = portraitBaseScale * seatScale * 182 * sceneScale;
        const drawScale = targetHeight / portrait.height;
        const drawW = portrait.width * drawScale;
        const drawH = portrait.height * drawScale;
        const drawX = px - drawW * 0.5;
        const drawY = py - drawH;
        const hovered = this.screen === "play" && this.pointInRect(aimPoint.x, aimPoint.y, {
          x: drawX + drawW * 0.11,
          y: drawY + drawH * 0.05,
          w: drawW * 0.78,
          h: drawH * 0.9,
        });

        if (hovered) {
          this.hoveredSuspect = index;
        }

        // Intentionally removed translucent speaker glow ellipse.

        ctx.drawImage(portrait, drawX, drawY, drawW, drawH);

        rect = {
          x: drawX + drawW * 0.11,
          y: drawY + drawH * 0.05,
          w: drawW * 0.78,
          h: drawH * 0.9,
        };
      } else {
        const fallbackW = 120 * sceneScale * seatScale;
        const fallbackH = 180 * sceneScale * seatScale;
        const drawX = px - fallbackW * 0.5;
        const drawY = py - fallbackH;
        ctx.fillStyle = "#925835";
        ctx.fillRect(drawX, drawY, fallbackW, fallbackH);
        rect = { x: drawX, y: drawY, w: fallbackW, h: fallbackH };
      }

      if (this.screen === "play") {
        this.interact.suspects.push({ index, rect });
      }

      if (this.selectedSuspect === index || this.hoveredSuspect === index) {
        ctx.strokeStyle =
          this.selectedSuspect === index ? "#ffe0bb" : "#ffbc82";
        ctx.lineWidth = Math.max(2, 2.5 * sceneScale);
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      }

      const nameY = Math.max(this.safeTop + 44 * sceneScale, rect.y - 24 * sceneScale);
      this.drawLabel(
        px,
        nameY,
        suspectData.name.toUpperCase(),
        Math.max(11, 13 * sceneScale),
        "#1b0a08",
        "#ffad6d"
      );
      this.drawLabel(
        px,
        nameY + 20 * sceneScale,
        suspectData.species,
        Math.max(11, 12 * sceneScale),
        "#1b0a08",
        "#ffad6d"
      );
    }

    const tableCenterX = centerX + tableShiftX;
    const tableCenterY = centerY + 160 * sceneScale + tableShiftY;
    if (this.assets.table) {
      const table = this.assets.table;
      const tableScale = (1550 / table.width) * sceneScale;
      const tableW = table.width * tableScale;
      const tableH = table.height * tableScale;
      const tableX = tableCenterX - tableW * 0.5;
      const tableY = tableCenterY - tableH * 0.57;
      ctx.drawImage(table, tableX, tableY, tableW, tableH);
    }

    const submitActive = this.screen === "play" && this.canAccuse && this.selectedSuspect !== null;
    const btnW = 252 * sceneScale;
    const btnH = 56 * sceneScale;
    const btnX = tableCenterX - btnW * 0.5;
    const btnY = centerY + 94 * sceneScale + tableShiftY - btnH * 0.5;
    this.interact.submitButton = { x: btnX, y: btnY, w: btnW, h: btnH };

    this.roundRect(btnX, btnY, btnW, btnH, 8 * sceneScale, submitActive ? "#2f130f" : "#23120f");
    this.strokeRoundRect(btnX, btnY, btnW, btnH, 8 * sceneScale, submitActive ? "#ffddb0" : "#8b6a56", Math.max(1.5, 2 * sceneScale));
    this.roundRect(
      btnX + 8 * sceneScale,
      btnY + 7 * sceneScale,
      btnW - 16 * sceneScale,
      btnH - 14 * sceneScale,
      6 * sceneScale,
      submitActive ? "#7d301d" : "#3a201a"
    );
    ctx.fillStyle = submitActive ? "#fff1d7" : "#aa8f7b";
    ctx.font = `${Math.max(9, 10 * sceneScale)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SUBMIT ACCUSATION", tableCenterX, btnY + btnH * 0.5);

    // Intentionally removed translucent foreground ellipse overlays.
  }
  drawHud() {
    const ctx = this.ctx;
    const pad = 16;
    ctx.fillStyle = "#190807";
    ctx.fillRect(12, this.safeTop + 10, 260, 68);
    ctx.strokeStyle = "#ffa660";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(12, this.safeTop + 10, 260, 68);

    ctx.fillStyle = "#ffeacf";
    ctx.font = "13px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("Imposter Protocol", 24, this.safeTop + 20);

    ctx.fillStyle = "#d7b28f";
    ctx.font = "12px sans-serif";
    ctx.fillText("Luffa Mini-Game Build", 24, this.safeTop + 40);

    const rightW = 222;
    const rightX = this.viewWidth - rightW - pad;
    const rightY = this.safeTop + 10;
    ctx.fillStyle = "#190807";
    ctx.fillRect(rightX, rightY, rightW, 68);
    ctx.strokeStyle = "#ffa660";
    ctx.strokeRect(rightX, rightY, rightW, 68);

    ctx.fillStyle = "#f6e4cb";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`Score: ${this.score}`, rightX + 12, rightY + 14);
    ctx.fillText(`Streak: ${this.streak}`, rightX + 12, rightY + 31);
    ctx.fillText(`Round: ${this.roundCount}`, rightX + 12, rightY + 48);

    if (this.screen === "play" && this.pointerLockAvailable) {
      const lookBtnW = 222;
      const lookBtnH = 38;
      const lookBtnX = rightX;
      const lookBtnY = rightY + 76;
      this.interact.lookToggleButton = { x: lookBtnX, y: lookBtnY, w: lookBtnW, h: lookBtnH };
      this.roundRect(lookBtnX, lookBtnY, lookBtnW, lookBtnH, 7, "#2c1411");
      this.strokeRoundRect(lookBtnX, lookBtnY, lookBtnW, lookBtnH, 7, "#ffab67", 1.6);
      ctx.fillStyle = "#ffe6cc";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let lookBtnText = "LOCK MOUSE LOOK";
      if (this.pointerLocked) {
        lookBtnText = "EXIT MOUSE LOOK (ESC)";
      } else if (this.pointerLockRejected) {
        lookBtnText = "RETRY MOUSE LOCK";
      }
      ctx.fillText(lookBtnText, lookBtnX + lookBtnW * 0.5, lookBtnY + lookBtnH * 0.5);
    }

    if (this.screen === "play" && this.fallbackMouseLookEnabled) {
      ctx.fillStyle = "#ffc491";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("Mouse-look mode: fallback (no pointer lock)", rightX + 10, rightY + 76);
    }

    if (this.screen === "play") {
      const reticleX = this.viewWidth * 0.5;
      const reticleY = this.viewHeight * 0.5;
      ctx.strokeStyle = "#ffe5c9";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(reticleX - 10, reticleY);
      ctx.lineTo(reticleX + 10, reticleY);
      ctx.moveTo(reticleX, reticleY - 10);
      ctx.lineTo(reticleX, reticleY + 10);
      ctx.stroke();
      ctx.fillStyle = "#ffe5c9";
      ctx.beginPath();
      ctx.arc(reticleX, reticleY, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSubtitle() {
    const ctx = this.ctx;
    const h = 78;
    const y = this.viewHeight - h - Math.max(10, this.safeBottom + 8);
    ctx.fillStyle = "#0f0605";
    ctx.fillRect(14, y, this.viewWidth - 28, h);
    ctx.strokeStyle = "#ffad71";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(14, y, this.viewWidth - 28, h);

    ctx.fillStyle = "#ffe7cc";
    ctx.font = "15px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    this.wrapText(this.subtitle, 30, y + 16, this.viewWidth - 64, 19);
  }

  drawBootOverlay() {
    const ctx = this.ctx;
    ctx.fillStyle = "#060202";
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const panelW = Math.min(520, this.viewWidth * 0.82);
    const panelH = 190;
    const panelX = (this.viewWidth - panelW) * 0.5;
    const panelY = (this.viewHeight - panelH) * 0.5;
    this.roundRect(panelX, panelY, panelW, panelH, 10, "#140807");
    this.strokeRoundRect(panelX, panelY, panelW, panelH, 10, "#ffab67", 2);

    ctx.fillStyle = "#ffe7cc";
    ctx.font = "22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("Booting Imposter Protocol", this.viewWidth * 0.5, panelY + 22);

    const barX = panelX + 38;
    const barY = panelY + 90;
    const barW = panelW - 76;
    const barH = 20;
    this.roundRect(barX, barY, barW, barH, 6, "#2c1210");
    this.roundRect(barX + 2, barY + 2, (barW - 4) * this.loadingProgress, barH - 4, 5, "#d4653b");

    ctx.fillStyle = "#deb89a";
    ctx.font = "14px sans-serif";
    ctx.fillText(this.statusLine, this.viewWidth * 0.5, panelY + 124);
  }

  drawStartOverlay() {
    const ctx = this.ctx;
    ctx.fillStyle = "#080303";
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const panelW = Math.min(620, this.viewWidth * 0.86);
    const panelH = 270;
    const panelX = (this.viewWidth - panelW) * 0.5;
    const panelY = (this.viewHeight - panelH) * 0.5;
    this.roundRect(panelX, panelY, panelW, panelH, 12, "#180908");
    this.strokeRoundRect(panelX, panelY, panelW, panelH, 12, "#ffab67", 2);

    ctx.fillStyle = "#ffd8ba";
    ctx.font = "16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("First-Person Interrogation", this.viewWidth * 0.5, panelY + 24);

    ctx.fillStyle = "#fff1df";
    ctx.font = "30px sans-serif";
    ctx.fillText("Imposter Protocol", this.viewWidth * 0.5, panelY + 50);

    ctx.fillStyle = "#e2bd9d";
    ctx.font = "16px sans-serif";
    const briefing = this.pointerLockAvailable
      ? "Press Start Round to lock cursor. Move mouse to look, click suspects to hear statements, then submit on the table button."
      : "Touch and drag to look around, tap suspects to hear statements, then submit on the table button.";
    this.wrapText(
      briefing,
      panelX + 38,
      panelY + 104,
      panelW - 76,
      22,
      "center"
    );

    const btnW = 280;
    const btnH = 56;
    const btnX = this.viewWidth * 0.5 - btnW * 0.5;
    const btnY = panelY + panelH - 84;
    this.interact.startButton = { x: btnX, y: btnY, w: btnW, h: btnH };
    this.roundRect(btnX, btnY, btnW, btnH, 9, "#84311c");
    this.strokeRoundRect(btnX, btnY, btnW, btnH, 9, "#ffcda0", 2);
    ctx.fillStyle = "#fff0dc";
    ctx.font = "20px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Start Round", this.viewWidth * 0.5, btnY + btnH * 0.5);
  }

  drawResultOverlay() {
    const ctx = this.ctx;
    const result = this.result || {
      correct: false,
      imposterName: "Unknown",
      accusedName: "Unknown",
      explanation: "",
      misconceptionCategory: "",
    };

    ctx.fillStyle = "#070202";
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const panelW = Math.min(700, this.viewWidth * 0.9);
    const panelH = 360;
    const panelX = (this.viewWidth - panelW) * 0.5;
    const panelY = (this.viewHeight - panelH) * 0.5;
    this.roundRect(panelX, panelY, panelW, panelH, 12, "#160807");
    this.strokeRoundRect(panelX, panelY, panelW, panelH, 12, "#ffab67", 2);

    ctx.fillStyle = result.correct ? "#b6ffca" : "#ffbcb8";
    ctx.font = "20px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(result.correct ? "Accusation Confirmed" : "Accusation Failed", this.viewWidth * 0.5, panelY + 22);

    ctx.fillStyle = "#fff0dd";
    ctx.font = "26px sans-serif";
    ctx.fillText(
      result.correct ? `You exposed ${result.imposterName}` : `${result.accusedName} was innocent`,
      this.viewWidth * 0.5,
      panelY + 56
    );

    ctx.fillStyle = "#e8c7a8";
    ctx.font = "16px sans-serif";
    this.wrapText(
      `${result.imposterName} was the imposter. ${result.explanation}`,
      panelX + 30,
      panelY + 108,
      panelW - 60,
      22,
      "left"
    );

    ctx.fillStyle = "#cfad8f";
    ctx.font = "15px sans-serif";
    ctx.fillText(`Misconception: ${result.misconceptionCategory}`, this.viewWidth * 0.5, panelY + 216);

    const nextW = 220;
    const nextH = 52;
    const nextX = panelX + panelW * 0.5 - nextW - 14;
    const nextY = panelY + panelH - 82;
    this.interact.nextButton = { x: nextX, y: nextY, w: nextW, h: nextH };
    this.roundRect(nextX, nextY, nextW, nextH, 9, "#80311f");
    this.strokeRoundRect(nextX, nextY, nextW, nextH, 9, "#ffcda0", 2);
    ctx.fillStyle = "#fff1de";
    ctx.font = "18px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Next Round", nextX + nextW * 0.5, nextY + nextH * 0.5);

    const backW = 220;
    const backH = 52;
    const backX = panelX + panelW * 0.5 + 14;
    const backY = nextY;
    this.interact.backButton = { x: backX, y: backY, w: backW, h: backH };
    this.roundRect(backX, backY, backW, backH, 9, "#2c1411");
    this.strokeRoundRect(backX, backY, backW, backH, 9, "#ffcda0", 2);
    ctx.fillStyle = "#ffe5cb";
    ctx.fillText("Back To Briefing", backX + backW * 0.5, backY + backH * 0.5);
  }
  drawLabel(x, y, text, fontSize, fill, stroke) {
    const ctx = this.ctx;
    ctx.font = `${fontSize}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const width = Math.max(90, ctx.measureText(text).width + 18);
    const height = Math.max(18, fontSize + 8);
    this.roundRect(x - width * 0.5, y - height * 0.5, width, height, 4, fill);
    this.strokeRoundRect(x - width * 0.5, y - height * 0.5, width, height, 4, stroke, 1);
    ctx.fillStyle = "#ffe9cf";
    ctx.fillText(text, x, y + 1);
  }

  wrapText(text, x, y, maxWidth, lineHeight, align) {
    const ctx = this.ctx;
    const words = String(text || "").split(" ");
    let line = "";
    let lineY = y;
    const alignMode = align || "left";
    ctx.textAlign = alignMode;

    for (let i = 0; i < words.length; i += 1) {
      const testLine = line ? `${line} ${words[i]}` : words[i];
      const metrics = ctx.measureText(testLine).width;
      if (metrics > maxWidth && line) {
        const drawX = alignMode === "center" ? x + maxWidth * 0.5 : x;
        ctx.fillText(line, drawX, lineY);
        line = words[i];
        lineY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) {
      const drawX = alignMode === "center" ? x + maxWidth * 0.5 : x;
      ctx.fillText(line, drawX, lineY);
    }
  }

  roundRect(x, y, w, h, r, fillStyle) {
    const ctx = this.ctx;
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }

  strokeRoundRect(x, y, w, h, r, strokeStyle, lineWidth) {
    const ctx = this.ctx;
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

}

if (typeof wx !== "undefined") {
  // eslint-disable-next-line no-new
  new ImposterProtocolMiniGame();
}
