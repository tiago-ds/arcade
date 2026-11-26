// Draws a creature as SVG markup: its squares joined into one soft body,
// with a face on its first square. Asleep, the eyes are closed; awake, they
// open. Everything is drawn here, in code, at any size.

import type { Cell } from "./pieces";

export type Face = "asleep" | "awake";

const INK = "#121833";

const n = (value: number) => Number(value.toFixed(2));

// `cells` in grid squares, `unit` the size of a square in SVG units.
export const creatureMarkup = (cells: Cell[], unit: number, fill: string, face: Face, lid = INK): string => {
    const has = new Set(cells.map(([c, r]) => `${c},${r}`));
    const at = (c: number, r: number) => has.has(`${c},${r}`);
    const pad = unit * 0.08;
    const round = unit * 0.3;
    const side = unit - 2 * pad;
    const parts: string[] = [];

    for (const [c, r] of cells) {
        const x = c * unit;
        const y = r * unit;
        parts.push(`<rect x="${n(x + pad)}" y="${n(y + pad)}" width="${n(side)}" height="${n(side)}" rx="${n(round)}"/>`);
        // Bridges to the next square, so the body is one piece.
        if (at(c + 1, r)) parts.push(`<rect x="${n(x + unit / 2)}" y="${n(y + pad)}" width="${n(unit)}" height="${n(side)}"/>`);
        if (at(c, r + 1)) parts.push(`<rect x="${n(x + pad)}" y="${n(y + unit / 2)}" width="${n(side)}" height="${n(unit)}"/>`);
        if (at(c + 1, r) && at(c, r + 1) && at(c + 1, r + 1))
            parts.push(`<rect x="${n(x + unit / 2)}" y="${n(y + unit / 2)}" width="${n(unit)}" height="${n(unit)}"/>`);
    }

    const [hc, hr] = cells[0];
    const cx = hc * unit + unit / 2;
    const cy = hr * unit + unit / 2;
    const ex = unit * 0.16;
    const ey = cy - unit * 0.06;
    const stroke = n(unit * 0.05);

    const eyes =
        face === "awake"
            ? [-1, 1]
                  .map(
                      (s) =>
                          `<circle cx="${n(cx + s * ex)}" cy="${n(ey)}" r="${n(unit * 0.11)}" fill="#fff"/>` +
                          `<circle class="pupil" cx="${n(cx + s * ex + unit * 0.02)}" cy="${n(ey + unit * 0.015)}" r="${n(unit * 0.055)}" fill="${INK}"/>`
                  )
                  .join("") +
              `<path d="M${n(cx - unit * 0.1)} ${n(cy + unit * 0.15)}q${n(unit * 0.1)} ${n(unit * 0.09)} ${n(unit * 0.2)} 0" fill="none" stroke="${INK}" stroke-width="${stroke}" stroke-linecap="round"/>`
            : [-1, 1]
                  .map(
                      (s) =>
                          `<path d="M${n(cx + s * ex - unit * 0.08)} ${n(ey)}q${n(unit * 0.08)} ${n(unit * 0.08)} ${n(unit * 0.16)} 0" fill="none" stroke="${lid}" stroke-width="${stroke}" stroke-linecap="round"/>`
                  )
                  .join("");

    return `<g class="creature creature--${face}"><g fill="${fill}">${parts.join("")}</g>${eyes}</g>`;
};

// A creature drawn on its own, sized to its shape (for the fleet row).
export const creatureSvg = (cells: Cell[], unit: number, fill: string, face: Face, label: string, lid?: string): string => {
    const w = (Math.max(...cells.map(([c]) => c)) + 1) * unit;
    const h = (Math.max(...cells.map(([, r]) => r)) + 1) * unit;
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${creatureMarkup(cells, unit, fill, face, lid)}</svg>`;
};
