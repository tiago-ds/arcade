// Every game the arcade lists, in lobby order. The lobby draws its cards
// from this, and the build publishes it as games.json so the portfolio can
// list the same games without copying them by hand.
//
// Plain data, no DOM: vite.config.ts imports it too.

export type GameGroup = "arcade" | "older";

export type Game = {
	id: string;
	name: string;
	// An arcade game's path, relative to the lobby; an older game's full address.
	url: string;
	group: GameGroup;
	// The card's icon, in public/icons/.
	icon: string;
	description: { en: string; pt: string };
	github?: string;
};

const arcade = (id: string, name: string, description: Game["description"]): Game => ({
	id,
	name,
	url: `games/${id}/`,
	group: "arcade",
	icon: `icons/${id}.svg`,
	description,
});

export const GAMES: Game[] = [
	arcade("daily-chord", "Daily Chord", {
		en: "Hear a chord, name it in six tries.",
		pt: "Ouça um acorde e descubra qual é em seis tentativas.",
	}),
	arcade("internal-clock", "Internal Clock", {
		en: "Hold for the exact time. No timer, one try a day.",
		pt: "Segure pelo tempo exato. Sem cronômetro, uma tentativa por dia.",
	}),
	arcade("tune-in", "Tune In", {
		en: "Write a theme, give a clue, and find the spot on the dial. Two teams, or one.",
		pt: "Escreva um tema, dê uma dica e encontre o ponto certo. Dois times, ou um.",
	}),
	arcade("hue-know", "Hue Know", {
		en: "Clue a paint chip in one word, then two. A colour game for two.",
		pt: "Dê dicas de uma cor em uma palavra, depois em duas. Um jogo de cores para dois.",
	}),
	arcade("blink", "Blink", {
		en: "A reaction duel for two: press when it turns blue, not before.",
		pt: "Um duelo de reflexo para dois: aperte quando ficar azul, não antes.",
	}),
	arcade("frankendoodle", "Frankendoodle", {
		en: "Draw a creature one part at a time, each of you seeing only where the last part ends. For 2 to 5.",
		pt: "Desenhem uma criatura uma parte de cada vez, cada um vendo só onde a anterior termina. De 2 a 5.",
	}),
	arcade("goldfish", "Goldfish", {
		en: "Fill the bowl with words, then guess them three times: describe, one word, act it out. Two teams.",
		pt: "Encham o aquário de palavras e adivinhem três vezes: descrevendo, com uma palavra e com mímica. Dois times.",
	}),
	arcade("snooze", "Snooze", {
		en: "Hide your sleepy creatures, then find the other side's one square at a time. For two, or against the computer.",
		pt: "Esconda suas criaturas dorminhocas e encontre as do outro lado, uma casa por vez. Para dois, ou contra o computador.",
	}),
	arcade("last-slice", "Last Slice", {
		en: "One slice of pizza is left: walk your ant to it, or block the other ant with sticks. For 2 or 4, or against the computer.",
		pt: "Sobrou uma fatia de pizza: leve sua formiga até ela, ou feche o caminho da outra com palitos. Para 2 ou 4, ou contra o computador.",
	}),
	{
		id: "poke-quiz",
		name: "Poke Quiz",
		url: "https://tiago-campelo.dev/poke-quiz-ui/",
		group: "older",
		icon: "icons/poke-quiz.svg",
		description: {
			en: "Five Pokémon silhouettes a day, the same for everyone.",
			pt: "Cinco silhuetas de Pokémon por dia, as mesmas para todo mundo.",
		},
		github: "https://github.com/tiago-ds/poke-quiz-ui",
	},
	{
		id: "tic-tac-toe",
		name: "Tic-tac-toe",
		url: "https://tiago-campelo.dev/tic-tac-toe/",
		group: "older",
		icon: "icons/tic-tac-toe.svg",
		description: {
			en: "Three pieces each: placing a fourth removes your oldest.",
			pt: "Três peças para cada um: a quarta tira a mais antiga.",
		},
		github: "https://github.com/tiago-ds/tic-tac-toe",
	},
];
