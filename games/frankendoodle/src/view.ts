// The screens. Each turns the state into elements and hands the next state
// to `act`; work that outlives a screen (timers, the pad's resize watch)
// registers its clean-up with `leave`.

import { h } from "../../../shared/dom";
import { langSwitch } from "../../../shared/i18n";
import { INKS, MAX_PLAYERS, MIN_PLAYERS, SIZES, TIMER_SECONDS } from "./constants";
import { PART_H, PART_W, SEAM } from "./constants";
import { loose, renderCreature, seamOf } from "./creature";
import {
    type Setup,
    type State,
    another,
    beginDrawing,
    current,
    finishPart,
    previous,
    rename,
    isLastPart,
    start,
    toGallery,
    toSetup,
} from "./game";
import * as gallery from "./gallery";
import { type Pen, createPad } from "./pad";
import { t } from "./strings";

export type Act = (next: State) => void;
export type Leave = (cleanup: () => void) => void;
export type Screen = (state: State, act: Act, leave: Leave) => HTMLElement;

const DOODLE =
    '<svg viewBox="0 0 300 200" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M125 200 C 100 170, 80 110, 110 70 C 130 40, 170 40, 190 70 C 220 110, 200 170, 175 200"/><path d="M112 68 L 96 22 L 132 52"/><path d="M188 68 L 208 20 L 168 50"/><circle cx="132" cy="105" r="11"/><circle cx="172" cy="100" r="16"/></g></svg>';

const doodle = () => {
    const span = h("span", { class: "doodle" });
    span.innerHTML = DOODLE;
    return span;
};

const playerName = (state: State, index: number) => state.setup.players[index] || t("player")(index + 1);

// ---------- Setup ----------

export const setupScreen: Screen = (state, act) => {
    let players = state.setup.players.length >= MIN_PLAYERS ? [...state.setup.players] : ["", ""];
    let timer = state.setup.timer;
    let themeOn = state.setup.theme !== "";
    let theme = state.setup.theme;

    const form = h("form", { class: "setup", attrs: { novalidate: true } });
    const galleryLink = h("button", { class: "link", attrs: { type: "button" }, on: { click: () => act(toGallery(state)) } });
    gallery.count().then((n) => (galleryLink.textContent = t("galleryLink")(n)));

    const draw = () => {
        const rows = players.map((name, i) =>
            h(
                "div",
                { class: "player" },
                h("label", { class: "player__number", attrs: { for: `player-${i}` } }, String(i + 1)),
                h("input", {
                    class: "field",
                    attrs: { id: `player-${i}`, type: "text", value: name, maxlength: "16", autocomplete: "off", placeholder: t("player")(i + 1), "aria-label": t("player")(i + 1) },
                    on: { input: (e) => (players[i] = (e.target as HTMLInputElement).value) },
                }),
                players.length > MIN_PLAYERS &&
                    h(
                        "button",
                        {
                            class: "icon-btn",
                            attrs: { type: "button", "aria-label": t("removePlayer")(i + 1) },
                            on: { click: () => { players = players.filter((_, j) => j !== i); draw(); } },
                        },
                        "×"
                    )
            )
        );

        const toggle = (label: string, on: boolean, flip: () => void) =>
            h(
                "label",
                { class: "toggle" },
                h("span", {}, label),
                h("input", { attrs: { type: "checkbox", role: "switch", checked: on }, on: { change: () => { flip(); draw(); } } }),
                h("span", { class: "toggle__track", attrs: { "aria-hidden": "true" } })
            );

        form.replaceChildren(
            h(
                "fieldset",
                { class: "players" },
                h("legend", { class: "kicker" }, t("whoIsDrawing")),
                ...rows,
                players.length < MAX_PLAYERS &&
                    h("button", { class: "btn btn--dashed", attrs: { type: "button" }, on: { click: () => { players = [...players, ""]; draw(); (form.querySelector(`#player-${players.length - 1}`) as HTMLElement)?.focus(); } } }, t("addPlayer")),
                h("p", { class: "hint" }, t("partsHint"))
            ),
            h(
                "div",
                { class: "options" },
                toggle(t("timerOption"), timer, () => (timer = !timer)),
                toggle(t("themeOption"), themeOn, () => (themeOn = !themeOn)),
                themeOn &&
                    h("input", {
                        class: "field",
                        attrs: { type: "text", value: theme, maxlength: "60", placeholder: t("themePlaceholder"), "aria-label": t("themeOption") },
                        on: { input: (e) => (theme = (e.target as HTMLInputElement).value) },
                    })
            ),
            h("button", { class: "btn btn--main", attrs: { type: "submit" } }, t("startDrawing")),
            galleryLink
        );
    };

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const setup: Setup = {
            players: players.map((p) => p.trim()),
            timer,
            theme: themeOn ? theme.trim() : "",
        };
        act(start(state, setup));
    });

    draw();

    return h(
        "div",
        { class: "screen" },
        langSwitch(),
        h("div", { class: "title" }, doodle(), h("h1", { class: "wordmark" }, "Frankendoodle")),
        h("p", { class: "lead" }, t("tagline")),
        form
    );
};

