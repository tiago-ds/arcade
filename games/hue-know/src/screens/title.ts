import { h } from "../../../../shared/dom";
import { start } from "../game";
import type { Screen } from "./layout";

// Decorative chips for the title fan. Names in the house style: a feeling
// plus a colour, the way clues end up named on the reveal.
const FAN = [
    { name: "Tuesday Teal", code: "HK 200", colour: "oklch(0.62 0.1 200)", turn: "-9deg" },
    { name: "Sad Mustard", code: "HK 092", colour: "oklch(0.78 0.13 92)", turn: "-1deg" },
    { name: "Not Quite Plum", code: "HK 330", colour: "oklch(0.48 0.12 330)", turn: "8deg" },
];

export const titleScreen: Screen = (state, act) => {
    const one = h("input", {
        class: "field",
        attrs: { id: "player-one", type: "text", placeholder: "Name", maxlength: "16", autocomplete: "off", "data-autofocus": true, value: state.players[0] },
    });
    const two = h("input", {
        class: "field",
        attrs: { id: "player-two", type: "text", placeholder: "Name", maxlength: "16", autocomplete: "off", value: state.players[1] },
    });

    const submit = (event: SubmitEvent) => {
        event.preventDefault();
        act(start(state, [one.value.trim() || "Player one", two.value.trim() || "Player two"]));
    };

    return h(
        "div",
        { class: "title" },
        h(
            "div",
            { class: "title__intro" },
            h("p", { class: "kicker" }, "THE PAINT SHOP FOR TWO"),
            h("h1", { class: "title__name" }, "Hue Know"),
            h(
                "p",
                { class: "title__lead" },
                "Clue a colour in one word, then two. Every colour you play goes home with your clue as its name."
            ),
            h(
                "form",
                { class: "title__form", on: { submit } },
                h(
                    "div",
                    { class: "title__players" },
                    h("label", { class: "label", attrs: { for: "player-one" } }, "Player one", one),
                    h("label", { class: "label", attrs: { for: "player-two" } }, "Player two", two)
                ),
                h("button", { class: "btn", attrs: { type: "submit" } }, "Start"),
                h(
                    "p",
                    { class: "title__rules" },
                    "Five rounds, swapping roles each round. One of you sees a colour and types a clue; the other picks a chip. Then a second clue, and one chance to move."
                )
            )
        ),
        h(
            "div",
            { class: "fan", attrs: { "aria-hidden": "true" } },
            ...FAN.map((chip) =>
                h(
                    "div",
                    { class: "paint paint--fan", style: { "--turn": chip.turn } },
                    h("div", { class: "paint__colour", style: { background: chip.colour } }),
                    h(
                        "div",
                        { class: "paint__caption" },
                        h("span", { class: "paint__name" }, chip.name),
                        h("span", { class: "paint__code" }, chip.code)
                    )
                )
            )
        )
    );
};
