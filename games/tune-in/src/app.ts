import { load, save } from "../../../shared/storage";
import { STORAGE_KEY } from "./constants";
import { type Phase, type Setup, type State, initialState } from "./game";
import {
    type Screen,
    endScreen,
    guessScreen,
    peekScreen,
    revealScreen,
    setupScreen,
    themeScreen,
} from "./view";

// @ts-ignore
import "./styles.scss";

const SCREENS: Record<Phase, Screen> = {
    setup: setupScreen,
    theme: themeScreen,
    peek: peekScreen,
    guess: guessScreen,
    reveal: revealScreen,
    end: endScreen,
};

const DEFAULT_SETUP: Setup = { mode: "versus", names: ["Team A", "Team B"], goal: 10 };

const root = document.getElementById("app") as HTMLElement;
let state: State = initialState(load<Setup>(STORAGE_KEY, DEFAULT_SETUP));

const render = () => {
    root.replaceChildren(SCREENS[state.phase](state, act));
    root.dataset.phase = state.phase;
    (root.querySelector("[data-autofocus]") as HTMLElement | null)?.focus({ preventScroll: true });
};

const act = (next: State) => {
    if (next.setup !== state.setup) save(STORAGE_KEY, next.setup);
    const moved = next.phase !== state.phase;
    state = next;
    render();
    if (moved) window.scrollTo(0, 0);
};

render();
