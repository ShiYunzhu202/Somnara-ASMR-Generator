const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function createImpulseResponse(context, roomSize = 0.6) {
  const duration = 1.2 + roomSize * 2.8;
  const length = Math.floor(context.sampleRate * duration);
  const impulse = context.createBuffer(2, length, context.sampleRate);
  const decay = 2.2 + roomSize * 4.5;
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const time = i / context.sampleRate;
      const envelope = Math.pow(1 - i / length, decay);
      const earlyReflection = i < context.sampleRate * 0.09 ? Math.sin(i * 0.17 + channel) * 0.15 : 0;
      data[i] = ((Math.random() * 2 - 1) * envelope + earlyReflection * envelope) * 0.55;
    }
  }
  return impulse;
}

function setTarget(param, value, now, timeConstant) {
  param.cancelScheduledValues(now);
  param.setTargetAtTime(value, now, Math.max(0.02, timeConstant));
}

export class AdaptiveAudioEngine {
  constructor(onStatus = () => {}) {
    this.onStatus = onStatus;
    this.context = null;
    this.master = null;
    this.lowPass = null;
    this.highPass = null;
    this.lowShelf = null;
    this.highShelf = null;
    this.compressor = null;
    this.mixBus = null;
    this.convolver = null;
    this.reverbReturn = null;
    this.activeLoops = new Map();
    this.triggerStates = new Map();
    this.buffers = new Map();
    this.plan = null;
    this.running = false;
    this.muted = false;
    this.motionTimer = null;
    this.applyToken = 0;
    this.currentRoomSize = null;
  }

  async start() {
    if (this.running) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.context = new AudioContextClass();
    await this.context.resume();

    this.master = this.context.createGain();
    this.mixBus = this.context.createGain();
    this.highPass = this.context.createBiquadFilter();
    this.lowShelf = this.context.createBiquadFilter();
    this.highShelf = this.context.createBiquadFilter();
    this.lowPass = this.context.createBiquadFilter();
    this.compressor = this.context.createDynamicsCompressor();
    this.convolver = this.context.createConvolver();
    this.reverbReturn = this.context.createGain();

    this.highPass.type = 'highpass';
    this.lowShelf.type = 'lowshelf';
    this.lowShelf.frequency.value = 180;
    this.highShelf.type = 'highshelf';
    this.highShelf.frequency.value = 3200;
    this.lowPass.type = 'lowpass';
    this.compressor.threshold.value = -24;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 3;
    this.compressor.attack.value = 0.04;
    this.compressor.release.value = 0.35;
    this.master.gain.value = 0;
    this.reverbReturn.gain.value = 0.8;
    this.currentRoomSize = this.plan?.spatial?.roomSize ?? 0.6;
    this.convolver.buffer = createImpulseResponse(this.context, this.currentRoomSize);

    this.convolver.connect(this.reverbReturn).connect(this.mixBus);
    this.mixBus
      .connect(this.highPass)
      .connect(this.lowShelf)
      .connect(this.highShelf)
      .connect(this.lowPass)
      .connect(this.compressor)
      .connect(this.master)
      .connect(this.context.destination);

    this.running = true;
    this.onStatus('loading');
    this.motionTimer = window.setInterval(() => this.updateSpatialMotion(), 80);

    if (this.plan) await this.applyPlan(this.plan);
    this.onStatus('playing');
  }

