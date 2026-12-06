# Jacks or Better — 9/6 Trainer

Full-pay Jacks or Better, drawn like a bar-top machine, with an optimal-play trainer beside it.

The paid hands are royal flush, straight flush, four of a kind, full house (9), flush (6), straight, three of a kind, two pair, and jacks or better. The royal pays 250 per coin, and 4,000 credits when the bet is 5. That five-coin royal is why the best hold can change with the bet size. Optimal play returns 99.54% at 5 coins and 98.37% at 1–4 coins.

## Run it locally

```bash
npm install
npm test
npm run dev
```

Open http://localhost:5173/

```bash
npm run build
npm run preview
```

`npm test` is the fast suite. `npm run test:full` also runs an exact pass over all 2,598,960 deals (tests/return.slow.test.ts). That pass is the check that optimal play returns 99.54% at five coins, and it takes a few minutes.

## Play

Bet 1 to 5 credits. DEAL, hold with the cards or the keys 1–5, then DRAW. Space or Enter is the deal button. B bets one credit, M bets the maximum. During a win count-up, DEAL/DRAW (or Space/Enter) finishes the payout and deals the next hand, after a brief moment so a double-tap does not skip the win unseen. BET ONE and BET MAX finish the payout, then change the bet. HOLD is ignored until the payout ends.

MENU adds credits, resets the bankroll to 1,000, and switches the trainer:

- **Off** — play freely. Hands are still scored. After a missed draw, the trainer shows your hold and the best hold side by side as rank-and-suit letters (for example J♠ Q♠ K♠), each with its expected value, and a short why.
- **Pause** — DRAW stops when the hold is worth less than the best hold, and the cards in the best hold are marked on the cabinet. Your hold and the best hold are also shown side by side in the trainer. Fix the cards, apply the best hold, or draw anyway.

A hold is optimal when its expected value ties the best hold. Only a strictly lower value is a mistake.

STATS shows the percent of hands played optimally, expected value lost in credits and as a return gap against the 99.54% five-coin benchmark, and which situations are missed. Credits, the mode, and the record stay in this browser.

## Code layout

`src/engine/` is plain TypeScript with no DOM and no framework: the deck, the 9/6 pay table, hand evaluation, the exact expected-value counter, hold names, the session, and the stats. A later Tauri, Electron, or Capacitor shell can import that folder and supply its own screen.

`src/ui/` is the browser cabinet. `tests/` covers the evaluator, the draw distribution (checked against full enumeration), the textbook holds, the session, the stats, and the long-run return.

## GitHub Pages

`.github/workflows/pages.yml` tests, builds, and deploys to GitHub Pages on every push to `main`.

The site is https://linuxbren.github.io/jacks-trainer/ . In the repository settings, Pages has to be turned on with **Source: GitHub Actions**. Until that is set, the deploy job has nowhere to publish. The production build uses the `/jacks-trainer/` base path; local dev and `vite preview` stay at `/`.

## Fonts

Oswald and Share Tech Mono are bundled under the SIL Open Font License. The license texts are in `public/licenses/`.
