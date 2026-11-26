// Short sounds made on the spot: a tick for the last seconds, a buzzer at the
// end of a turn, a blip for a word guessed. Nothing to download. If audio is
// unavailable the game just stays quiet.

let ctx: AudioContext | null = null;

// Browsers only allow sound after a tap, so the Go button calls this.
export const unlockSound = (): void => {
    try {
        ctx ??= new AudioContext();
        void ctx.resume();
    } catch {
        ctx = null;
    }
};

const tone = (freq: number, length: number, type: OscillatorType, volume: number, delay = 0) => {
    if (!ctx || ctx.state !== "running") return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length + 0.05);
};

export const tick = () => tone(1400, 0.05, "square", 0.05);

export const buzzer = () => {
    tone(196, 0.6, "sawtooth", 0.12);
    tone(147, 0.6, "sawtooth", 0.1);
};

export const blip = () => {
    tone(740, 0.09, "sine", 0.18);
    tone(1110, 0.12, "sine", 0.14, 0.07);
};
