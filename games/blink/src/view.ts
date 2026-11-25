// Drawing only: each function turns the current state into elements. The
// controller in app.ts owns timing and input.

import { h } from "../../../shared/dom";
import { BEST_OF_OPTIONS, KEY_LABELS } from "./constants";
import {
    type Match,
    type Round,
    type Side,
    bestTime,
    matchWinner,
    other,
    wins,
} from "./match";

export type Phase = "wait" | "signal" | "result";

export type Handlers = {
    start: (names: Record<Side, string>, bestOf: number) => void;
    press: (side: Side, stamp: number) => void;
    next: () => void;
    rematch: () => void;
    setup: () => void;
};

const ms = (time: number | null) => (time === null ? "–" : String(Math.round(time)));

const keycap = (side: Side) => h("span", { class: "keycap" }, KEY_LABELS[side]);

const hint = (side: Side) =>
    h(
        "p",
        { class: "hint" },
        `Press ${KEY_LABELS[side]}, or tap`,
        h("br"),
        "anywhere on this half"
    );

// Words that sit across the middle line and invert with it.
const across = (cls: string, text: string) =>
    h("p", { class: `across ${cls}`, attrs: { "aria-hidden": "true" } }, text);

// ---------- Setup ----------

export const setupView = (
    names: Record<Side, string>,
    bestOf: number,
    on: Handlers
): HTMLElement => {
    const inputs = {} as Record<Side, HTMLInputElement>;
    let chosen = bestOf;

    const half = (side: Side) => {
        inputs[side] = h("input", {
            class: "name-field",
            attrs: {
                id: `name-${side}`,
                type: "text",
                maxlength: "12",
                autocomplete: "off",
                placeholder: side === "left" ? "Left" : "Right",
                value: names[side],
                ...(side === "left" ? { "data-autofocus": true } : {}),
            },
        });
        return h(
            "div",
            { class: `half half--${side}` },
            h("label", { class: "name-label", attrs: { for: `name-${side}` } }, side === "left" ? "Left player" : "Right player"),
            inputs[side],
            h("div", { class: "half__foot" }, keycap(side), hint(side))
        );
    };

    const option = (count: number) =>
        h(
            "label",
            { class: "choice" },
            h("input", {
                attrs: { type: "radio", name: "best-of", value: String(count), checked: count === bestOf },
                on: { change: () => (chosen = count) },
            }),
            h("span", {}, String(count))
        );

    const submit = (event: SubmitEvent) => {
        event.preventDefault();
        on.start({ left: inputs.left.value.trim(), right: inputs.right.value.trim() }, chosen);
    };

    return h(
        "div",
        { class: "split split--setup" },
        half("left"),
        half("right"),
        h(
            "div",
            { class: "centre" },
            h("h1", { class: "across across--title" }, "Blink"),
            across("across--line", "Press when the screen turns blue. Not before."),
            h(
                "form",
                { class: "panel", on: { submit } },
                h(
                    "fieldset",
                    { class: "choices" },
                    h("legend", {}, "Best of"),
                    ...BEST_OF_OPTIONS.map(option)
                ),
                h("button", { class: "panel__go", attrs: { type: "submit" } }, "Start")
            )
        )
    );
};

// ---------- Rounds ----------

const dots = (match: Match) =>
    h(
        "div",
        {
            class: "dots",
            attrs: {
                role: "img",
                "aria-label": `Best of ${match.bestOf}: ${match.names.left} ${wins(match, "left")}, ${match.names.right} ${wins(match, "right")}`,
            },
        },
        ...Array.from({ length: match.bestOf }, (_, i) => {
            const round = match.rounds.at(i);
            return h("span", { class: `dot${round ? ` dot--${round.winner}` : ""}` });
        })
    );

const resultBody = (match: Match, round: Round, side: Side) => {
    const won = round.winner === side;

    if (round.reason === "early") {
        return won
            ? h("div", { class: "result" }, h("p", { class: "result__big result__big--quiet" }, "+1"), h("p", { class: "result__unit" }, "a free round"))
            : h("div", { class: "result" }, h("p", { class: "result__big result__big--word" }, "Too early"), h("p", { class: "result__unit" }, `the round goes to ${match.names[other(side)]}`));
    }

    return h(
        "div",
        { class: `result${won ? "" : " result--lost"}` },
        h("p", { class: "result__big" }, ms(round.times[side])),
        h("p", { class: "result__unit" }, round.times[side] === null ? "no press" : "milliseconds")
    );
};

export const arenaView = (
    match: Match,
    phase: Phase,
    round: Round | null,
    on: Handlers
): HTMLElement => {
    const number = match.rounds.length + (phase === "result" ? 0 : 1);

    const half = (side: Side) =>
        h(
            "div",
            {
                class: `half half--${side}`,
                on: {
                    pointerdown: (event) => {
                        if ((event.target as HTMLElement).closest("button")) return;
                        event.preventDefault();
                        on.press(side, event.timeStamp);
                    },
                },
            },
            h(
                "div",
                { class: "half__head" },
                h("p", { class: "half__name" }, match.names[side]),
                phase === "result" && round?.winner === side
                    ? h("p", { class: "badge" }, "Wins")
                    : h("p", { class: "half__score" }, String(wins(match, side)))
            ),
            phase === "result" && round ? resultBody(match, round, side) : h("div"),
            phase === "result" ? h("div", { class: "half__foot" }) : h("div", { class: "half__foot" }, keycap(side), hint(side))
        );

    return h(
        "div",
        { class: `split split--${phase}`, attrs: { "aria-live": "assertive" } },
        half("left"),
        half("right"),
        h(
            "div",
            { class: "centre" },
            phase === "wait" && across("across--signal", "Wait"),
            phase === "signal" && h("p", { class: "across across--signal across--now" }, "Now"),
            phase !== "result" &&
                across("across--meta", `ROUND ${number} · BEST OF ${match.bestOf}`),
            phase === "result" &&
                h(
                    "div",
                    { class: "centre__foot" },
                    dots(match),
                    h(
                        "button",
                        { class: "next", attrs: { type: "button", "data-autofocus": true }, on: { click: on.next } },
                        matchWinner(match) ? "See who won · Space" : "Next round · Space"
                    )
                )
        )
    );
};

// ---------- Match over ----------

export const doneView = (match: Match, on: Handlers): HTMLElement => {
    const winner = matchWinner(match) as Side;

    const half = (side: Side) =>
        h(
            "div",
            { class: `half half--${side}` },
            h(
                "div",
                { class: "half__head" },
                h("p", { class: "half__name" }, match.names[side]),
                h("p", { class: "half__score" }, String(wins(match, side)))
            ),
            h(
                "div",
                { class: `best${side === winner ? "" : " best--lost"}` },
                h("p", { class: "best__label" }, "Best reaction"),
                h("p", { class: "best__time" }, ms(bestTime(match, side)), h("span", {}, " ms"))
            )
        );

    return h(
        "div",
        { class: "split split--done" },
        half("left"),
        half("right"),
        h(
            "div",
            { class: "centre" },
            h("h2", { class: "across across--title" }, `${match.names[winner]} wins`),
            h(
                "div",
                { class: "centre__foot" },
                h(
                    "div",
                    { class: "panel" },
                    h("button", { class: "panel__go", attrs: { type: "button", "data-autofocus": true }, on: { click: on.rematch } }, "Rematch"),
                    h("button", { class: "panel__quiet", attrs: { type: "button" }, on: { click: on.setup } }, "Change setup")
                )
            )
        )
    );
};