// ---------- Handing over ----------

export const handoverScreen: Screen = (state, act) => {
    const part = current(state);
    const before = previous(state);
    const total = state.creature!.parts.length;
    const name = playerName(state, part.player);

    const line = !before
        ? t("starts")(name, part.kind)
        : before.player === part.player
          ? t("again")(name, part.kind)
          : t("handOver")(playerName(state, before.player), name, before.kind);

    return h(
        "div",
        { class: "screen screen--center" },
        h("p", { class: "kicker" }, t("kicker")(state.part + 1, total, part.kind)),
        h("h1", { class: "handover__title" }, t("turn")(name)),
        h("p", { class: "lead" }, line),
        state.setup.theme && h("p", { class: "theme" }, t("theme")(state.setup.theme)),
        h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(beginDrawing(state)) } }, t("ready")(name))
    );
};

// ---------- Drawing ----------

export const drawScreen: Screen = (state, act, leave) => {
    const part = current(state);
    const before = previous(state);
    const total = state.creature!.parts.length;
    const name = playerName(state, part.player);
    const last = isLastPart(state);

    let pen: Pen = { color: INKS[0].value, size: SIZES[1] };
    let inkBeforeEraser = pen.color;

    const pad = createPad(() => pen, () => {});
    pad.element.setAttribute("aria-label", t("padLabel")(part.kind));
    leave(() => pad.dispose());

    const finish = () => act(finishPart(state, pad.strokes()));

    // Ink inside the bottom strip is what the next player gets to join.
    const reachesStrip = () =>
        pad.strokes().some((s) => s.color !== null && s.points.some(([, y]) => y >= PART_H - SEAM));

    // Before handing over with nothing in the strip, ask once.
    let warned = false;
    const doneButton = h("button", { class: "btn btn--main", attrs: { type: "button" } }, last ? t("doneReveal") : t("doneHandOver"));
    const done = () => {
        if (!last && !warned && !reachesStrip()) {
            warned = true;
            doneButton.textContent = t("nothingReaches");
            doneButton.classList.add("btn--warn");
            return;
        }
        finish();
    };
    doneButton.addEventListener("click", done);

    // The bottom strip of the part above sits under the top of this canvas,
    // so its lines come down into the drawing; dots mark where they leave off.
    const underlay: (Node | false)[] = [];
    if (before) {
        const strip = seamOf(before.strokes, 2);
        strip.className = "underlay";
        underlay.push(
            strip,
            h("div", { class: "fold", attrs: { "aria-hidden": "true" } }),
            ...loose(before.strokes).map(([x, y]) =>
                h("span", {
                    class: "connect",
                    attrs: { "aria-hidden": "true" },
                    style: { left: `${(x / PART_W) * 100}%`, top: `${(y / PART_H) * 100}%` },
                })
            )
        );
    }

    const tools = h("div", { class: "tools" });
    const inks = h("div", { class: "inks", attrs: { role: "group", "aria-label": t("inks") } });

    const drawTools = () => {
        const sizeLabels = [t("thin"), t("medium"), t("thick")];
        tools.replaceChildren(
            h(
                "div",
                { class: "tools__group" },
                ...SIZES.map((size, i) =>
                    h(
                        "button",
                        {
                            class: "size",
                            attrs: { type: "button", "aria-label": sizeLabels[i], "aria-pressed": String(pen.size === size && pen.color !== null) },
                            on: { click: () => { pen = { color: pen.color ?? inkBeforeEraser, size }; drawTools(); } },
                        },
                        h("span", { style: { width: `${size / 2 + 3}px`, height: `${size / 2 + 3}px` } })
                    )
                )
            ),
            h(
                "div",
                { class: "tools__group" },
                h("button", {
                    class: "chip",
                    attrs: { type: "button", "aria-pressed": String(pen.color === null) },
                    on: { click: () => { if (pen.color !== null) inkBeforeEraser = pen.color; pen = { color: pen.color === null ? inkBeforeEraser : null, size: pen.size }; drawTools(); } },
                }, t("eraser")),
                h("button", { class: "chip", attrs: { type: "button" }, on: { click: () => pad.undo() } }, t("undo"))
            )
        );
        inks.replaceChildren(
            ...INKS.map((ink) =>
                h("button", {
                    class: "ink",
                    attrs: { type: "button", "aria-label": t("ink")(ink.id), "aria-pressed": String(pen.color === ink.value) },
                    style: { background: ink.value },
                    on: { click: () => { pen = { color: ink.value, size: pen.size }; inkBeforeEraser = ink.value; drawTools(); } },
                })
            )
        );
    };
    drawTools();

    // The optional timer ends the part on its own.
    const clock = h("p", { class: "clock", attrs: { "aria-live": "off" } });
    if (state.setup.timer) {
        const ends = performance.now() + TIMER_SECONDS * 1000;
        const tick = () => {
            const left = Math.max(0, Math.ceil((ends - performance.now()) / 1000));
            clock.textContent = t("timeLeft")(left);
            clock.classList.toggle("clock--low", left <= 10);
            if (left === 0) finish();
        };
        tick();
        const id = window.setInterval(tick, 250);
        leave(() => window.clearInterval(id));
    }

    return h(
        "div",
        { class: "screen screen--draw" },
        h(
            "div",
            { class: "draw__head" },
            h("p", { class: "kicker" }, t("kicker")(state.part + 1, total, part.kind)),
            state.setup.timer && clock
        ),
        h("h1", { class: "draw__title" }, t("drawThe")(name, part.kind)),
        state.setup.theme && h("p", { class: "theme" }, t("theme")(state.setup.theme)),
        before && h("p", { class: "hint" }, t("carryOn")),
        h(
            "div",
            { class: "sheet" },
            h(
                "div",
                { class: "pad-wrap", style: { "--seam": `${(SEAM / PART_H) * 100}%` } },
                ...underlay,
                !last && h("div", { class: "next-sees", attrs: { "aria-hidden": "true" } }, h("span", {}, t("nextSees"))),
                pad.element
            )
        ),
        tools,
        inks,
        doneButton
    );
};

