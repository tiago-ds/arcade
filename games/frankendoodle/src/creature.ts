// Stacks the parts into one image: graph paper, the parts top to bottom,
// red stitches at each seam, and the name with the arcade's address under it.
// Each part overlaps the one above by the seam strip, the same strip its
// player drew over, so lines carried across it join up.

import { GRID, INK, PAPER, PART_H, PART_W, SEAM, STITCH } from "./constants";
import type { Creature } from "./game";
import { renderPart } from "./pad";

const FOOTER = 96;
const FONT = '"Shantell Sans", system-ui, sans-serif';

const paper = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let x = 0.5; x < width; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }
    for (let y = 0.5; y < height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }
};

const stitches = (ctx: CanvasRenderingContext2D, y: number, width: number) => {
    ctx.save();
    ctx.strokeStyle = STITCH;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(width - 16, y);
    ctx.stroke();
    ctx.restore();
};

export type CreatureImage = { canvas: HTMLCanvasElement; blob: () => Promise<Blob> };

// The name is drawn in the game's font, so it waits for the font to load.
export const renderCreature = async (
    creature: Creature,
    caption: { name: string; footer: string }
): Promise<CreatureImage> => {
    await document.fonts.load(`700 32px ${FONT}`).catch(() => undefined);

    const step = PART_H - SEAM;
    const height = PART_H + step * (creature.parts.length - 1) + FOOTER;
    const canvas = document.createElement("canvas");
    canvas.width = PART_W;
    canvas.height = height;
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;

    paper(ctx, PART_W, height);
    // Stitches first, so the ink sits on top of them.
    for (let i = 1; i < creature.parts.length; i++) stitches(ctx, i * step + SEAM / 2, PART_W);
    creature.parts.forEach((part, i) => {
        ctx.drawImage(renderPart(part.strokes, 1), 0, i * step);
    });

    ctx.fillStyle = INK;
    ctx.textBaseline = "alphabetic";
    if (caption.name) {
        ctx.font = `800 34px ${FONT}`;
        ctx.fillText(caption.name, 24, height - FOOTER / 2 + 4, PART_W - 48);
    }
    ctx.globalAlpha = 0.65;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText(caption.footer, 24, height - 18, PART_W - 48);
    ctx.globalAlpha = 1;

    return {
        canvas,
        blob: () =>
            new Promise((resolve, reject) =>
                canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png")
            ),
    };
};

// The bottom strip of a part, for the next player to draw on from.
export const seamOf = (strokes: Creature["parts"][number]["strokes"], scale: number): HTMLCanvasElement => {
    const full = renderPart(strokes, scale);
    const strip = document.createElement("canvas");
    strip.width = full.width;
    strip.height = Math.round(SEAM * scale);
    (strip.getContext("2d") as CanvasRenderingContext2D).drawImage(
        full,
        0,
        full.height - strip.height,
        full.width,
        strip.height,
        0,
        0,
        strip.width,
        strip.height
    );
    return strip;
};

// Where the part above leaves off: the ends of its lines inside the seam
// strip, and where lines run off its bottom edge. Given in the next part's
// coordinates, where that strip is the top of the canvas.
export const loose = (strokes: Creature["parts"][number]["strokes"]): [number, number][] => {
    const top = PART_H - SEAM;
    const found: [number, number][] = [];
    const add = (x: number, y: number) => {
        if (x < 0 || x > PART_W) return;
        if (found.some(([fx, fy]) => Math.hypot(fx - x, fy - (y - top)) < 18)) return;
        found.push([x, Math.min(SEAM, y - top)]);
    };
    for (const stroke of strokes) {
        if (stroke.color === null || stroke.points.length === 0) continue;
        const pts = stroke.points;
        for (const end of [pts[0], pts[pts.length - 1]]) if (end[1] >= top) add(end[0], end[1]);
        for (let i = 1; i < pts.length; i++) {
            const [ax, ay] = pts[i - 1];
            const [bx, by] = pts[i];
            if ((ay - PART_H) * (by - PART_H) < 0) add(ax + ((PART_H - ay) / (by - ay)) * (bx - ax), PART_H);
        }
    }
    return found.slice(0, 16);
};
