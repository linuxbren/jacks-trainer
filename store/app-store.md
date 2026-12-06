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
A 9/6 Jacks or Better cabinet with a coach that pauses or reviews your holds, explains why, and tracks perfect-play streaks. Works offline. Collects no data.
```

## Description

```text
Hold Right is a full-pay 9/6 Jacks or Better trainer in a casino-cabinet layout. Deal, hold, and draw, then let the coach show you which cards to keep and why.

Bet one to five credits per hand. The pay table is the standard 9/6 full-pay schedule: a full house pays 9, a flush pays 6, a royal flush pays 250 per credit, and 4,000 credits when you bet five. That five-credit royal is why the best hold can change with the size of the bet. Under perfect play, the schedule's expected return is 99.54% of credits bet at five credits, and 98.37% at one to four. Credits have no cash value.

Choose how closely the trainer watches you:

Off — play the game. Every hand is still scored, so your record stays honest.

Pause — DRAW stops when your hold is worth less than the best hold. Fix the cards, apply the best hold, or draw anyway.

Review — the draw goes through, then the app shows the best hold and the reason.

A hold counts as perfect when its expected value ties the best play. Only a strictly lower value is a mistake. After each hand, a short recap shows how your hold compared with the best one. The app also tracks first-try perfect-play streaks — a Pause correction or Apply best hold does not count as a first-try hit — and remembers your best streak.

STATS reports the percent of hands you played optimally, the expected credits given up, the return gap against the 99.54% five-credit benchmark, and which situations you miss most.

On iPhone, a Menu toggle turns optional haptics on or off. Play is entirely offline: there is no account, no ads, and no network requirement. Hold Right collects no data. Credits, trainer settings, and your play record stay on this device.

This is a practice trainer, not a wagering game.
```

## Keywords

Comma-separated, no spaces. Words already in the name or subtitle are omitted (`jacks` and `trainer` would be wasted). The leftover budget is used for `holds,ev,return`.

```text
videopoker,poker,practice,strategy,cards,casino,coach,fullpay,royalflush,offline,holds,ev,return
```

## Support URL

```text
https://linuxbren.github.io/jacks-trainer/
```

## Privacy URL

```text
https://linuxbren.github.io/jacks-trainer/privacy.html
```

## Category suggestions

- **Primary:** Games → Card. It is a five-card video-poker trainer, and Card is the most accurate Games subcategory.
- **Secondary:** Games → Strategy. The coach, expected-value explanations, and perfect-play stats are the reason to pick the app. Games → Casino is a reasonable alternative if App Store Connect review prefers it for a cabinet-style video-poker game, but Strategy better matches a trainer that does not take real-money wagers.

## Age-rating notes

These are notes for the Age Rating questionnaire, not a rating we assign. Brenden answers the questionnaire himself in App Store Connect.

The app is a simulated video-poker game that uses credits with no cash value. There is no real-money gambling, no purchase of credits, and no way to redeem credits for anything of value. Apple's questionnaire asks whether an app contains simulated gambling. Answering yes to simulated gambling, and no to real-money gambling, is likely to place the app in the highest age tier (18+ under Apple's current questionnaire). That is an expectation from the current questionnaire, not a claim that Apple has already rated the app.

## Privacy label

**Data Not Collected.** Hold Right collects no data. Credits, trainer settings, and the play record stay on the device. No accounts, no ads, no tracking, no network requests. This matches the privacy policy at the Privacy URL above.

## Character counts

Produced by `python3 store/count-listing.py --markdown` from the ` ```text ` blocks above.

| Field | Count | Limit | Status |
| --- | ---: | ---: | --- |
| name | 27 | 30 | 3 left |
| subtitle | 24 | 30 | 6 left |
| promotional text | 157 | 170 | 13 left |
| description | 1735 | 4000 | 2265 left |
| keywords | 96 | 100 | 4 left |
| support URL | 42 | — | ok |
| privacy URL | 54 | — | ok |
