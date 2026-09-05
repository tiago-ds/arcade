// The only place the portfolio URL is written down.
export const MAIN_SITE_URL = "https://tiago-ds.github.io/";

// Retro scoreboard palette: cream ground, warm near-black frame, brass rules.
export const COLORS = {
    background: "#efe2cd",
    frame: "#2b2723",
    dial: "#f7efe0",
    needle: "#b5442f",
    hub: "#8b6f47",
    label: "#2b2723",
};

export const ARCH_WIDTH = 10;
export const ARCH_MAP: Record<number, string> = {
    0: "#b5442f", // 2
    1: "#dda032", // 3
    2: "#2f6f8f", // 4
    3: "#dda032", // 3
    4: "#b5442f", // 2
};

// Everything below is a ratio, so the board scales with its container instead
// of assuming a fixed canvas.
export const BASE_HEIGHT_RATIO = 0.1; // of the canvas height
export const WHEEL_FILL_WIDTH = 0.92; // of the canvas width
export const WHEEL_FILL_HEIGHT = 1.96; // of the height above the base

// Ratios of the wheel diameter.
export const RIM_SCALE = 1.06;
export const ARROW_HEIGHT_RATIO = 0.44;
export const ARROW_BASE_RATIO = 0.028;
export const HUB_RATIO = 0.075;
export const GRAB_RADIUS_RATIO = 0.25;
export const LABEL_INSET_RATIO = 0.04;
export const LABEL_SIZE_RATIO = 0.035;

// A target band spans 5 arches. Keeping the spin inside this range guarantees
// the band lands fully above the horizon, the way the physical wheel does.
export const SPIN_MIN = 5;
export const SPIN_MAX = 125;
