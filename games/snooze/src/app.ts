import { onLangChange } from "../../../shared/i18n";
import { load, save } from "../../../shared/storage";
import "../../../shared/styles/lang.css";
import { type Phase, type Setup, type State, defaultSetup, initialState } from "./game";
import { type Screen, endScreen, hideScreen, lookAwayScreen, playScreen, setupScreen } from "./view";

// @ts-ignore
import "./styles.scss";

const SETUP_KEY = "snooze:setup";
const GAME_KEY = "snooze:game";

const SCREENS: Record<Phase, Screen> = {
    setup: setupScreen,
    lookAway: lookAwayScreen,
    hide: hideScreen,
    play: playScreen,
    end: endScreen,
};

// A game in progress survives a reload. Mid-hiding, it goes back to the
// look-away screen, so a reload never shows someone's creatures.
const saved = load<State | null>(GAME_KEY, null);
let state: State =
    saved && saved.phase in SCREENS && Array.isArray(saved.sides)
        ? saved.phase === "hide" && saved.setup.mode === "two"
            ? { ...saved, phase: "lookAway" }
            : saved
        : initialState(load<Setup>(SETUP_KEY, defaultSetup()));

const root = document.getElementById("app") as HTMLElement;
let cleanups: (() => void)[] = [];

const render = () => {
    cleanups.forEach((cleanup) => cleanup());
    cleanups = [];
    root.replaceChildren(SCREENS[state.phase](state, act, (cleanup) => cleanups.push(cleanup)));
    document.body.dataset.phase = state.phase;
    (root.querySelector("[data-autofocus]") as HTMLElement | null)?.focus({ preventScroll: true });
};

const act = (next: State) => {
    if (next.setup !== state.setup) save(SETUP_KEY, next.setup);
    const moved = next.phase !== state.phase || next.turn !== state.turn;
    state = next;
    save(GAME_KEY, state);
    render();
    if (moved) window.scrollTo(0, 0);
};

// The switch shows on the setup and end screens only.
onLangChange(render);

render();
