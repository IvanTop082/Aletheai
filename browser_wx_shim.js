"use strict";

(function bootstrapWxShim() {
  if (typeof window === "undefined") {
    return;
  }
  if (window.wx) {
    return;
  }

  const listeners = {
    touchstart: [],
    touchmove: [],
    touchend: [],
    touchcancel: [],
    hide: [],
    show: [],
    memorywarning: [],
  };

  let screenCanvas = null;

  function emit(type, payload) {
    const queue = listeners[type] || [];
    for (let i = 0; i < queue.length; i += 1) {
      try {
        queue[i](payload);
      } catch (error) {
        console.error(error);
      }
    }
  }

  function toTouch(touchLike, fallbackId) {
    if (!touchLike) {
      return null;
    }
    return {
      identifier: typeof touchLike.identifier === "number" ? touchLike.identifier : fallbackId || 0,
      clientX: touchLike.clientX || 0,
      clientY: touchLike.clientY || 0,
      pageX: touchLike.pageX || touchLike.clientX || 0,
      pageY: touchLike.pageY || touchLike.clientY || 0,
    };
  }

  function buildTouchEventPayload(domEvent, type) {
    const domTouches = domEvent.touches ? Array.from(domEvent.touches) : [];
    const domChanged = domEvent.changedTouches ? Array.from(domEvent.changedTouches) : [];
    const touches = domTouches.map((touch, index) => toTouch(touch, index)).filter(Boolean);
    const changedTouches = domChanged.map((touch, index) => toTouch(touch, index)).filter(Boolean);
    return {
      type,
      timeStamp: Date.now(),
      touches,
      changedTouches,
    };
  }

  function bindTouchEvents(canvas) {
    if (!canvas || canvas.__wxTouchBound) {
      return;
    }
    canvas.__wxTouchBound = true;

    const options = { passive: false };

    canvas.addEventListener("touchstart", (event) => {
      event.preventDefault();
      emit("touchstart", buildTouchEventPayload(event, "touchstart"));
    }, options);

    canvas.addEventListener("touchmove", (event) => {
      event.preventDefault();
      emit("touchmove", buildTouchEventPayload(event, "touchmove"));
    }, options);

    canvas.addEventListener("touchend", (event) => {
      event.preventDefault();
      emit("touchend", buildTouchEventPayload(event, "touchend"));
    }, options);

    canvas.addEventListener("touchcancel", (event) => {
      event.preventDefault();
      emit("touchcancel", buildTouchEventPayload(event, "touchcancel"));
    }, options);
  }

  function ensureCanvasMounted() {
    if (screenCanvas) {
      return screenCanvas;
    }

    const canvas = document.createElement("canvas");
    canvas.id = "imposter-protocol-canvas";
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.touchAction = "none";

    const mount = document.getElementById("gameContainer") || document.body;
    mount.innerHTML = "";
    mount.appendChild(canvas);

    bindTouchEvents(canvas);
    screenCanvas = canvas;
    return screenCanvas;
  }

  function getSystemInfoSync() {
    const screenWidth = window.innerWidth || 1280;
    const screenHeight = window.innerHeight || 720;
    return {
      screenWidth,
      screenHeight,
      windowWidth: screenWidth,
      windowHeight: screenHeight,
      pixelRatio: window.devicePixelRatio || 1,
      safeArea: {
        left: 0,
        top: 0,
        right: screenWidth,
        bottom: screenHeight,
        width: screenWidth,
        height: screenHeight,
      },
    };
  }

  window.addEventListener("blur", () => emit("hide", {}));
  window.addEventListener("focus", () => emit("show", {}));

  window.wx = {
    getSystemInfoSync,
    createCanvas: ensureCanvasMounted,
    createImage: () => new Image(),
    onTouchStart: (handler) => {
      if (typeof handler === "function") {
        listeners.touchstart.push(handler);
      }
    },
    onTouchMove: (handler) => {
      if (typeof handler === "function") {
        listeners.touchmove.push(handler);
      }
    },
    onTouchEnd: (handler) => {
      if (typeof handler === "function") {
        listeners.touchend.push(handler);
      }
    },
    onTouchCancel: (handler) => {
      if (typeof handler === "function") {
        listeners.touchcancel.push(handler);
      }
    },
    onHide: (handler) => {
      if (typeof handler === "function") {
        listeners.hide.push(handler);
      }
    },
    onShow: (handler) => {
      if (typeof handler === "function") {
        listeners.show.push(handler);
      }
    },
    onMemoryWarning: (handler) => {
      if (typeof handler === "function") {
        listeners.memorywarning.push(handler);
      }
    },
    showModal: (options) => {
      const title = options && options.title ? `${options.title}\n` : "";
      const content = options && options.content ? options.content : "";
      const confirm = window.confirm(`${title}${content}`);
      if (options && typeof options.success === "function") {
        options.success({ confirm, cancel: !confirm });
      }
    },
  };

  window.GameGlobal = window;
})();
