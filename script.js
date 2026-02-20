'use strict';

// ─── Audio Context ───────────────────────────────────────────────────────────
let audioCtx;
function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

// ─── Visualizer ──────────────────────────────────────────────────────────────
const barsContainer = document.getElementById('bars');
const NUM_BARS = 40;
let barEls = [];
let analyser, dataArray;

for (let i = 0; i < NUM_BARS; i++) {
  const b = document.createElement('div');
  b.className = 'bar';
  barsContainer.appendChild(b);
  barEls.push(b);
}

function setupAnalyser() {
  const ctx = getAudioCtx();
  if (!analyser) {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.connect(ctx.destination);
    dataArray = new Uint8Array(analyser.frequencyBinCount);
  }
  return analyser;
}

function animateVisualizer() {
  requestAnimationFrame(animateVisualizer);
  if (!analyser) return;
  analyser.getByteFrequencyData(dataArray);
  const step = Math.floor(dataArray.length / NUM_BARS);
  barEls.forEach((bar, i) => {
    const val = dataArray[i * step] || 0;
    const h = Math.max(4, (val / 255) * 40);
    bar.style.height = h + 'px';
    const r = currentInstrument === 'piano' ? '232,201,106' :
              currentInstrument === 'guitar' ? '78,205,196' : '255,107,107';
    bar.style.background = `rgba(${r},${0.4 + (val/255)*0.6})`;
  });
}
animateVisualizer();

// ─── Note display popup ───────────────────────────────────────────────────────
const noteDisplay = document.getElementById('note-display');
let noteTimeout;

function showNote(text, color) {
  noteDisplay.textContent = text;
  noteDisplay.style.borderColor = color;
  noteDisplay.style.color = color;
  noteDisplay.classList.add('show');
  clearTimeout(noteTimeout);
  noteTimeout = setTimeout(() => noteDisplay.classList.remove('show'), 600);
}

// ─── Instrument state ─────────────────────────────────────────────────────────
let currentInstrument = 'piano';

// ─── Piano ────────────────────────────────────────────────────────────────────
const pianoNotes = [
  { key: 'q', note: 'C4', freq: 261.63, label: 'C4' },
  { key: 'w', note: 'D4', freq: 293.66, label: 'D4' },
  { key: 'e', note: 'E4', freq: 329.63, label: 'E4' },
  { key: 'r', note: 'F4', freq: 349.23, label: 'F4' },
  { key: 't', note: 'G4', freq: 392.00, label: 'G4' },
  { key: 'y', note: 'A4', freq: 440.00, label: 'A4' },
  { key: 'u', note: 'B4', freq: 493.88, label: 'B4' },
  { key: 'i', note: 'C5', freq: 523.25, label: 'C5' },
  { key: 'o', note: 'D5', freq: 587.33, label: 'D5' },
  { key: 'p', note: 'E5', freq: 659.25, label: 'E5' },
];

function playPiano(freq, note) {
  const ctx = getAudioCtx();
  const an = setupAnalyser();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(an);

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  gain.gain.setValueAtTime(0.6, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.5);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 2.5);

  // Add harmonics for richer piano tone
  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.connect(gain2);
  gain2.connect(an);
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, ctx.currentTime);
  gain2.gain.setValueAtTime(0.2, ctx.currentTime);
  gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
  osc2.start(ctx.currentTime);
  osc2.stop(ctx.currentTime + 1.5);


}

// Build piano UI
const pianoKeysEl = document.getElementById('piano-keys');
const pianoPadsEl = document.getElementById('piano-pads');

pianoNotes.forEach(n => {
  // Visual piano key
  const keyEl = document.createElement('div');
  keyEl.className = 'piano-key';
  keyEl.dataset.key = n.key;
  keyEl.innerHTML = `<span class="key-label">${n.key.toUpperCase()}</span><span class="note-label">${n.label}</span>`;
  keyEl.addEventListener('click', () => triggerPiano(n, keyEl));
  pianoKeysEl.appendChild(keyEl);

  // Pad
  const pad = document.createElement('div');
  pad.className = 'pad';
  pad.dataset.key = n.key;
  pad.innerHTML = `<span class="pad-key">${n.key.toUpperCase()}</span><span class="pad-note">${n.label}</span>`;
  pad.addEventListener('click', () => triggerPiano(n, keyEl));
  pianoPadsEl.appendChild(pad);
});

