type DoorState = { front: boolean; rear: boolean }

export class BusAudio {
  private context?: AudioContext
  private master?: GainNode
  private engine?: GainNode
  private pickGain?: GainNode
  private noise?: AudioBuffer
  private enabled = false
  private paused = false
  private doors: DoorState = { front: false, rear: false }
  private fartWait = 15 + Math.random() * 25

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (!enabled) {
      if (this.context && this.master) {
        this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.025)
        void this.context.suspend().catch(() => {})
      }
      return
    }
    try {
      if (!this.context) this.initialize()
      if (!this.context || !this.master) return
      this.master.gain.setTargetAtTime(this.paused ? 0 : 0.65, this.context.currentTime, 0.04)
      void this.context.resume().catch(() => {})
    } catch { /* Audio is optional. */ }
  }

  setPaused(paused: boolean) {
    this.paused = paused
    if (this.context && this.master)
      this.master.gain.setTargetAtTime(this.enabled && !paused ? 0.65 : 0, this.context.currentTime, 0.04)
  }

  private initialize() {
    const ctx = new AudioContext()
    this.context = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    this.noise = buffer

    this.engine = ctx.createGain()
    this.engine.gain.value = 0.16
    this.engine.connect(this.master)
    const rumble = ctx.createBiquadFilter()
    rumble.type = 'lowpass'
    rumble.frequency.value = 150
    this.noiseSource().connect(rumble).connect(this.engine)
    for (const frequency of [43, 86, 129]) {
      const tone = ctx.createOscillator()
      const volume = ctx.createGain()
      tone.type = 'sine'
      tone.frequency.value = frequency
      volume.gain.value = frequency === 43 ? 0.16 : 0.035
      tone.connect(volume).connect(this.engine)
      tone.start()
    }

    const scrape = ctx.createBiquadFilter()
    scrape.type = 'bandpass'
    scrape.frequency.value = 850
    scrape.Q.value = 1.2
    this.pickGain = ctx.createGain()
    this.pickGain.gain.value = 0
    const pulse = ctx.createGain()
    pulse.gain.value = 0.55
    const lfo = ctx.createOscillator()
    const depth = ctx.createGain()
    lfo.frequency.value = 7.5
    depth.gain.value = 0.4
    lfo.connect(depth).connect(pulse.gain)
    lfo.start()
    this.noiseSource().connect(scrape).connect(pulse).connect(this.pickGain).connect(this.master)
  }

  private noiseSource() {
    const ctx = this.context!
    const source = ctx.createBufferSource()
    source.buffer = this.noise!
    source.loop = true
    source.start()
    return source
  }

  private route(node: AudioNode, x: number) {
    const ctx = this.context!
    const pan = ctx.createStereoPanner()
    pan.pan.value = Math.max(-0.85, Math.min(0.85, x / 2.5))
    node.connect(pan).connect(this.master!)
    return pan
  }

  private burst(duration: number, frequency: number, volume: number, x: number, type: BiquadFilterType = 'lowpass') {
    if (!this.enabled || !this.context || !this.noise) return
    const ctx = this.context, now = ctx.currentTime
    const source = ctx.createBufferSource()
    source.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.025, duration / 4))
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
    source.connect(filter).connect(gain)
    const pan = this.route(gain, x)
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); pan.disconnect() }
    source.start(now, Math.random() * 2)
    source.stop(now + duration)
  }

  private tone(start: number, end: number, duration: number, volume: number, x = 0, type: OscillatorType = 'sine') {
    if (!this.enabled || !this.context) return
    const ctx = this.context, now = ctx.currentTime
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(start, now)
    osc.frequency.exponentialRampToValueAtTime(end, now + duration)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
    osc.connect(gain)
    const pan = this.route(gain, x)
    osc.onended = () => { osc.disconnect(); gain.disconnect(); pan.disconnect() }
    osc.start(now)
    osc.stop(now + duration)
  }

  ping(frequency: number, duration = 0.12) { this.tone(frequency, frequency * 0.98, duration, 0.045) }

  step(x: number, z: number) {
    const volume = 0.10 * Math.max(0.3, 1 - Math.abs(z - 4.8) / 18)
    this.burst(0.13, 350, volume * 1.4, x)
    this.burst(0.07, 1050, volume * 0.3, x, 'bandpass')
    this.tone(105, 55, 0.09, volume * 0.6, x)
  }

  private door(open: boolean, x: number) {
    this.burst(open ? 0.55 : 0.38, open ? 1550 : 1050, 0.13, x, 'bandpass')
    this.tone(open ? 170 : 120, open ? 90 : 60, 0.15, 0.07, x)
  }

  brake() {
    this.burst(0.7, 1400, 0.10, 0, 'bandpass')
    this.tone(130, 65, 0.24, 0.04)
  }

  private ambientSound() {
    const x = Math.random() * 3 - 1.5
    const kind = Math.random()
    if (kind < 0.55) this.comicSound()
    else if (kind < 0.8) {
      this.burst(0.16, 620, 0.045, x, 'bandpass')
      this.burst(0.22, 450, 0.025, x, 'bandpass')
    } else this.burst(0.35, 1700, 0.025, x, 'bandpass')
  }

  private comicSound() {
    const x = Math.random() * 3 - 1.5
    this.tone(95 + Math.random() * 25, 43, 0.38, 0.08, x, 'sawtooth')
    this.burst(0.27, 380, 0.06, x, 'bandpass')
  }

  update(dt: number, picking: boolean, doors: DoorState, playing: boolean) {
    for (const door of ['front', 'rear'] as const) {
      if (doors[door] !== this.doors[door]) this.door(doors[door], 1.7)
    }
    this.doors = { ...doors }
    if (!this.enabled || !this.context) return
    const now = this.context.currentTime
    this.pickGain?.gain.setTargetAtTime(picking ? 0.12 : 0, now, 0.035)
    this.engine?.gain.setTargetAtTime(0.15 + 0.025 * Math.sin(now * 0.8), now, 0.3)
    if (playing) {
      this.fartWait -= dt
      if (this.fartWait <= 0) {
        this.ambientSound()
        this.fartWait = 30 + Math.random() * 55
      }
    }
  }
}