// ---------- Reveal ----------

// A creature's gallery id, kept across redraws of the reveal (a language
// switch, say), so it is saved once and then updated, never duplicated.
// Keyed by its parts, which stay the same object when it is renamed.
const savedIds = new WeakMap<object, number>();
// The name being typed, kept the same way, so a redraw doesn't lose it.
const typedNames = new WeakMap<object, string>();

export const revealScreen: Screen = (state, act, leave) => {
    const creature = state.creature!;
    const names = [...new Set(creature.parts.map((p) => playerName(state, p.player)))];
    const img = h("img", { class: "creature", attrs: { alt: creature.name || t("creature") } });
    let id: number | undefined = savedIds.get(creature.parts);
    let url = "";
    let name = typedNames.get(creature.parts) ?? creature.name;
    leave(() => url && URL.revokeObjectURL(url));

    // Draws the image, shows it and keeps it in the gallery (replacing the
    // earlier version once it has an id).
    const refresh = async () => {
        const image = await renderCreature(creature, { name, footer: t("footer") });
        const png = await image.blob();
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(png);
        img.src = url;
        img.alt = name || t("creature");
        id = (await gallery.save({ ...(id ? { id } : {}), name, players: names, created: Date.now(), png })) ?? id;
        if (id !== undefined) savedIds.set(creature.parts, id);
        return png;
    };
    const first = refresh();

    let typing = 0;
    const input = h("input", {
        class: "field field--name",
        attrs: { id: "creature-name", type: "text", value: name, maxlength: "40", autocomplete: "off" },
        on: {
            input: (e) => {
                name = (e.target as HTMLInputElement).value;
                typedNames.set(creature.parts, name);
                window.clearTimeout(typing);
                // The image and its gallery entry follow the name, in place.
                typing = window.setTimeout(refresh, 600);
            },
        },
    });
    leave(() => window.clearTimeout(typing));

    const share = async () => {
        await first;
        const png = await refresh();
        const file = new File([png], `${(name || "frankendoodle").replace(/[^\p{L}\p{N}]+/gu, "-")}.png`, { type: "image/png" });
        if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
            await navigator.share({ files: [file], title: name || "Frankendoodle" }).catch(() => undefined);
            return;
        }
        const a = h("a", { attrs: { href: url, download: file.name } });
        a.click();
    };

    return h(
        "div",
        { class: "screen screen--reveal" },
        langSwitch(),
        h("p", { class: "kicker" }, t("madeBy")(names.map((n) => n.toUpperCase()))),
        img,
        h("label", { class: "label", attrs: { for: "creature-name" } }, t("whatIsIt"), input),
        h(
            "div",
            { class: "pair" },
            h("button", { class: "btn", attrs: { type: "button" }, on: { click: share } }, t("saveImage")),
            h("button", { class: "btn btn--main", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(another(rename(state, name))) } }, t("another"))
        ),
        h(
            "div",
            { class: "links" },
            h("button", { class: "link", attrs: { type: "button" }, on: { click: () => act(toGallery(rename(state, name))) } }, t("galleryTitle")),
            h("button", { class: "link", attrs: { type: "button" }, on: { click: () => act(toSetup(rename(state, name))) } }, t("changePlayers"))
        )
    );
};

