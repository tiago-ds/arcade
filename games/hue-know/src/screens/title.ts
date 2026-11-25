import { h } from "../../../../shared/dom";
import { start } from "../game";
import { langSwitch } from "../../../../shared/i18n";
import { t } from "../strings";
import type { Screen } from "./layout";

// Decorative chips for the title fan. Names in the house style: a feeling
// plus a colour, the way clues end up named on the reveal.
const FAN = [
    { name: () => t("fanTeal"), code: "HK 200", colour: "oklch(0.62 0.1 200)", turn: "-9deg" },
    { name: () => t("fanMustard"), code: "HK 092", colour: "oklch(0.78 0.13 92)", turn: "-1deg" },
    { name: () => t("fanPlum"), code: "HK 330", colour: "oklch(0.48 0.12 330)", turn: "8deg" },
];

export const titleScreen: Screen = (state, act) => {
    const one = h("input", {
        class: "field",
        attrs: { id: "player-one", type: "text", placeholder: t("namePlaceholder"), maxlength: "16", autocomplete: "off", "data-autofocus": true, value: state.players[0] },
    });
    const two = h("input", {
        class: "field",
        attrs: { id: "player-two", type: "text", placeholder: t("namePlaceholder"), maxlength: "16", autocomplete: "off", value: state.players[1] },
    });

    const submit = (event: SubmitEvent) => {
        event.preventDefault();
        // Empty names stay empty and show in the current language.
        act(start(state, [one.value.trim(), two.value.trim()]));
    };

    return h(
        "div",
        { class: "title" },
        h(
            "div",
            { class: "title__intro" },
            h("p", { class: "kicker" }, t("kicker")),
            h("h1", { class: "title__name" }, "Hue Know"),
            h(
                "p",
                { class: "title__lead" },
                t("intro")
            ),
            h(
                "form",
                { class: "title__form", on: { submit } },
                h(
                    "div",
                    { class: "title__players" },
                    h("label", { class: "label", attrs: { for: "player-one" } }, t("playerOne"), one),
                    h("label", { class: "label", attrs: { for: "player-two" } }, t("playerTwo"), two)
                ),
                h("button", { class: "btn", attrs: { type: "submit" } }, t("start")),
                h(
                    "p",
                    { class: "title__rules" },
                    t("rules")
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
                        h("span", { class: "paint__name" }, chip.name()),
                        h("span", { class: "paint__code" }, chip.code)
                    )
                )
            )
        ),
        langSwitch()
    );
};
