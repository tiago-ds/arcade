import { onLangChange } from "../../../shared/i18n";
import { load, save } from "../../../shared/storage";
import "../../../shared/styles/lang.css";
import { SETUP_KEY } from "./constants";
import { type Phase, type Setup, type State, initialState } from "./game";
import { type Screen, drawScreen, galleryScreen, handoverScreen, revealScreen, setupScreen } from "./view";

// @ts-ignore
import "./styles.scss";

const SCREENS: Record<Phase, Screen> = {
    setup: setupScreen,
    handover: handoverScreen,
    draw: drawScreen,
    reveal: revealScreen,
    gallery: galleryScreen,
};

const root = document.getElementById("app") as HTMLElement;
let state: State = initialState(load<Setup>(SETUP_KEY, { players: ["", ""], timer: false, theme: "" }));
let cleanups: (() => void)[] = [];

const render = () => {
    cleanups.forEach((cleanup) => cleanup());
    cleanups = [];
    root.replaceChildren(SCREENS[state.phase](state, act, (cleanup) => cleanups.push(cleanup)));
    root.dataset.phase = state.phase;
    (root.querySelector("[data-autofocus]") as HTMLElement | null)?.focus({ preventScroll: true });
};

const act = (next: State) => {
    if (next.setup !== state.setup) save(SETUP_KEY, next.setup);
    const moved = next.phase !== state.phase;
    state = next;
    render();
    if (moved) window.scrollTo(0, 0);
};

// The switch shows on the setup, reveal and gallery screens, never mid-drawing.
onLangChange(render);

render();
