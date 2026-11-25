import { Chip, Rings, pointsFor, ringOf } from "./board";
import { css } from "./colour";
import { BOARD } from "./constants";
import { h } from "../../../shared/dom";
import { t } from "./strings";

export type WallView = {
    chips: Chip[];
    // Marked only while peeking or on the reveal.
    secret?: Chip;
    // Present on the reveal: fades chips outside the rings and shows points.
    rings?: Rings;
    first?: Chip | null;
    picked?: Chip | null;
    onPick?: (chip: Chip) => void;
};

const label = (chip: Chip) => t("chip")(chip.column + 1, chip.row + 1);

// Text on a chip switches to white below this lightness.
const DARK_BELOW = 0.62;

export const renderWall = (view: WallView): HTMLElement => {
    const { chips, secret, rings, first, picked, onPick } = view;

    const chipEl = (chip: Chip) => {
        const ring = secret && rings ? ringOf(secret, chip, rings) : null;
        const attrs = {
            "data-secret": chip === secret,
            "data-first": chip === first && first !== picked,
            "data-picked": chip === picked,
            "data-dark": chip.colour.l < DARK_BELOW,
            ...(ring === null ? {} : { "data-ring": String(ring) }),
        };
        // The secret shows a diamond (in CSS) rather than its points.
        const points = ring && chip !== secret ? String(pointsFor(ring)) : "";
        const style = { background: css(chip.colour) };

        if (!onPick) {
            return h("span", { class: "chip", attrs, style }, points);
        }

        return h(
            "button",
            {
                class: "chip",
                attrs: {
                    ...attrs,
                    type: "button",
                    "aria-label": label(chip),
                    "aria-pressed": String(chip === picked),
                },
                style,
                on: { click: () => onPick(chip) },
            },
            points
        );
    };

    return h(
        "div",
        {
            class: `wall${onPick ? " wall--live" : ""}`,
            attrs: onPick ? { role: "group", "aria-label": t("wall") } : { "aria-hidden": "true" },
            style: { "--columns": String(BOARD.columns), "--rows": String(BOARD.rows) },
        },
        ...chips.map(chipEl)
    );
};
