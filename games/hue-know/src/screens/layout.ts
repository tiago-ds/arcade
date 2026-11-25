import { ROUNDS } from "../constants";
import { t } from "../strings";
import { h } from "../../../../shared/dom";
import type { State } from "../game";

export type Act = (next: State) => void;
export type Screen = (state: State, act: Act) => HTMLElement;

// The play layout: the chip wall, with a side panel for the words.
export const stage = (board: HTMLElement, ...side: (Node | false)[]): HTMLElement =>
    h(
        "div",
        { class: "stage" },
        h("div", { class: "stage__board" }, board),
        h("div", { class: "stage__side" }, ...side)
    );

// A name left empty on the title screen shows as "Player one" or "Player
// two" in the current language.
export const playerName = (state: State, player: 0 | 1): string =>
    state.players[player] || (player === 0 ? t("playerOne") : t("playerTwo"));

export const roundLabel = (state: State): HTMLElement =>
    h("p", { class: "kicker" }, t("round")(state.rounds.length, ROUNDS));

// Press and hold to show the secret; let go to hide it. Works with a mouse,
// a finger, or Space and Enter.
export const holdToPeek = (
    area: () => HTMLElement,
    text: string,
    quiet = false
): HTMLElement => {
    const show = (on: boolean) => {
        area().classList.toggle("is-peeking", on);
        // On a phone the wall is taller than the screen: bring the secret
        // chip into view, clear of the buttons at the bottom.
        if (on) area().querySelector(".chip[data-secret]")?.scrollIntoView({ block: "center" });
    };
    const isHoldKey = (event: KeyboardEvent) =>
        event.key === " " || event.key === "Enter";

    return h(
        "button",
        {
            class: quiet ? "btn btn--quiet" : "btn btn--hold",
            attrs: { type: "button" },
            on: {
                pointerdown: () => show(true),
                pointerup: () => show(false),
                pointerleave: () => show(false),
                pointercancel: () => show(false),
                contextmenu: (event) => event.preventDefault(),
                keydown: (event) => {
                    if (!isHoldKey(event)) return;
                    event.preventDefault();
                    show(true);
                },
                keyup: (event) => {
                    if (isHoldKey(event)) show(false);
                },
                blur: () => show(false),
            },
        },
        text
    );
};
