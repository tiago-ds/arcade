// The lobby: translates the game cards and holds the language switch.

import { defineStrings, langSwitch, onLangChange, translatePage } from "./i18n";
import "./styles/lang.css";

const t = defineStrings({
	en: {
		dailyChord: "Hear a chord, name it in six tries.",
		internalClock: "Hold for the exact time. No timer, one try a day.",
		tuneIn: "Write a theme, give a clue, and find the spot on the dial. Two teams, or one.",
		hueKnow: "Clue a paint chip in one word, then two. A colour game for two.",
		blink: "A reaction duel for two: press when it turns blue, not before.",
		frankendoodle: "Draw a creature one part at a time, each of you seeing only where the last part ends. For 2 to 5.",
	},
	pt: {
		dailyChord: "Ouça um acorde e descubra qual é em seis tentativas.",
		internalClock: "Segure pelo tempo exato. Sem cronômetro, uma tentativa por dia.",
		tuneIn: "Escreva um tema, dê uma dica e encontre o ponto certo. Dois times, ou um.",
		hueKnow: "Dê dicas de uma cor em uma palavra, depois em duas. Um jogo de cores para dois.",
		blink: "Um duelo de reflexo para dois: aperte quando ficar azul, não antes.",
		frankendoodle: "Desenhem uma criatura uma parte de cada vez, cada um vendo só onde a anterior termina. De 2 a 5.",
	},
});

const translate = () => translatePage((key) => t(key as Parameters<typeof t>[0]));

document.getElementById("lobby-header")?.append(langSwitch());
onLangChange(translate);
translate();
