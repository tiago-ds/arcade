# Who Is It: brief for the designer

Hi, and thanks for helping. This is a small two-player guessing game in the style of Guess Who, played on one screen. A board shows about 24 characters. One player has a secret character, and the other asks yes/no questions ("Do they wear a hat?") to find out who it is.

We don't want 24 finished drawings. We want a kit of parts (faces, hair, glasses, hats and so on) that the game puts together in code, so every board is a new set of people. That changes how the parts need to be drawn. The rules are below.

## 1. One template for everything
Every part is drawn on the same canvas, with the head in the same place and the same size. Any hair has to fit any face, and any hat any head.

The game stacks the parts in a fixed order, bottom to top:

| Layer | Part |
|---|---|
| 1 | Background |
| 2 | Clothes |
| 3 | Neck and face |
| 4 | Ears |
| 5 | Back hair (the part behind the head) |
| 6 | Eyes |
| 7 | Eyebrows |
| 8 | Nose |
| 9 | Mouth |
| 10 | Facial hair |
| 11 | Glasses |
| 12 | Front hair (fringe, the part over the face) |
| 13 | Hat |
| 14 | Earrings |

A hairstyle is usually two files: back hair and front hair.

## 2. Colour by code, not by drawing
Please draw each part once, in flat colours, using a few named colours that the game swaps out: `skin`, `hair`, `top` (clothes) and `accent` (a second colour for stripes, hat bands and so on). Lines and shadows can stay a fixed colour.

So 8 hairstyles × 6 hair colours give 48 looks from 8 drawings. Rough counts we have in mind:

| Part | How many |
|---|---|
| Face shapes | 6 |
| Hairstyles | 8 (include bald or very short) |
| Glasses | 4 |
| Hats | 5 |
| Beards and moustaches | 4 |
| Tops | 6 |
| Eyes, eyebrows, noses, mouths | 3 or 4 each |
| Earrings | 2 |

With colours on top, that is thousands of different people.

## 3. Readable at thumbnail size
On a small screen, 24 faces fit in a grid at about 60px each. The traits people will ask about must read at that size: glasses, hat, beard, earrings, curly hair, a striped top. Small details like eye shape won't work as questions, so they don't need to stand out. Please check your parts at 60px.

## 4. A clear yes or no
Each trait the players can ask about is either clearly there or clearly not. Big round glasses or no glasses, not thin frames. A full beard or a clean face, not stubble. Long hair or short hair, nothing in between that could start an argument.

## 5. Parts that clash
A hat hides the top of the hair. For each hairstyle, please draw a version that sits under a hat (often just the back hair and what shows below the brim). If a hairstyle can't work with a hat, tell us and we will never combine them. The same goes for any other pair that looks wrong, like big glasses with a certain fringe: a short list of "don't combine" is fine.

## 6. Questions are about accessories
We want a wide range of skin tones and faces, but the game's questions are about hats, glasses, hair and clothes. Skin tone and body shape are never something to ask about. So please keep all bodies the same size and shape, and put the variety in what people wear and how they do their hair.

## 7. Style
Friendly, simple, flat. The game is for all ages, played between friends and family. Characters should look like people you might know, not cartoons of types.

## What we need from you
- One template canvas with the head position marked.
- The parts in the counts above (we can talk about the numbers).
- An under-a-hat version of each hairstyle, or a list of combinations not to use.
- A short list of any other clashing combinations.
- A few sample people put together from the parts, at full size and at 60px, so we can check they read.

## File format
- One SVG per part, all on the same canvas size (for example 512 × 512).
- Flat shapes only: no gradients, no filters, no embedded images.
- Recolourable fills named by their colour role: give those shapes an `id` or `class` of `skin`, `hair`, `top` or `accent`. Draw them in any placeholder colour.
- File names like `hair-front-curly.svg`, `hair-back-curly.svg`, `hair-back-curly-hat.svg`, `glasses-round.svg`, `hat-cap.svg`.
- Text-free: names are added by the game.
