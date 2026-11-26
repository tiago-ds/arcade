# Who Is It (working title)

A Guess Who-style game for two players at one screen. One player has a secret character; the other asks yes/no questions out loud and closes faces until they guess. Then they swap. Fewer questions wins.

Guess Who (Cara a Cara in Brazil) is a trademark, so the game has its own name and its own art.

- [Brief for the designer](designer-brief.md): the face parts we need drawn.
- [Names](names.md): the pool of names for the characters.

## The board
About 24 characters, each with a name from a fixed list. Each face is mixed from drawn parts (face shape, hair, glasses, hat, beard, clothes) with colours set in code, so every board is new.

## How a round goes
1. The game makes a new board.
2. The picker takes the device. A "look away" screen asks the guesser not to look.
3. The picker draws or picks the secret character and sees it.
4. The picker hands the device to the guesser.
5. The guesser asks yes/no questions out loud ("Do they wear glasses?"). The picker answers out loud.
6. After each question, the guesser taps "+1 question", then taps faces to close them. Tapping a closed face opens it again.
7. If the picker forgets their character, they hold a small peek button to see it again.
8. When ready, the guesser chooses "It's them!" and taps a face. The game shows whether it was right, and the secret character.
9. Swap roles and play again on a new board.

Questions are counted by the button, not by closed faces, because one "no" can close several faces at once.

## Screens
- Start: how to play, start button.
- Hand-over: "look away", then "show me" for the picker.
- Secret: the picker's character, big, with its name. "Done, hand it over".
- Board: the 24 faces in a grid, the question counter, "+1 question", "It's them!", the hold-to-peek button.
- Reveal: right or wrong, the secret character, the number of questions.
- Score: both players' question counts after each pair of rounds, the winner, play again.

## Scoring
Each player guesses once per pair of rounds. Fewer questions wins. A wrong final guess loses the round (or counts as a set penalty; to settle). A tie is a tie.

## Layout and language
- Made for a device held upright; works on a laptop. Game copy never says "phone".
- English and Brazilian Portuguese, like every arcade game.
- 24 faces in a 4 × 6 grid on a narrow screen, about 60px each. Names under the faces, small.

## The code side
- Board generator: every askable trait appears on roughly a quarter to half of the 24 faces, so a good question splits the board.
- No two faces too alike: each pair differs in at least 2 askable traits.
- Avoid clashing combinations (see the brief: hats and hair).
- Names: 24 drawn at random from the pool in [names.md](names.md), no repeats on a board.
- Parts are SVG with named fills, recoloured in code.

## Decided
- Two players, one screen, questions asked out loud.
- The screen only closes faces, counts questions, and checks the final guess.
- Faces are mixed from drawn parts; colours by code.
- Questions are about accessories, hair and clothes, never skin tone or bodies.
- A pool of about 60 names that read in both languages.

## Open
- The name of the game (Who Is It is a working title), in both languages.
- The look: the designer's style, and how it fits the arcade.
- Does the picker choose the secret character, or does the game draw one at random?
- Best of how many rounds? One pair, or best of three pairs?
- What a wrong final guess costs: lose the round, or a fixed number of extra questions.
- Do names match the look of the face, or are they random?
- Is "+1 question" one tap per question, or should it undo if pressed by mistake?
