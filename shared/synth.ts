/**
 * Electric-piano-ish chord synth, ported from hand-piano. One FM voice per
 * chord tone: a sine carrier modulated by a sine an octave up, with the
 * modulation depth spiking at the attack and settling (the "tine" ping), a
 * slow tremolo and a compressor on the master.
 */
export class Synth {
	#ctx: AudioContext | null = null;
	#master: GainNode | null = null;
	#voices: Array<{ release: (t: number) => void }> = [];

	/** Call from a user gesture (browser autoplay policy). */
	async unlock(): Promise<boolean> {
		if (!this.#ctx) {
			this.#ctx = new AudioContext();
			this.#master = this.#ctx.createGain();
			this.#master.gain.value = 0.5;

			const tremolo = this.#ctx.createOscillator();
			tremolo.frequency.value = 4.5;
			const tremoloDepth = this.#ctx.createGain();
			tremoloDepth.gain.value = 0.06;
			tremolo.connect(tremoloDepth);
			tremoloDepth.connect(this.#master.gain);
			tremolo.start();

			const compressor = this.#ctx.createDynamicsCompressor();
			this.#master.connect(compressor);
			compressor.connect(this.#ctx.destination);
		}
		await this.#ctx.resume();
		return this.#ctx.state === "running";
	}

	/**
	 * Replace whatever is sounding with these frequencies (Hz). With a
	 * `stagger` (seconds) the notes start one after another, low to high.
	 */
	async play(freqs: number[], stagger = 0): Promise<void> {
		if (!(await this.unlock())) return;
		this.stop();
		const level = 0.8 / Math.max(freqs.length, 1);
		const now = this.#ctx!.currentTime;
		this.#voices = freqs.map((freq, i) =>
			this.#startVoice(freq, level, now + i * stagger),
		);
	}

	stop(): void {
		if (!this.#ctx) return;
		const now = this.#ctx.currentTime;
		for (const voice of this.#voices) voice.release(now);
		this.#voices = [];
	}

	#startVoice(freq: number, level: number, start: number) {
		const ctx = this.#ctx!;

		const carrier = ctx.createOscillator();
		carrier.type = "sine";
		carrier.frequency.value = freq;

		const modulator = ctx.createOscillator();
		modulator.type = "sine";
		modulator.frequency.value = freq * 2;

		const modDepth = ctx.createGain();
		modDepth.gain.setValueAtTime(freq * 2.5, start);
		modDepth.gain.exponentialRampToValueAtTime(freq * 0.3, start + 0.5);
		modulator.connect(modDepth);
		modDepth.connect(carrier.frequency);

		const env = ctx.createGain();
		env.gain.setValueAtTime(0, start);
		env.gain.linearRampToValueAtTime(level, start + 0.01);
		env.gain.exponentialRampToValueAtTime(level * 0.4, start + 0.8);
		env.gain.exponentialRampToValueAtTime(level * 0.05, start + 3);

		carrier.connect(env);
		env.connect(this.#master!);
		modulator.start(start);
		carrier.start(start);

		return {
			release: (t: number) => {
				// A note scheduled for later that never started just stops.
				const at = Math.max(t, start);
				env.gain.cancelScheduledValues(at);
				env.gain.setValueAtTime(Math.max(env.gain.value, 0.0001), at);
				env.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
				carrier.stop(at + 0.2);
				modulator.stop(at + 0.2);
			},
		};
	}
}
