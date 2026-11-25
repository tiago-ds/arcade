// The dial: a half circle from 0 (left) to 100 (right), drawn in SVG.
// It can show the scoring band, hide everything under a cover, and let the
// team move the needle by dragging, tapping or using the keyboard.

import { SLICES, SLICE_POINTS } from "./constants";
import { t } from "./strings";

const NS = "http://www.w3.org/2000/svg";
const CX = 500;
const CY = 500;
const R = 440;

type Attrs = Record<string, string | number>;

const svg = <K extends keyof SVGElementTagNameMap>(
    tag: K,
    attrs: Attrs = {},
    ...children: (SVGElement | string)[]
): SVGElementTagNameMap[K] => {
    const el = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, String(value)));
    children.forEach((child) => el.append(child));
    return el;
};

// The scale runs from 8 to 172 degrees, not the full half circle, so that
// at 0 or 100 the needle still stands clear of the base instead of lying
// flat along it.
const START = 8;
const SPAN = 164;

const clamp = (value: number) => Math.min(100, Math.max(0, value));

// A value to its angle in degrees, counted from the left end.
const angleOf = (value: number) => START + (clamp(value) * SPAN) / 100;

// A value on the scale to a point at radius r: 0 sits on the left, 100 on
// the right, 50 straight up.
const point = (value: number, r = R): [number, number] => {
    const angle = (angleOf(value) * Math.PI) / 180;
    return [CX - r * Math.cos(angle), CY - r * Math.sin(angle)];
};

const wedge = (from: number, to: number) => {
    const [x1, y1] = point(from);
    const [x2, y2] = point(to);
    return `M${CX} ${CY} L${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2} Z`;
};

// The five slices around the target, outermost first: 2, 3, 4, 3, 2.
const band = (target: number) => {
    const edges = [-SLICES[2], -SLICES[1], -SLICES[0], SLICES[0], SLICES[1], SLICES[2]];
    const points = [SLICE_POINTS[2], SLICE_POINTS[1], SLICE_POINTS[0], SLICE_POINTS[1], SLICE_POINTS[2]];
    const fills = ["band-2", "band-3", "band-4", "band-3", "band-2"];

    return svg(
        "g",
        { class: "dial__band" },
        ...points.flatMap((pts, i) => {
            const from = target + edges[i];
            const to = target + edges[i + 1];
            const middle = (from + to) / 2;
            const [lx, ly] = point(middle, R - 44);
            const turn = angleOf(middle) - 90;
            return [
                svg("path", { d: wedge(from, to), class: fills[i] }),
                svg(
                    "text",
                    { x: lx, y: ly, class: `dial__points ${fills[i]}-text`, transform: `rotate(${turn} ${lx} ${ly})` },
                    String(pts)
                ),
            ];
        })
    );
};

export type DialOptions = {
    // Shown on the reveal; on the peek it is drawn but only visible while
    // the clue giver holds the button.
    target?: number;
    covered?: boolean;
    needle: number;
    label: string;
    onChange?: (value: number) => void;
};

export type Dial = {
    element: HTMLElement;
    value: () => number;
    set: (value: number) => void;
};

export const createDial = (options: DialOptions): Dial => {
    let value = clamp(options.needle);
    const live = Boolean(options.onChange);

    const needleLine = svg("line", { x1: CX, y1: CY, class: "dial__needle" });
    const handle = svg("circle", { r: live ? 34 : 0, class: "dial__handle" });

    const root = svg(
        "svg",
        { viewBox: "0 0 1000 520", class: "dial__svg", "aria-hidden": "true" },
        svg("path", { d: `M30 ${CY} A470 470 0 0 1 970 ${CY} Z`, class: "dial__rim" }),
        svg("path", { d: `M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY} Z`, class: options.covered ? "dial__face dial__face--covered" : "dial__face" }),
        ...(options.covered
            ? [svg("path", { d: `M90 ${CY} A410 410 0 0 1 910 ${CY}`, class: "dial__scale" })]
            : []),
        ...(options.target !== undefined && !options.covered ? [band(options.target)] : []),
        svg("rect", { x: 0, y: CY, width: 1000, height: 20, class: "dial__base" }),
        needleLine,
        handle,
        svg("circle", { cx: CX, cy: CY, r: 32, class: "dial__hub" })
    );

    const wrap = document.createElement("div");
    wrap.className = live ? "dial dial--live" : "dial";
    wrap.append(root);

    const draw = () => {
        const [x, y] = point(value, R - 36);
        needleLine.setAttribute("x2", String(x));
        needleLine.setAttribute("y2", String(y));
        handle.setAttribute("cx", String(x));
        handle.setAttribute("cy", String(y));
        if (live) {
            wrap.setAttribute("aria-valuenow", String(Math.round(value)));
            wrap.setAttribute("aria-valuetext", t("valueText")(Math.round(value)));
        }
    };

    const set = (next: number) => {
        value = clamp(next);
        draw();
        options.onChange?.(value);
    };

    if (live) {
        // A slider for keyboards and screen readers; the whole dial is the
        // drag area, so a finger can land anywhere on it.
        wrap.tabIndex = 0;
        wrap.setAttribute("role", "slider");
        wrap.setAttribute("aria-label", options.label);
        wrap.setAttribute("aria-valuemin", "0");
        wrap.setAttribute("aria-valuemax", "100");

        const fromPointer = (event: PointerEvent) => {
            const box = root.getBoundingClientRect();
            const x = ((event.clientX - box.left) / box.width) * 1000 - CX;
            const y = CY - ((event.clientY - box.top) / box.height) * 520;
            // Below the hub, snap to whichever end is nearer.
            const fromRight = y <= 0 ? (x < 0 ? 180 : 0) : (Math.atan2(y, x) * 180) / Math.PI;
            set(((180 - fromRight - START) / SPAN) * 100);
        };

        let dragging = false;
        wrap.addEventListener("pointerdown", (event) => {
            dragging = true;
            wrap.setPointerCapture(event.pointerId);
            fromPointer(event);
            event.preventDefault();
        });
        wrap.addEventListener("pointermove", (event) => {
            if (dragging) fromPointer(event);
        });
        const stop = () => (dragging = false);
        wrap.addEventListener("pointerup", stop);
        wrap.addEventListener("pointercancel", stop);

        wrap.addEventListener("keydown", (event) => {
            const step = event.shiftKey ? 5 : 1;
            const moves: Record<string, number> = {
                ArrowLeft: -step,
                ArrowDown: -step,
                ArrowRight: step,
                ArrowUp: step,
            };
            if (event.key in moves) set(value + moves[event.key]);
            else if (event.key === "Home") set(0);
            else if (event.key === "End") set(100);
            else return;
            event.preventDefault();
        });
    }

    draw();
    return { element: wrap, value: () => value, set };
};
