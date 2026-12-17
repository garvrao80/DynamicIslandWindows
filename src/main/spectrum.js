const FFT = require("fft.js");

// WASAPI process loopback delivers 48 kHz interleaved stereo PCM16.
// Keep left and right separate, including for out-of-phase recordings.
const size = 2048;
const hop = 1536;
const edges = [35, 90, 145, 230, 360, 540, 820, 1250, 1900, 2900, 4500, 7500, 14000]
  .map(hz => Math.round(hz * size / 48000));
const bands = edges.length - 1;
// Preserve the original stereo pair for Mini/Glance, followed by a
// double-resolution pair for the expanded player. Both use the same FFT.
const fineBands = bands * 2;
const frameSize = 2 * (bands + fineBands);
const hann = Float32Array.from({length:size}, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / size));

function createSpectrum(send) {
  const fft = new FFT(size);
  const samples = [new Float32Array(size), new Float32Array(size)];
  const input = new Float32Array(size);
  const output = fft.createComplexArray();
  const power = new Float32Array(frameSize);
  let cursor = 0, pending = 0, reference = 0;

  function analyze() {
    let peak = 0;
    for (let channel = 0; channel < 2; channel++) {
      for (let i = 0; i < size; i++) input[i] = samples[channel][(cursor + i) % size] * hann[i];
      fft.realTransform(output, input);
      for (let band = 0; band < bands; band++) {
        const split = Math.round((edges[band] + edges[band+1]) / 2);
        let energy = 0, lower = 0;
        for (let i = edges[band]; i < edges[band + 1]; i++) {
          if (i === split) lower = energy;
          energy += output[2*i] ** 2 + output[2*i+1] ** 2;
        }
        // Slight treble lift; a slow shared reference preserves stereo balance.
        const gain = (1 + band * .12) * 4 / size;
        const value = Math.sqrt(energy) * gain;
        power[channel * bands + band] = value;
        const fine = 2 * bands + channel * fineBands + 2 * band;
        power[fine] = Math.sqrt(lower) * gain;
        power[fine+1] = Math.sqrt(energy - lower) * gain;
        peak = Math.max(peak, value);
      }
    }
    reference = Math.max(.006, peak, reference * .978);
    const frame = new Uint8Array(frameSize);
    for (let i = 0; i < frame.length; i++) {
      const amplitude = Math.max(0, power[i] - .00025) / reference;
      frame[i] = Math.round(255 * Math.min(1, amplitude ** .54));
    }
    send(frame);
  }

  return chunk => {
    for (let i = 0; i + 3 < chunk.length; i += 4) {
      samples[0][cursor] = chunk.readInt16LE(i) / 32768;
      samples[1][cursor] = chunk.readInt16LE(i+2) / 32768;
      cursor = (cursor + 1) % size;
      if (++pending === hop) {
        pending = 0;
        analyze();
      }
    }
  };
}

module.exports = { createSpectrum, bands, fineBands, frameSize };
