// Isolate the native audio driver and DSP from the player. Only band levels
// leave this process. Never fall back to system audio or microphone input.
const { LoopbackCapture } = require("loopback-capture");
const { createSpectrum } = require("./spectrum");

const pid = Number(process.argv[2]);
if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error("Missing Spotify process");
const capture = new LoopbackCapture();
capture.start(pid, createSpectrum(frame => process.parentPort.postMessage(frame)));
setInterval(() => {
  if (capture.lastError) process.exit(1);
}, 1500);
