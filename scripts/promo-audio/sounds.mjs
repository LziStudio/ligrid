import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rate = 48000;
const turn = 2 * Math.PI;
const samples = (seconds) => Math.round(seconds * rate);
const sine = (hz, time) => Math.sin(turn * hz * time);
const decay = (time, length) => Math.exp(-time / length);

function noiseSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 31 - 1;
  };
}

function sound(seconds, sample) {
  const length = samples(seconds);
  const signal = new Float32Array(length);
  for (let index = 0; index < length; index++) {
    signal[index] = sample(index / rate) * Math.min(1, (length - 1 - index) / samples(0.004));
  }
  return signal;
}

function tap() {
  const noise = noiseSource(12345);
  let phase = 0, previous = 0;
  return sound(0.05, (time) => {
    phase += turn * (1300 + 600 * decay(time, 0.006)) / rate;
    const white = noise(), edge = white - previous;
    previous = white;
    const envelope = Math.min(1, time / 0.0008) * decay(time, 0.011);
    return envelope * (Math.sin(phase) + 0.25 * Math.sin(2 * phase)) + 0.3 * edge * decay(time, 0.0015);
  });
}

function pop(step) {
  const pitch = 880 * 2 ** (step / 6);
  let phase = 0;
  return sound(0.14, (time) => {
    phase += turn * pitch * (1 - 0.38 * decay(time, 0.014)) / rate;
    return Math.min(1, time / 0.003) * decay(time, 0.035) * (Math.sin(phase) + 0.18 * Math.sin(2 * phase));
  });
}

function contact(time, pitch, length, noise) {
  if (time < 0) return 0;
  const strike = noise() * decay(time, 0.0015);
  const shell = sine(pitch, time) + 0.69 * sine(1.79 * pitch, time) + 0.37 * sine(2.94 * pitch, time);
  return Math.min(1, time / 0.00045) * (strike + shell * decay(time, length));
}

function key(pitch, length, seed) {
  const noise = noiseSource(seed);
  return sound(0.058, (time) => contact(time, pitch, length, noise) + 0.22 * contact(time - 0.012, pitch * 1.31, 0.003, noise));
}

function lid(pitch, delay, weight) {
  const noise = noiseSource(3281);
  return sound(0.105, (time) => {
    const edge = contact(time, pitch, 0.007, noise);
    const body = contact(time - delay, pitch * 0.43, 0.016, noise);
    const bounce = contact(time - delay * 2.7, pitch * 0.86, 0.004, noise);
    return edge + weight * body + 0.18 * bounce;
  });
}

function slide(inward, seed) {
  const noise = noiseSource(seed);
  const duration = inward ? 0.48 : 0.41;
  let fast = 0, slow = 0;
  return sound(duration, (time) => {
    const progress = time / duration;
    const motion = inward ? progress : 1 - progress;
    const hz = 560 + 2400 * motion ** 2;
    const white = noise();
    fast += (white - fast) * (1 - Math.exp(-turn * hz / rate));
    slow += (white - slow) * (1 - Math.exp(-turn * hz * 0.32 / rate));
    const envelope = Math.sin(Math.PI * motion ** 2.2) ** 1.35;
    return (fast - slow) * envelope;
  });
}

function chime(time, hz) {
  if (time < 0) return 0;
  const attack = 1 - decay(time, 0.002);
  const body = sine(hz, time) * decay(time, 0.106);
  const sheen = (0.35 * sine(hz * 2, time) + 0.12 * sine(hz * 3.01, time)) * decay(time, 0.045);
  return attack * (body + sheen);
}

function logo() {
  const noise = noiseSource(573);
  return sound(0.76, (time) => {
    const seat = contact(time, 655, 0.011, noise) + 0.85 * contact(time - 0.007, 256, 0.028, noise);
    const bass = Math.min(1, time / 0.003) * sine(130.81, time) * decay(time, 0.054);
    const notes = chime(time - 0.025, 783.99) + 0.9 * chime(time - 0.222, 1046.5);
    return 0.55 * seat + 0.72 * bass + 0.81 * notes;
  });
}

function buildSounds() {
  const library = {
    tap: [tap()],
    tick: [key(1650, 0.003, 33)],
    key0: [key(1120, 0.004, 74)],
    key1: [key(1270, 0.0034, 94)],
    key2: [key(1020, 0.0045, 81)],
    enter: [key(525, 0.009, 829)],
    open: [lid(1460, 0.006, 0.66)],
    close: [lid(1050, 0.009, 1.18)],
    gather: [slide(true, 758)],
    logo: [logo()],
  };
  for (let step = 0; step < 5; step++) library[`pop${step}`] = [pop(step)];
  const center = slide(false, 546);
  library.spread = [801, 167].map((seed) => {
    const side = slide(false, seed);
    return center.map((value, index) => {
      const width = Math.min(1, index / samples(0.17));
      return value * (1 - 0.6 * width) + side[index] * width;
    });
  });
  for (const channels of Object.values(library)) {
    let peak = 0;
    for (const channel of channels) for (const value of channel) peak = Math.max(peak, Math.abs(value));
    for (const channel of channels) {
      for (let index = 0; index < channel.length; index++) channel[index] *= 0.95 / peak;
    }
  }
  return library;
}

function writeWav(file, channels) {
  const stride = channels.length * 2;
  const bytes = channels[0].length * stride;
  const wav = Buffer.alloc(44 + bytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + bytes, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(channels.length, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * stride, 28);
  wav.writeUInt16LE(stride, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(bytes, 40);
  channels.forEach((channel, number) => {
    for (let index = 0; index < channel.length; index++) {
      const value = channel[index];
      if (!Number.isFinite(value) || Math.abs(value) > 1) throw new Error(`音频超出范围 ${file} @ ${index}`);
      wav.writeInt16LE(Math.round(value * 32767), 44 + stride * index + number * 2);
    }
  });
  fs.writeFileSync(file, wav);
}

export function renderEffects(directory, { frames, fps, cues }) {
  const library = buildSounds();
  const track = Array.from({ length: 2 }, () => new Float32Array(samples(frames / fps)));
  for (const [frame, name, gain] of cues) {
    const start = samples(frame / fps);
    const clip = library[name];
    if (!Number.isInteger(frame) || frame < 0 || !Array.isArray(clip) || !Number.isFinite(gain) || start + clip[0].length > track[0].length) {
      throw new Error(`无效提示音 ${name} @ ${frame}`);
    }
    track.forEach((channel, number) => {
      const source = clip[number] ?? clip[0];
      const level = clip.length === 1 ? gain * Math.SQRT1_2 : gain;
      for (let index = 0; index < source.length; index++) channel[start + index] += source[index] * level;
    });
  }
  fs.mkdirSync(directory, { recursive: true });
  for (const [name, channels] of Object.entries(library)) writeWav(path.join(directory, `${name}.wav`), channels);
  writeWav(path.join(directory, 'ligrid-sfx.wav'), track);
  console.log(`${cues.length} 次提示音 · ${frames} 帧 · ${rate} Hz → ${directory}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const score = JSON.parse(fs.readFileSync(new URL('./cues.json', import.meta.url), 'utf8'));
  renderEffects(path.resolve('out/promo-sfx'), score);
}
