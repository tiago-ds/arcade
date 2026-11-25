import { Lch, distance, maxChroma } from "./colour";

export type BoardOptions = {
    columns: number;
    rows: number;
    // Lightness of the top and bottom rows, 0 to 1.
    lightest: number;
    darkest: number;
    // Upper limit on chroma, so the brightest hues do not overpower the rest.
    chromaCap: number;
};

export type Chip = { column: number; row: number; colour: Lch };

// Hue runs across, light to dark runs down, and each chip takes as much
// chroma as the screen can show there, up to the cap.
export const buildBoard = (options: BoardOptions): Chip[] => {
    const { columns, rows, lightest, darkest, chromaCap } = options;
    const chips: Chip[] = [];

    for (let row = 0; row < rows; row++) {
        const l = lightest + ((darkest - lightest) * row) / (rows - 1);

        for (let column = 0; column < columns; column++) {
            const h = (360 * column) / columns;
            const c = Math.min(chromaCap, maxChroma(l, h));
            chips.push({ column, row, colour: { l, c, h } });
        }
    }

    return chips;
};

// Secret colours never come from the top or bottom row, where chips are the
// hardest to tell apart.
export const pickSecret = (chips: Chip[], rows: number): Chip => {
    const fair = chips.filter((chip) => chip.row > 0 && chip.row < rows - 1);
    return fair[Math.floor(Math.random() * fair.length)];
};

// Ring radii in OKLab distance, inner to outer.
export type Rings = [number, number, number];

// 1 for the inner ring, 2 for the middle, 3 for the outer, 0 outside.
export const ringOf = (target: Chip, chip: Chip, rings: Rings): number => {
    const d = distance(target.colour, chip.colour);
    const index = rings.findIndex((radius) => d <= radius);
    return index === -1 ? 0 : index + 1;
};

export const pointsFor = (ring: number): number => (ring === 0 ? 0 : 4 - ring);
