// Each part is drawn on a canvas of this logical size; the creature is the
// parts stacked top to bottom, so every seam lines up.
export const PART_W = 600;
export const PART_H = 400;

// The strip of the part above that the next player gets to see.
export const SEAM = 40;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 5;

export const TIMER_SECONDS = 60;

// Ink and pen widths, in logical pixels. A short palette keeps every
// creature in the same sketchbook.
export const INKS = [
    { id: "blue", value: "#2747a8" },
    { id: "black", value: "#1d1d1b" },
    { id: "red", value: "#d6453d" },
    { id: "orange", value: "#ef8a2f" },
    { id: "yellow", value: "#f2c53d" },
    { id: "green", value: "#3f9b5b" },
    { id: "pink", value: "#e57fb0" },
] as const;

export const SIZES = [4, 8, 16] as const;

// The image's paper, ink and stitches.
export const PAPER = "#fff6e9";
export const GRID = "#e3e8f4";
export const STITCH = "#d6453d";
export const INK = "#23315e";

export const SETUP_KEY = "frankendoodle:setup";