// ---------- Gallery ----------

export const galleryScreen: Screen = (state, act, leave) => {
    const grid = h("ul", { class: "gallery" });
    const note = h("p", { class: "hint" });
    const urls: string[] = [];
    leave(() => urls.forEach((u) => URL.revokeObjectURL(u)));

    const load = async () => {
        if (!(await gallery.available())) {
            note.textContent = t("galleryBlocked");
            return;
        }
        const items = await gallery.list();
        note.textContent = items.length ? "" : t("galleryEmpty");
        grid.replaceChildren(
            ...items.map((item) => {
                const url = URL.createObjectURL(item.png);
                urls.push(url);
                let armed = false;
                const del = h("button", { class: "chip chip--small", attrs: { type: "button" } }, t("delete"));
                del.addEventListener("click", async () => {
                    if (!armed) {
                        armed = true;
                        del.textContent = t("confirmDelete");
                        return;
                    }
                    await gallery.remove(item.id as number);
                    load();
                });
                return h(
                    "li",
                    { class: "gallery__item" },
                    h("img", { attrs: { src: url, alt: item.name || t("creature"), loading: "lazy" } }),
                    h("div", { class: "gallery__row" }, h("p", { class: "gallery__name" }, item.name || "–"), del)
                );
            })
        );
    };
    load();

    return h(
        "div",
        { class: "screen screen--gallery" },
        langSwitch(),
        h("button", { class: "link link--back", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(toSetup(state)) } }, `← ${t("back")}`),
        h("h1", { class: "wordmark wordmark--small" }, t("galleryTitle")),
        note,
        grid
    );
};
