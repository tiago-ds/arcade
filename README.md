# Arcade

Small browser games, built to be played in under a minute and shared.

| Game | What it is |
|---|---|
| [Daily Chord](games/daily-chord/) | Hear a chord and name it in six guesses. Each note of a guess is marked filled (same note, same place), amber (in the chord, other place) or dashed (not in it). A new chord every day, the same one for everybody. |
| [Internal Clock](games/internal-clock/) | Hold a button for exactly the target time (5 to 20 s), with no timer on screen. One try a day, and the share shows how far off you were. |
| [Tune In](games/tune-in/) | A party game for a shared screen, phone to TV: the clue giver writes a theme (two ends of a dial), peeks at a hidden target and gives a clue, and the team drags the needle. Two teams playing to 5, 10 or 15, or one team over 5, 7 or 10 rounds. Rebuilt from Wavelength (moved here from `web-wavelength` with its history); the old address redirects. Has its own radio look. |
| [Hue Know](games/hue-know/) | A colour game for two at one screen: one player sees a paint chip and clues it in one word, then two; the other picks it from a wall of 288 chips. Five rounds, swapping roles, and every colour leaves named after its clue. Has its own paint shop look. |
| [Blink](games/blink/) | A reaction duel for two at one screen: after a random wait the screen turns blue, and the first to press (A or L, or a tap on their half) wins the round. Pressing early, or within 100 ms, is a false start. Best of 1, 3 or 5. Has its own black and white split look. |
| [Frankendoodle](games/frankendoodle/) | A drawing game for 2 to 5 on one device. Each player draws a part of a creature (head, body, legs, sometimes a tail or a hat), seeing only the bottom edge of the part above; then the whole creature is revealed, named and kept in a gallery on the device. An optional timer and theme. Its own sketchbook look. |
| [Goldfish](games/goldfish/) | A word game for two teams of 2 or more (4 to 12 players) on one device. Everyone secretly adds words to the bowl, then the teams guess the same words over three rounds: describe, one word, act it out. The bowl is the timer: its water drains as the turn runs out. Its own teal look. |
| [Snooze](games/snooze/) | A Battleship-style game with sleepy creatures instead of ships, for two on one device or one against the computer. Each side hides its creatures (a line, an L, a T, a square) on an 8×8 or 10×10 grid, where they can't touch; then you find the other side's one square at a time, going again after a hit. A found creature wakes up. The computer counts where each creature could still be. Its own night-blue look. |
| [Last Slice](games/last-slice/) | A race to the last slice of pizza for two or four on one device, or one against the computer. Each turn an ant walks one tile on a 9×9 picnic cloth, or its player lays a popsicle stick (a wall two tiles long); a stick may never shut an ant out. Walking onto an ant jumps over it. One round per player, each starting one; a tie on rounds goes to the fewest turns. Its own picnic look. |

Ideas for the next ones are in [ideas/README.md](ideas/README.md).

## Running

```sh
npm install
npm run dev        # lobby at /, each game at /games/<name>/
npm run build      # static site in dist/
```

## Layout

- `index.html`: the lobby that lists the games.
- `games/<name>/`: one folder per game, each with its own `index.html`. The build picks up every folder in `games/` automatically.
- `shared/`: what the games have in common: `styles/site.css` (the look of tiago-campelo.dev, which each game builds on and can override), the synth from hand-piano, daily seeding and safe localStorage.

## Adding a game

1. Create `games/<name>/index.html` and its script, with its words in a
   `strings.ts` (see Languages).
2. Add a card for it in the root `index.html` (its description goes in
   `shared/lobby.ts`) and a row in the table above.

## Languages

Every game plays in English and Brazilian Portuguese. It starts in the
browser's language (English if neither matches), and the EN | PT switch
overrides it for the whole arcade.

- `shared/i18n.ts` picks the language, re-renders on a switch, and has
  `plural` and `formatNumber` (0.231 or 0,231).
- Each game keeps its words in a `strings.ts` next to its code, made with
  `defineStrings({ en, pt })`; a key missing in Portuguese fails the type
  check. Text that sits in plain HTML is marked `data-i18n="key"` (or
  `data-i18n-attr="aria-label:key"`) and filled by `translatePage`.
- Page titles and link previews stay in English.
- Chord names stay C D E in both languages.

## Deploying

Pushing to `main` builds the site and publishes it to GitHub Pages at
https://tiago-campelo.dev/arcade/ (see `.github/workflows/deploy.yml`).

## Link previews

Each page's Open Graph tags point to an image in `public/og/` (1200×630), which
chat apps and social sites show when a link is shared. The images are drawn in
`design/og.html` and rendered with:

```sh
npm install --no-save puppeteer-core && node design/render-images.mjs
```

A new game needs a variant in `design/og.html`, its name in the script's
`VARIANTS`, and the tags in its `index.html`.
