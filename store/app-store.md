# App Store listing — Hold Right

Draft for App Store Connect, written on `ios-app`. Limits are Apple's current field caps. Counts were produced by `python3 store/count-listing.py --markdown` (Unicode code points, including spaces and punctuation).

Plain, accurate claims only. No competitor or trademarked game names. Credits have no cash value; this is a practice trainer, not a wagering product.

## Name

```text
Hold Right: Jacks or Better
```

**27 / 30.** Brenden chose this after "Hold Right: Jacks or Better Trainer" came in five characters over the 30-character limit. "Trainer" is in the subtitle, which the App Store shows directly under the name.

## Subtitle

```text
9/6 Perfect-Play Trainer
```

## Promotional text

```text
Play 9/6 Jacks or Better and learn the right hold. In Pause mode the trainer stops a bad draw and shows the best play. Works offline. Collects no data.
```

## Description

```text
Hold Right is a 9/6 Jacks or Better trainer built like a casino video poker machine. Deal, hold and draw, and the trainer shows you which cards to keep and why.

The pay table is full-pay 9/6: a full house pays 9, a flush pays 6, and a royal flush pays 4,000 at max bet. Play every hand perfectly and the game pays back 99.54% at max bet.

Two trainer modes:
• Off: just play. If you miss, you'll see the best hold after the draw.
• Pause: if your hold isn't the best, DRAW stops and shows you the best one.

Every hand is checked against the exact math for all 32 ways to hold it. A hold that ties the best one counts as perfect.

Also in the app:
• Strategy chart: the order of holds for max bet and for 1–4 coins, in plain poker terms.
• Practice my misses: about half your deals become hands like the ones you miss most.
• Stats: how often you play perfectly, what mistakes cost per coin, and where you lose value.
• Streaks, a last-hand recap, and optional haptics.

No ads, no account, and no internet needed. Hold Right collects no data. Everything stays on your device.

Credits have no cash value. This is a practice trainer, not a gambling game.
```

## Keywords

Comma-separated, no spaces. Words already in the name or subtitle are omitted (`jacks` and `trainer` would be wasted). The leftover budget is used for `holds,ev,return`.

```text
videopoker,poker,practice,strategy,cards,casino,coach,fullpay,royalflush,offline,holds,ev,return
```

## Support URL

```text
https://postrockfoundry.com/
```

## Privacy URL

```text
https://postrockfoundry.com/jackstrainerprivacy
```

## Category suggestions

- **Primary:** Games → Card. It is a five-card video-poker trainer, and Card is the most accurate Games subcategory.
- **Secondary:** Games → Strategy. The coach, expected-value explanations, and perfect-play stats are the reason to pick the app. Games → Casino is a reasonable alternative if App Store Connect review prefers it for a cabinet-style video-poker game, but Strategy better matches a trainer that does not take real-money wagers.

## Age-rating notes

These are notes for the Age Rating questionnaire, not a rating we assign. Brenden answers the questionnaire himself in App Store Connect.

The app is a simulated video-poker game that uses credits with no cash value. There is no real-money gambling, no purchase of credits, and no way to redeem credits for anything of value. Apple's questionnaire asks whether an app contains simulated gambling. Answering yes to simulated gambling, and no to real-money gambling, is likely to place the app in the highest age tier (18+ under Apple's current questionnaire). That is an expectation from the current questionnaire, not a claim that Apple has already rated the app.

## Privacy label

**Data Not Collected.** Hold Right collects no data. Credits, trainer settings, and the play record stay on the device. No accounts, no ads, no tracking, no network requests. This matches the privacy policy at https://postrockfoundry.com/jackstrainerprivacy.

## Character counts

Produced by `python3 store/count-listing.py --markdown` from the ` ```text ` blocks above.

| Field | Count | Limit | Status |
| --- | ---: | ---: | --- |
| name | 27 | 30 | 3 left |
| subtitle | 24 | 30 | 6 left |
| promotional text | 151 | 170 | 19 left |
| description | 1155 | 4000 | 2845 left |
| keywords | 96 | 100 | 4 left |
| support URL | 28 | — | ok |
| privacy URL | 47 | — | ok |
