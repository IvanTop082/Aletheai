"use strict";

worker.onMessage(function (msg) {
  worker.postMessage({ ok: true, type: "response", echo: msg });
});
