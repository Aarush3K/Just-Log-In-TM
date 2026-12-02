# Just Log In™

Built for the **Unexpected UI** hackathon — an intentionally terrible, confusing, passive-aggressive, yet 100% completable login experience crafted with plain HTML, CSS, and vanilla JavaScript.

Zero frameworks. Zero build steps. Zero external CDNs. Zero mercy.

---

## How to Run

1. Clone or download this repository.
2. Double-click `index.html` (or open it directly in any modern browser).
3. Survive all 6 stages to reach the **Welcome!** screen.

### Secret Shortcuts
- **Calm Mode (Accessibility / Demo Toggle):** Press `Alt + C` (or `Ctrl + Shift + X`) to toggle a clean, readable interface with animations and cursor lag disabled.
- **Konami Code Easter Egg:** Type `↑ ↑ ↓ ↓ ← → ← → B A` anywhere to experience **3 seconds of competent SaaS UI** before chaos resumes.

---

## List of Gags

### Visual Crimes
- Clashing neon palette (hot pink on lime, yellow on cyan) with intentionally questionable low-contrast quips.
- 5+ mismatched fonts (`Comic Sans MS`, `Papyrus`, `Impact`, `Times New Roman`, and retro monospace) at chaotic sizes.
- Tilted, overlapping stickers, skewed inputs, and a tiled 90s SVG background that slowly shifts hue.
- Top & bottom scrolling marquee banners of pure nonsense.
- Closable fake ad popups (`FREE_RAM_2026.EXE`, `CSS_WARNING.DLL`) and an unhelpful corner Support Bot.
- Hostile cookie banner with a tiny low-contrast `accept` button and a massive decorative `REJECT ALL COOKIES FOREVER` button.
- Custom laggy emoji cursor (`🫵`) trailing the real pointer by ~200ms.

### The 6 Hostile Stages (All Solvable)
1. **Username Scrambler:** Placeholder lies (`"Enter your password"`), and typed characters display reversed and shifted—while storing your real username behind the scenes. Includes a shuffled on-screen **Mouse Keyboard** for mouse-only completion.
2. **Password Slot Machine:** Direct keyboard entry is banned; characters must be spun on a slot reel and added one by one. Live rules contradict each other (`NO vowels` vs `at least 2 vowels`) before resolving in "arbitration" after a few seconds.
3. **Runaway Submit Button:** Flees inside its arena on hover while cycling labels (`"Submit"`, `"Don't"`, `"Maybe"`, `"Stop it"`, `"Please?"`, `"Ok fine"`). Catchable after 5 dodges.
4. **Captcha From Hell™:** Absurd emotional prompts (`"Click all tiles that feel like Monday"`). Fails sarcastically on tries 1 and 2, then passes any selection on try 3.
5. **Anti-Gravity Age Verification:** Dragging right lowers your age; dragging left raises it. Drop at `18+` (or struggle 5 times to age naturally) to pass.
6. **Welcome! Finale:** Backwards progress bar (`99%` down to `-9%`), sudden `100%` snap, Canvas confetti burst, your real unscrambled username revealed, and a `LOG OUT` button that resets everything.

### Extras
- **Sound-free glitches:** Stickers periodically swap places and the title briefly mirrors horizontally.
- **Passive-aggressive tab title:** Cycles continuously in the browser tab.
- **Fake right-click context menu:** Offers `Copy (Copies "Nice try")`, `Inspect Element (Forbidden)`, `Make Page Worse`, and `Secret Calm Mode`.

---

## Design Principles We Broke

1. **Visual Hierarchy & Contrast:** Replaced clear focal hierarchy with rotated overlapping stickers, rainbow gradients, and neon-on-neon text.
2. **Typography Consistency:** Used 5 competing typefaces simultaneously inside a single heading.
3. **Principle of Least Astonishment:** Inputs lie about what they display, placeholders mislead, and sliders invert spatial mapping.
4. **Predictable Affordances:** A primary Submit button actively runs away from the pointer, and the huge "Reject Cookies" CTA does nothing.
5. **User Control & Freedom (Responsibly Violated):** Every stage breaks standard UX expectations *without* breaking accessibility/safety guardrails (no rapid strobing >3Hz, no audio autoplay, no blocking `alert()` loops, mouse-only completable, and every stage has a fallback).

---

## 60-Second Demo Script

- **0:00–0:08 (Hook):** Open `index.html`. Show the hue-shifting background, scrolling marquees, laggy `🫵` cursor, and try clicking the giant **REJECT ALL COOKIES** button (it shakes and refuses).
- **0:08–0:18 (Stage 1 & 2):** Type a username—point out the `"Enter your password"` placeholder and the scrambled text. Advance to Stage 2, try typing (blocked), spin the slot reel 4 times, and show the contradicting vowel rules resolving in court.
- **0:18–0:28 (Stage 3):** Chase the Submit button 5 times (`"Submit"` → `"Don't"` → `"Maybe"` → `"Ok fine"`) and click it.
- **0:28–0:38 (Stage 4):** Attempt the `"feels like Monday"` emoji Captcha twice for sarcastic rejections, then pass on attempt 3.
- **0:38–0:46 (Stage 5 & Extras):** Fight the backwards age slider up to 18+. Right-click to show the joke context menu, then enter the **Konami Code** (`↑↑↓↓←→←→BA`) for 3 seconds of clean UI before chaos snaps back.
- **0:46–0:60 (Finale):** Click confirm, watch the loading bar count *backwards* from 99%, burst into confetti on the **Welcome!** screen with the real unscrambled username, and hit **Log Out** to loop cleanly.

---

## License

MIT — see [LICENSE](LICENSE).
