import { onLangChange } from "../../../shared/i18n";
import "../../../shared/styles/lang.css";
import { type Phase, type State, initialState } from "./game";
import { clueScreen } from "./screens/clue";
import { endScreen } from "./screens/end";
import { guessScreen } from "./screens/guess";
import type { Screen } from "./screens/layout";
import { peekScreen } from "./screens/peek";
import { revealScreen } from "./screens/reveal";
import { titleScreen } from "./screens/title";

// @ts-ignore
import "./styles.scss";

const SCREENS: Record<Phase, Screen> = {
    title: titleScreen,
    peek: peekScreen,
    clue: clueScreen,
    guess: guessScreen,
    reveal: revealScreen,
    end: endScreen,
};

const root = document.getElementById("app") as HTMLElement;
let state: State = initialState();

const render = () => {
    root.replaceChildren(SCREENS[state.phase](state, act));
    root.dataset.phase = state.phase;
    (root.querySelector("[data-autofocus]") as HTMLElement | null)?.focus();
};

const act = (next: State) => {
    state = next;
    render();
};

// The switch shows on the title and end screens; a redraw keeps the game.
onLangChange(render);

render();
