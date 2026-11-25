// Colour maths for the board: OKLCH in, sRGB gamut checks, and distances in
// OKLab, where equal numbers mean colours that look equally different.

export type Lch = { l: number; c: number; h: number };
type Lab = { l: number; a: number; b: number };

const toLab = ({ l, c, h }: Lch): Lab => {
    const rad = (h * Math.PI) / 180;
    return { l, a: c * Math.cos(rad), b: c * Math.sin(rad) };
};

// OKLab to linear sRGB (Björn Ottosson's reference matrices).
const toLinearRgb = ({ l, a, b }: Lab): [number, number, number] => {
    const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

    return [
        4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
        -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
        -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
    ];
};

const EPSILON = 1e-4;

export const inGamut = (colour: Lch): boolean =>
    toLinearRgb(toLab(colour)).every((v) => v >= -EPSILON && v <= 1 + EPSILON);

// The most chroma an sRGB screen can show at this lightness and hue.
export const maxChroma = (l: number, h: number): number => {
    let low = 0;
    let high = 0.4;

    for (let i = 0; i < 20; i++) {
        const mid = (low + high) / 2;
        if (inGamut({ l, c: mid, h })) low = mid;
        else high = mid;
    }

    return low;
};

export const distance = (x: Lch, y: Lch): number => {
    const a = toLab(x);
    const b = toLab(y);
    return Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b);
};

export const css = ({ l, c, h }: Lch): string =>
    `oklch(${l.toFixed(4)} ${c.toFixed(4)} ${h.toFixed(2)})`;
