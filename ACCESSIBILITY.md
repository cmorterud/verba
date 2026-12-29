# Accessibility statement

Verba aims to be usable by everyone, including people who use a keyboard instead of a mouse, a screen reader, a larger text size, or the dark theme. The goal is to meet the Web Content Accessibility Guidelines (WCAG) 2.1 at level AA.

## What works

- **Keyboard only.** Tab to a text, press Enter to look up a word, use the left and right arrow keys to move word by word, Tab to go into the popup, Escape to close it (focus returns to the text).
- **Screen readers.** Each lookup is announced (the word, its meaning and what form it is). Buttons, switches (Cases, Gender), tabs and tables have names and states.
- **Colors.** Text meets the 4.5:1 contrast ratio in the light and the dark theme. The case colors are never the only cue: words are also underlined, verbs are bold and shaded, participles are outlined, and "Colors + hints" writes the case under each word.
- **Zoom and small screens.** The pages reflow down to a 320 px wide screen (400% zoom) without sideways scrolling, and survive larger text spacing.
- **Motion.** Animation and smooth scrolling are turned off if your device asks for reduced motion.
- **Language.** Latin text is marked `lang="la"` so screen readers pronounce it as Latin.

## How it is checked

Every change to the site is checked automatically by [axe-core](https://github.com/dequelabs/axe-core) over the dictionary, each reader and each tab, in the light and dark themes and at phone width, plus keyboard, zoom and touch checks in Chromium, Firefox and WebKit, the engine Safari uses (`tests/a11y.js`). Automatic checks find only part of the problems, so some things are checked by hand and some are known to be incomplete (below).

## Known gaps

- The scanned page images shown under "See it on the printed page" are pictures of printed pages. They are described only as a photo of the page, so a screen reader cannot read the page itself; the Latin text next to them is the readable version.
- Individual words in the readers are not separate tab stops (so a long chapter doesn't need hundreds of Tab presses); use Enter and the arrow keys as described above.
- The Latin texts come from OCR of old scans and can contain mistakes.
- Automated tools and a keyboard check are not the same as testing with people who use assistive technology; that has not been done yet.

## Tell us

If something doesn't work for you, please email [contact@verbalatin.org](mailto:contact@verbalatin.org) or [open an issue](https://github.com/cmorterud/verba/issues), saying what you were doing, the page and the device or assistive technology you use. Accessibility problems get priority.

This statement is not legal advice or a legal certification of compliance; it describes what the site does and how it is checked.

Last reviewed: December 2026.