function triggerPiano(n, keyEl) {
  playPiano(n.freq, n.note);
  const pad = pianoPadsEl.querySelector(`[data-key="${n.key}"]`);
  [keyEl, pad].forEach(el => {
    if (!el) return;
    el.classList.add('active');
    setTimeout(() => el.classList.remove('active'), 300);
  });
}

// ─── Guitar ───────────────────────────────────────────────────────────────────
// Guitar standard tuning open strings + common chord notes
// Keys A S D F G H J K L = 9 keys
// Mapping: E2, A2, D3, G3, B3, E4 open strings + pentatonic fill notes
const guitarNotes = [
  { key: 'a', note: 'E2',  freq: 82.41,  label: 'E2',  string: 6, name: 'Low E Open' },
  { key: 's', note: 'A2',  freq: 110.00, label: 'A2',  string: 5, name: 'A Open' },
  { key: 'd', note: 'D3',  freq: 146.83, label: 'D3',  string: 4, name: 'D Open' },
  { key: 'f', note: 'G3',  freq: 196.00, label: 'G3',  string: 3, name: 'G Open' },
  { key: 'g', note: 'B3',  freq: 246.94, label: 'B3',  string: 2, name: 'B Open' },
  { key: 'h', note: 'E4',  freq: 329.63, label: 'E4',  string: 1, name: 'High E Open' },
  { key: 'j', note: 'A3',  freq: 220.00, label: 'A3',  string: 5, name: 'A Mid' },
  { key: 'k', note: 'D4',  freq: 293.66, label: 'D4',  string: 4, name: 'D Mid' },
  { key: 'l', note: 'G4',  freq: 392.00, label: 'G4',  string: 3, name: 'G Mid' },
];

// Karplus-Strong style guitar synthesis
function playGuitar(freq, note) {
  const ctx = getAudioCtx();
  const an = setupAnalyser();
  const sampleRate = ctx.sampleRate;
  const bufLen = Math.round(sampleRate / freq);
  const buf = ctx.createBuffer(1, sampleRate * 3, sampleRate);
  const data = buf.getChannelData(0);

  // Initialize with noise
  for (let i = 0; i < bufLen; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  // Karplus-Strong averaging
  for (let i = bufLen; i < data.length; i++) {
    data[i] = 0.996 * 0.5 * (data[i - bufLen] + data[i - bufLen + 1]);
  }

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.8, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 3);

  src.connect(gain);
  gain.connect(an);
  src.start(ctx.currentTime);
  src.stop(ctx.currentTime + 3);


}

// Build guitar visual strings
const guitarStringsEl = document.getElementById('guitar-strings');
const guitarStringNotes = [
  { name: 'E2', string: 6 },
  { name: 'A2', string: 5 },
  { name: 'D3', string: 4 },
  { name: 'G3', string: 3 },
  { name: 'B3', string: 2 },
  { name: 'E4', string: 1 },
];

// Map string note to guitar keys
const stringToKey = { 6: 'a', 5: 's', 4: 'd', 3: 'f', 2: 'g', 1: 'h' };

guitarStringNotes.forEach(s => {
  const row = document.createElement('div');
  row.className = 'guitar-string-row';
  row.innerHTML = `<span class="string-name">${s.name}</span>`;
  const str = document.createElement('div');
  str.className = 'guitar-string';
  str.dataset.string = s.string;
  row.appendChild(str);
  guitarStringsEl.appendChild(row);
});

// Build guitar pads
const guitarPadsEl = document.getElementById('guitar-pads');
guitarNotes.forEach(n => {
  const pad = document.createElement('div');
  pad.className = 'pad';
  pad.dataset.key = n.key;
  pad.innerHTML = `<span class="pad-key">${n.key.toUpperCase()}</span><span class="pad-note">${n.label}</span><span class="pad-name">${n.name}</span>`;
  pad.addEventListener('click', () => triggerGuitar(n));
  guitarPadsEl.appendChild(pad);
});

function triggerGuitar(n) {
  playGuitar(n.freq, n.note);

  const pad = guitarPadsEl.querySelector(`[data-key="${n.key}"]`);
  if (pad) {
    pad.classList.add('active');
    setTimeout(() => pad.classList.remove('active'), 400);
  }

  // Vibrate the string visual
  const strEl = guitarStringsEl.querySelector(`[data-string="${n.string}"]`);
  if (strEl) {
    strEl.classList.add('vibrating');
    setTimeout(() => strEl.classList.remove('vibrating'), 400);
  }
}

