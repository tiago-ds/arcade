// The drawing pad: a canvas of the part's logical size, drawn on with a
// finger, a pen or a mouse. Strokes are kept as points, so the part can be
// redrawn at any size: sharp on dense screens, and again for the image.

import { PART_H, PART_W } from "./constants";
import type { Point, Stroke } from "./game";

// Draws strokes onto a context already scaled to logical units. Each stroke
// is smoothed with curves through the midpoints of its points, so a finger
// draws clean lines. The eraser cuts through to the paper underneath.
export const drawStrokes = (ctx: CanvasRenderingContext2D, strokes: Stroke[]) => {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const stroke of strokes) {
        const pts = stroke.points;
        if (pts.length === 0) continue;
        ctx.globalCompositeOperation = stroke.color === null ? "destination-out" : "source-over";
        ctx.strokeStyle = stroke.color ?? "#000";
        ctx.fillStyle = stroke.color ?? "#000";
        ctx.lineWidth = stroke.size;

        if (pts.length === 1) {
            ctx.beginPath();
            ctx.arc(pts[0][0], pts[0][1], stroke.size / 2, 0, Math.PI * 2);
            ctx.fill();
            continue;
        }

        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length - 1; i++) {
            const mx = (pts[i][0] + pts[i + 1][0]) / 2;
            const my = (pts[i][1] + pts[i + 1][1]) / 2;
            ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last[0], last[1]);
        ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
};

// Renders a part's strokes to its own transparent canvas at a given scale,
// so the eraser only removes ink from that part.
export const renderPart = (strokes: Stroke[], scale: number): HTMLCanvasElement => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(PART_W * scale);
    canvas.height = Math.round(PART_H * scale);
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    ctx.scale(scale, scale);
    drawStrokes(ctx, strokes);
    return canvas;
};

export type Pen = { color: string | null; size: number };

export type Pad = {
    element: HTMLCanvasElement;
    strokes: () => Stroke[];
    undo: () => void;
    clear: () => void;
    // Re-fits the backing store to the canvas's size on screen.
    fit: () => void;
    dispose: () => void;
};

export const createPad = (pen: () => Pen, onChange: () => void): Pad => {
    const canvas = document.createElement("canvas");
    canvas.className = "pad";
    canvas.setAttribute("role", "img");
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    let strokes: Stroke[] = [];
    let drawing: Stroke | null = null;
    let scale = 1;

    const redraw = () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        drawStrokes(ctx, drawing ? [...strokes, drawing] : strokes);
    };

    const fit = () => {
        const width = canvas.clientWidth || PART_W;
        const ratio = window.devicePixelRatio || 1;
        scale = (width / PART_W) * ratio;
        canvas.width = Math.round(PART_W * scale);
        canvas.height = Math.round(PART_H * scale);
        redraw();
    };

    // From a pointer event to logical units.
    const at = (event: PointerEvent): Point => {
        const box = canvas.getBoundingClientRect();
        return [
            ((event.clientX - box.left) / box.width) * PART_W,
            ((event.clientY - box.top) / box.height) * PART_H,
        ];
    };

    // A pressure-sensitive pen draws thicker when pressed harder; a finger
    // or a mouse reports a flat 0.5 and keeps the chosen size.
    const sized = (event: PointerEvent, size: number) =>
        event.pointerType === "pen" && event.pressure > 0 ? size * (0.5 + event.pressure) : size;

    canvas.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 && event.pointerType === "mouse") return;
        event.preventDefault();
        canvas.setPointerCapture(event.pointerId);
        const { color, size } = pen();
        drawing = { color, size: sized(event, size), points: [at(event)] };
        redraw();
    });

    canvas.addEventListener("pointermove", (event) => {
        if (!drawing) return;
        // Coalesced events keep fast strokes smooth on high-rate screens.
        const events = event.getCoalescedEvents?.() ?? [event];
        for (const e of events) drawing.points.push(at(e));
        redraw();
    });

    const end = () => {
        if (!drawing) return;
        strokes = [...strokes, drawing];
        drawing = null;
        redraw();
        onChange();
    };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);

    const observer = new ResizeObserver(fit);
    observer.observe(canvas);

    return {
        element: canvas,
        strokes: () => strokes,
        undo: () => {
            strokes = strokes.slice(0, -1);
            redraw();
            onChange();
        },
        clear: () => {
            strokes = [];
            redraw();
            onChange();
        },
        fit,
        dispose: () => observer.disconnect(),
    };
};