  stop() {
    if (!this.running) return;
    window.clearInterval(this.motionTimer);
    this.motionTimer = null;
    for (const state of this.triggerStates.values()) window.clearTimeout(state.timer);
    this.triggerStates.clear();
    for (const active of this.activeLoops.values()) {
      try { active.source.stop(); } catch { /* source already ended */ }
    }
    this.activeLoops.clear();
    this.context?.close();
    this.context = null;
    this.running = false;
    this.onStatus('stopped');
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.master || !this.context) return;
    const now = this.context.currentTime;
    const volume = muted ? 0 : (this.plan?.masterVolume ?? 0.2);
    setTarget(this.master.gain, volume, now, 0.08);
  }

  async loadBuffer(url) {
    if (this.buffers.has(url)) return this.buffers.get(url);
    const promise = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`音频加载失败：${url}`);
        return response.arrayBuffer();
      })
      .then((arrayBuffer) => this.context.decodeAudioData(arrayBuffer));
    this.buffers.set(url, promise);
    try {
      const decoded = await promise;
      this.buffers.set(url, decoded);
      return decoded;
    } catch (error) {
      this.buffers.delete(url);
      throw error;
    }
  }

  createSpatialGraph(layer) {
    const highPass = this.context.createBiquadFilter();
    const lowPass = this.context.createBiquadFilter();
    const layerGain = this.context.createGain();
    const panner = this.context.createPanner();
    const dryGain = this.context.createGain();
    const wetGain = this.context.createGain();

    highPass.type = 'highpass';
    lowPass.type = 'lowpass';
    highPass.frequency.value = layer.highPassHz ?? 25;
    lowPass.frequency.value = layer.lowPassHz ?? 5000;
    layerGain.gain.value = 0.0001;
    dryGain.gain.value = 1 - (layer.reverbMix ?? 0.2);
    wetGain.gain.value = layer.reverbMix ?? 0.2;

    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1;
    panner.maxDistance = 20;
    panner.rolloffFactor = 0.72;
    panner.coneInnerAngle = 360;
    panner.coneOuterAngle = 360;

    highPass.connect(lowPass).connect(layerGain).connect(panner);
    panner.connect(dryGain).connect(this.mixBus);
    panner.connect(wetGain).connect(this.convolver);

    return { highPass, lowPass, layerGain, panner, dryGain, wetGain };
  }

  setLayerPosition(active, layer, elapsed = 0) {
    const distance = clamp(layer.distance ?? 2, 0.8, 12);
    const depth = clamp(layer.motionDepth ?? 0, 0, 1.2);
    const speed = clamp(layer.motionSpeed ?? 0.03, 0.005, 0.18);
    let x = (layer.pan ?? 0) * distance;
    let z = -distance;

    if (layer.movement === 'drift') {
      x += Math.sin(elapsed * speed * Math.PI * 2 + active.phase) * depth * distance;
    } else if (layer.movement === 'orbit') {
      x += Math.sin(elapsed * speed * Math.PI * 2 + active.phase) * depth * distance;
      z -= Math.cos(elapsed * speed * Math.PI * 2 + active.phase) * depth * 1.5;
    } else if (layer.movement === 'breathe') {
      z -= Math.sin(elapsed * speed * Math.PI * 2 + active.phase) * depth * 2.3;
    }

    const now = this.context.currentTime;
    active.panner.positionX.setTargetAtTime(x, now, 0.08);
    active.panner.positionY.setTargetAtTime(0, now, 0.08);
    active.panner.positionZ.setTargetAtTime(z, now, 0.08);
  }

  async createLoop(layer, token) {
    const buffer = await this.loadBuffer(layer.url);
    if (!this.running || token !== this.applyToken) return null;
    const source = this.context.createBufferSource();
    const graph = this.createSpatialGraph(layer);
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = layer.playbackRate ?? 1;
    source.connect(graph.highPass);
    const active = {
      ...graph,
      source,
      layer,
      phase: Math.random() * Math.PI * 2,
      startedAt: performance.now() / 1000
    };
    this.setLayerPosition(active, layer, 0);
    source.start(0, Math.random() * Math.max(0.01, buffer.duration - 0.1));
    return active;
  }

  updateLoop(active, layer, transitionSec) {
    active.layer = layer;
    const now = this.context.currentTime;
    const timeConstant = clamp(transitionSec / 4, 0.18, 2.2);
    setTarget(active.layerGain.gain, layer.gain, now, timeConstant);
    setTarget(active.lowPass.frequency, layer.lowPassHz ?? 5000, now, timeConstant);
    setTarget(active.highPass.frequency, layer.highPassHz ?? 25, now, timeConstant);
    setTarget(active.dryGain.gain, 1 - (layer.reverbMix ?? 0.2), now, timeConstant);
    setTarget(active.wetGain.gain, layer.reverbMix ?? 0.2, now, timeConstant);
    setTarget(active.source.playbackRate, layer.playbackRate ?? 1, now, timeConstant);
  }

  fadeOutLoop(id, active, transitionSec) {
    const now = this.context.currentTime;
    const fade = clamp(transitionSec, 0.5, 8);
    active.layerGain.gain.cancelScheduledValues(now);
    active.layerGain.gain.setValueAtTime(Math.max(0.0001, active.layerGain.gain.value), now);
    active.layerGain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
    window.setTimeout(() => {
      try { active.source.stop(); } catch { /* already stopped */ }
      this.activeLoops.delete(id);
    }, (fade + 0.2) * 1000);
  }

  async syncLoopLayers(loopLayers, transitionSec, token) {
    const desiredIds = new Set(loopLayers.map((layer) => layer.id));
    for (const [id, active] of this.activeLoops.entries()) {
      if (!desiredIds.has(id)) this.fadeOutLoop(id, active, transitionSec);
    }

    await Promise.all(loopLayers.map(async (layer) => {
      let active = this.activeLoops.get(layer.id);
      if (!active) {
        active = await this.createLoop(layer, token);
        if (!active) return;
        this.activeLoops.set(layer.id, active);
      }
      this.updateLoop(active, layer, transitionSec);
    }));
  }

  clearTrigger(id) {
    const state = this.triggerStates.get(id);
    if (!state) return;
    window.clearTimeout(state.timer);
    this.triggerStates.delete(id);
  }

  scheduleTrigger(id, initial = false) {
    const state = this.triggerStates.get(id);
    if (!state || !this.running) return;
    window.clearTimeout(state.timer);
    const base = Math.max(1.5, state.layer.triggerEverySec ?? 8);
    const jitter = 0.78 + Math.random() * 0.44;
    const delay = initial ? 800 + Math.random() * 1600 : base * jitter * 1000;
    state.timer = window.setTimeout(async () => {
      await this.playTrigger(state.layer);
      this.scheduleTrigger(id, false);
    }, delay);
  }

  async playTrigger(layer) {
    if (!this.running || !this.context) return;
    try {
      const buffer = await this.loadBuffer(layer.url);
      const source = this.context.createBufferSource();
      const graph = this.createSpatialGraph(layer);
      const now = this.context.currentTime;
      source.buffer = buffer;
      source.playbackRate.value = (layer.playbackRate ?? 1) * (0.97 + Math.random() * 0.06);
      graph.layerGain.gain.value = 0.0001;
      graph.layerGain.gain.exponentialRampToValueAtTime(Math.max(0.004, layer.gain), now + 0.035);
      graph.layerGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(buffer.duration + 0.12, 2.4));
      const randomLayer = { ...layer, pan: clamp((layer.pan ?? 0) + (Math.random() - 0.5) * 0.8, -1, 1) };
      const active = { ...graph, phase: Math.random() * Math.PI * 2 };
      this.setLayerPosition(active, randomLayer, 0);
      source.connect(graph.highPass);
      source.start();
      source.stop(now + Math.min(buffer.duration / source.playbackRate.value + 0.2, 3));
    } catch (error) {
      console.warn(error);
    }
  }

  syncTriggerLayers(triggerLayers) {
    const desired = new Set(triggerLayers.map((layer) => layer.id));
    for (const id of this.triggerStates.keys()) {
      if (!desired.has(id)) this.clearTrigger(id);
    }
    for (const layer of triggerLayers) {
      const existing = this.triggerStates.get(layer.id);
      if (existing) {
        existing.layer = layer;
      } else {
        this.triggerStates.set(layer.id, { layer, timer: null });
        this.scheduleTrigger(layer.id, true);
      }
    }
  }

  updateSpatialMotion() {
    if (!this.running || !this.context) return;
    const elapsed = performance.now() / 1000;
    for (const active of this.activeLoops.values()) {
      this.setLayerPosition(active, active.layer, elapsed - active.startedAt);
    }
  }

  async applyPlan(plan) {
    const sceneChanged = plan.sceneId !== this.plan?.sceneId;
    this.plan = plan;
    if (sceneChanged) this.applyToken += 1;
    const token = this.applyToken;
    if (!this.running || !this.context) return;

    const now = this.context.currentTime;
    const transitionSec = plan.transitionSec ?? 4;
    const timeConstant = clamp(transitionSec / 4, 0.18, 2.2);
    const targetVolume = this.muted ? 0 : plan.masterVolume;
    setTarget(this.master.gain, targetVolume, now, timeConstant);
    setTarget(this.lowPass.frequency, plan.equalizer?.lowPassHz ?? 5000, now, timeConstant);
    setTarget(this.highPass.frequency, plan.equalizer?.highPassHz ?? 25, now, timeConstant);
    setTarget(this.lowShelf.gain, plan.equalizer?.lowShelfDb ?? 0, now, timeConstant);
    setTarget(this.highShelf.gain, plan.equalizer?.highShelfDb ?? -2, now, timeConstant);
    const roomSize = plan.spatial?.roomSize ?? 0.5;
    if (sceneChanged && Math.abs(roomSize - (this.currentRoomSize ?? -1)) > 0.04) {
      this.convolver.buffer = createImpulseResponse(this.context, roomSize);
      this.currentRoomSize = roomSize;
    }
    setTarget(this.reverbReturn.gain, 0.55 + roomSize * 0.55, now, timeConstant);

    const loopLayers = (plan.layers || []).filter((layer) => layer.type === 'loop');
    const triggerLayers = (plan.layers || []).filter((layer) => layer.type === 'oneShot');
    try {
      await this.syncLoopLayers(loopLayers, transitionSec, token);
      if (token !== this.applyToken) return;
      this.syncTriggerLayers(triggerLayers);
      this.onStatus('playing');
    } catch (error) {
      console.error(error);
      this.onStatus('error');
    }
  }
}
