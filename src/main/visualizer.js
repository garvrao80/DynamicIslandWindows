const path = require("node:path");
const os = require("node:os");
const { frameSize } = require("./spectrum");

const supported = process.platform === "win32" && process.arch === "x64" &&
  Number(os.release().split(".")[2]) >= 20348;

function createVisualizer(fork, send) {
  let child, target = 0, retryAt = 0;
  return function sync(pid) {
    if (pid !== target) {
      const old = child;
      child = null;
      target = pid;
      retryAt = 0;
      old?.kill();
    }
    if (!Number.isSafeInteger(pid) || pid <= 0 || child || Date.now() < retryAt) return;
    try {
      const worker = fork(path.join(__dirname, "spectrumWorker.js"), [String(pid)],
        {serviceName:"Lyrics Island visualizer", stdio:"ignore"});
      child = worker;
      worker.on("message", frame => {
        if (worker === child && frame instanceof Uint8Array && frame.length === frameSize) send(frame);
      });
      worker.once("exit", () => {
        if (worker !== child) return;
        child = null;
        retryAt = Date.now() + 15000;
      });
    } catch {
      // The optional effect must never delay or interrupt Spotify playback.
      retryAt = Date.now() + 15000;
    }
  };
}

module.exports = { supported, createVisualizer };
