// The paint chip card: the secret colour, named after the two-word clue.

import type { Round } from "./game";
import { css } from "./colour";
import { h } from "../../../shared/dom";

export const paintName = (clue: string): string =>
    clue
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(" ");

// A shop code from the hue, like "HK 098".
export const paintCode = (round: Round): string =>
    `HK ${String(Math.round(round.secret.colour.h)).padStart(3, "0")}`;

export const paintCard = (round: Round, size: "large" | "small"): HTMLElement =>
    h(
        "figure",
        { class: `paint paint--${size}` },
        h("div", {
            class: "paint__colour",
            style: { background: css(round.secret.colour) },
        }),
        h(
            "figcaption",
            { class: "paint__caption" },
            h("span", { class: "paint__name" }, paintName(round.clues[1] ?? "")),
            h("span", { class: "paint__code" }, paintCode(round))
        )
    );