// ─── Drums ────────────────────────────────────────────────────────────────────
const drumPads = [
  { key: 'z', name: 'Kick',     emoji: '🥁', color: '#ff6b6b' },
  { key: 'x', name: 'Snare',    emoji: '🪘', color: '#ff8e53' },
  { key: 'c', name: 'Hi-Hat',   emoji: '🎵', color: '#ffcc02' },
  { key: 'v', name: 'Open HH',  emoji: '🎶', color: '#ffcc02' },
  { key: 'b', name: 'Tom 1',    emoji: '🥁', color: '#c084fc' },
  { key: 'n', name: 'Tom 2',    emoji: '🥁', color: '#818cf8' },
  { key: 'm', name: 'Crash',    emoji: '💥', color: '#f472b6' },
];

function playDrum(type) {
  const ctx = getAudioCtx();
  const an = setupAnalyser();
  const now = ctx.currentTime;

  switch (type) {
    case 'Kick': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(an);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(0.001, now + 0.5);
      gain.gain.setValueAtTime(1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.start(now); osc.stop(now + 0.5);
      break;
    }
    case 'Snare': {
      // White noise + tone
      const bufLen = ctx.sampleRate * 0.2;
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.8, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      src.connect(gain); gain.connect(an);
      src.start(now); src.stop(now + 0.2);
      break;
    }
    case 'Hi-Hat': {
      const bufLen = ctx.sampleRate * 0.05;
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'highpass';
      bpf.frequency.value = 7000;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      src.connect(bpf); bpf.connect(gain); gain.connect(an);
      src.start(now); src.stop(now + 0.05);
      break;
    }
    case 'Open HH': {
      const bufLen = ctx.sampleRate * 0.3;
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'highpass';
      bpf.frequency.value = 5000;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      src.connect(bpf); bpf.connect(gain); gain.connect(an);
      src.start(now); src.stop(now + 0.3);
      break;
    }
    case 'Tom 1': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(an);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.3);
      gain.gain.setValueAtTime(0.8, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now); osc.stop(now + 0.3);
      break;
    }
    case 'Tom 2': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(an);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.35);
      gain.gain.setValueAtTime(0.8, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now); osc.stop(now + 0.35);
      break;
    }
    case 'Crash': {
      const bufLen = ctx.sampleRate * 1.5;
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.value = 4000;
      bpf.Q.value = 0.5;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.6, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
      src.connect(bpf); bpf.connect(gain); gain.connect(an);
      src.start(now); src.stop(now + 1.5);
      break;
    }
  }

}

// Build drum pads
const drumPadsEl = document.getElementById('drum-pads');
drumPads.forEach(d => {
  const pad = document.createElement('div');
  pad.className = 'pad';
  pad.dataset.key = d.key;
  pad.innerHTML = `<span class="pad-key">${d.key.toUpperCase()}</span><span style="font-size:1.4rem">${d.emoji}</span><span class="pad-name">${d.name}</span>`;
  pad.addEventListener('click', () => triggerDrum(d, pad));
  drumPadsEl.appendChild(pad);
});

function triggerDrum(d, pad) {
  playDrum(d.name);
  pad.classList.add('active');
  setTimeout(() => pad.classList.remove('active'), 200);
}

// ─── Navigation ───────────────────────────────────────────────────────────────
const navBtns = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.instrument-section');

navBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    navBtns.forEach(b => b.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    currentInstrument = btn.dataset.instrument;
    document.getElementById(`${currentInstrument}-section`).classList.add('active');
  });
});

// ─── Keyboard handler ─────────────────────────────────────────────────────────
const pressedKeys = new Set();

document.addEventListener('keydown', e => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if (pressedKeys.has(key)) return;
  pressedKeys.add(key);

  if (currentInstrument === 'piano') {
    const n = pianoNotes.find(x => x.key === key);
    if (n) {
      const keyEl = pianoKeysEl.querySelector(`[data-key="${n.key}"]`);
      triggerPiano(n, keyEl);
    }
  } else if (currentInstrument === 'guitar') {
    const n = guitarNotes.find(x => x.key === key);
    if (n) triggerGuitar(n);
  } else if (currentInstrument === 'drums') {
    const d = drumPads.find(x => x.key === key);
    if (d) {
      const pad = drumPadsEl.querySelector(`[data-key="${d.key}"]`);
      triggerDrum(d, pad);
    }
  }
});

document.addEventListener('keyup', e => {
  pressedKeys.delete(e.key.toLowerCase());
});
