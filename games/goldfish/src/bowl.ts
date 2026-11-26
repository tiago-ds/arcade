// The bowl: the game's timer and its mascot. The water stands for the time
// left in a turn; the fish swims in whatever water there is, hurries in the
// last seconds and rests on the bottom when it runs out. Plain SVG and CSS
// animations (see styles.scss); with reduced motion only the water moves.

const SHAPE = "M38 8H94V20C116 30 126 50 124 72C121 100 96 118 66 118C36 118 11 100 8 72C6 50 16 30 38 20Z";

// The water's top, full and empty, and the fish's resting height in the art.
const FULL_Y = 30;
const EMPTY_Y = 108;
const FISH_Y = 86;
const FLOOR_Y = 104;

const SVG_NS = "http://www.w3.org/2000/svg";

export type Mood = "swim" | "hurry" | "rest";

export type Bowl = {
    element: SVGSVGElement;
    // 1 is full, 0 is a puddle.
    level: (value: number) => void;
    // Fills (or drains) smoothly to a level.
    fillTo: (value: number, ms: number) => void;
    mood: (mood: Mood) => void;
    bubble: (big?: boolean) => void;
    dispose: () => void;
};

let count = 0;

export const createBowl = (): Bowl => {
    const id = `bowl-${++count}`;
    const holder = document.createElement("span");
    holder.innerHTML = `<svg class="bowl" viewBox="0 0 132 122" aria-hidden="true">
        <defs>
            <clipPath id="${id}-glass"><path d="${SHAPE}"/></clipPath>
            <clipPath id="${id}-water"><rect class="bowl__mask" x="0" y="${FULL_Y}" width="132" height="130"/></clipPath>
        </defs>
        <g clip-path="url(#${id}-glass)">
            <rect class="bowl__water" x="0" y="${FULL_Y}" width="132" height="130"/>
            <g class="bowl__surface" transform="translate(0 ${FULL_Y})">
                <path class="bowl__wave" d="M-60 0q11 -5 22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0"/>
            </g>
            <g class="bowl__depth">
                <g class="fish">
                    <path d="M56 86c8-9 22-9 28 0c-6 9-20 9-28 0z"/>
                    <path d="M84 86l9-7v14z"/>
                    <circle class="fish__eye" cx="62" cy="84" r="2"/>
                </g>
            </g>
            <g class="bowl__bubbles" clip-path="url(#${id}-water)"></g>
        </g>
        <path class="bowl__glass" d="${SHAPE}"/>
    </svg>`;

    const svg = holder.firstElementChild as SVGSVGElement;
    const water = svg.querySelector(".bowl__water")!;
    const mask = svg.querySelector(".bowl__mask")!;
    const surface = svg.querySelector(".bowl__surface")!;
    const depth = svg.querySelector(".bowl__depth")!;
    const fish = svg.querySelector(".fish")!;
    const bubbles = svg.querySelector(".bowl__bubbles")!;

    let current = 1;
    let frame = 0;

    const waterY = (value: number) => EMPTY_Y - Math.min(1, Math.max(0, value)) * (EMPTY_Y - FULL_Y);

    const level = (value: number) => {
        current = Math.min(1, Math.max(0, value));
        const y = waterY(current);
        water.setAttribute("y", String(y));
        mask.setAttribute("y", String(y));
        surface.setAttribute("transform", `translate(0 ${y})`);
        // The fish keeps to the middle of the water, down to the floor.
        depth.setAttribute("transform", `translate(0 ${Math.min(FLOOR_Y, (y + 112) / 2) - FISH_Y})`);
    };

    const fillTo = (value: number, ms: number) => {
        cancelAnimationFrame(frame);
        const from = current;
        const began = performance.now();
        const step = (now: number) => {
            const k = Math.min(1, (now - began) / ms);
            level(from + (value - from) * (1 - (1 - k) ** 3));
            if (k < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
    };

    const mood = (next: Mood) => fish.setAttribute("class", `fish fish--${next}`);

    const bubble = (big = false) => {
        const circle = document.createElementNS(SVG_NS, "circle");
        const y = Math.min(FLOOR_Y, (waterY(current) + 112) / 2) - 4;
        circle.setAttribute("class", "bubble");
        circle.setAttribute("cx", String(52 + Math.random() * 28));
        circle.setAttribute("cy", String(y));
        circle.setAttribute("r", big ? "3.5" : "2.5");
        circle.addEventListener("animationend", () => circle.remove());
        bubbles.append(circle);
        // Without animation (reduced motion) nothing would remove it.
        setTimeout(() => circle.remove(), 2000);
    };

    // Now and then a bubble, while the fish is awake.
    const idle = setInterval(() => {
        if (!fish.classList.contains("fish--rest")) bubble();
    }, 3200);

    level(1);
    mood("swim");

    return {
        element: svg,
        level,
        fillTo,
        mood,
        bubble,
        dispose: () => {
            clearInterval(idle);
            cancelAnimationFrame(frame);
        },
    };
};
