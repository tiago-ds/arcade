// The creatures: each a shape of squares on the grid. A shape is listed in
// one orientation; turning and flipping give the others.

export type Size = 8 | 10;
export type Cell = [col: number, row: number];
export type Kind = "longWorm" | "worm" | "boot" | "tee" | "blob" | "grub" | "pip";

const line = (n: number): Cell[] => Array.from({ length: n }, (_, i) => [i, 0] as Cell);

export const SHAPES: Record<Kind, Cell[]> = {
    longWorm: line(5),
    worm: line(4),
    boot: [[0, 0], [0, 1], [0, 2], [1, 2]],
    tee: [[0, 0], [1, 0], [2, 0], [1, 1]],
    blob: [[0, 0], [1, 0], [0, 1], [1, 1]],
    grub: line(3),
    pip: line(2),
};

// The creatures each side hides, biggest first.
export const FLEETS: Record<Size, Kind[]> = {
    8: ["worm", "boot", "blob", "pip"],
    10: ["longWorm", "boot", "tee", "blob", "grub", "pip"],
};

// Bright on the night grid; each differs in lightness as well as hue.
export const COLOURS: Record<Kind, string> = {
    longWorm: "#ff7aa8",
    worm: "#ff7aa8",
    boot: "#4fe0b6",
    tee: "#b48cff",
    blob: "#ffd166",
    grub: "#ff9f5a",
    pip: "#7aa2ff",
};

// Only the boot looks different when flipped.
export const FLIPS: Record<Kind, boolean> = {
    longWorm: false,
    worm: false,
    boot: true,
    tee: false,
    blob: false,
    grub: false,
    pip: false,
};

export type Pose = { turn: number; flip: boolean };

// The shape in a pose, moved so its top-left corner is at 0,0. The first
// square stays first, so the face is always on the same end.
export const posed = (kind: Kind, pose: Pose): Cell[] => {
    let cells = SHAPES[kind].map(([c, r]) => [pose.flip ? -c : c, r] as Cell);
    for (let i = 0; i < ((pose.turn % 4) + 4) % 4; i++) cells = cells.map(([c, r]) => [-r, c] as Cell);
    const minC = Math.min(...cells.map(([c]) => c));
    const minR = Math.min(...cells.map(([, r]) => r));
    return cells.map(([c, r]) => [c - minC, r - minR] as Cell);
};

// Every distinct pose of a shape (a line has two, a blob one).
export const poses = (kind: Kind): Pose[] => {
    const seen = new Set<string>();
    const out: Pose[] = [];
    for (const flip of FLIPS[kind] ? [false, true] : [false]) {
        for (let turn = 0; turn < 4; turn++) {
            const key = posed(kind, { turn, flip })
                .map(([c, r]) => `${c},${r}`)
                .sort()
                .join(" ");
            if (!seen.has(key)) {
                seen.add(key);
                out.push({ turn, flip });
            }
        }
    }
    return out;
};
