"use strict";

worker.onMessage(function (msg) {
  worker.postMessage({ ok: true, echo: msg });
});
