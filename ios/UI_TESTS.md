# Hold Right UI tests

The `AppUITests` target is a small XCUITest that exercises persistence in the iPhone app. It is **not** part of the regular `xcodebuild … build` of the `App` scheme, so a normal simulator build is unchanged.

## What it does

`HoldRightUITests/testCreditsAndHapticsSurviveRelaunch`:

1. Taps **BET ONE**.
2. Opens **MENU**.
3. Taps **RESET TO 1,000** and **+100** so the credit meter moves to a known 1,100 (otherwise a leftover bankroll, or the default 1,000, would not prove that localStorage survived).
4. Turns **Haptics** off.
5. Closes the menu, terminates the app, and launches it again.
6. Checks that the credit meter still reads 1,100 and that Haptics is still off.

## How to run

From a fresh clone of the `ios-app` branch, on the MacBook:

```bash
git clone -b ios-app git@github.com:linuxbren/jacks-trainer.git ~/Projects/hr-ios
cd ~/Projects/hr-ios
npm ci && npm run ios:sync

xcodebuild test \
  -project ios/App/App.xcodeproj \
  -scheme App \
  -configuration Debug \
  -destination 'platform=iOS Simulator,name=HR iPhone 17 Pro' \
  -only-testing:AppUITests/HoldRightUITests/testCreditsAndHapticsSurviveRelaunch \
  -derivedDataPath /tmp/hr-dd
```

The same command works with `name=HR iPhone 16e`. The test waits up to 15 seconds for the first paint (the cabinet is hidden until after `load` + one animation frame). No signing team is set.

## `StoreScreenshotTests/testStoreScreenshots` (App Store screenshots)

Takes the App Store screenshots at **1320 × 2868** (6.9" iPhone). The test fails if any image is another size, so use the **HR iPhone 17 Pro Max** simulator. It launches the Debug app five times, each from a seeded state, and attaches a full-screen screenshot (`lifetime = .keepAlways`) named:

| Attachment | State |
| --- | --- |
| `01-fresh-bet` | Fresh install on the bet screen: 5 coins, 1,000 credits, empty record, Pause. The test waits for DEAL or "Place your bet" to be hittable so this is not captured during the 2.5s launch hold. |
| `02-pause-miss-two-columns` | A♥ K♥ Q♥ J♥ 9♥ dealt, all five held (a flush), DRAW pressed in Pause: "Your hold" and "Best hold" side by side (4 to a royal wins) |
| `03-big-win-count-up` | 10♥ J♥ Q♥ K♥ held, A♥ next, 5 coins: DRAW pays 4,000 for a royal flush. The shot is taken **after the count-up ends**, so WIN shows 4,000 and CREDIT 4,995. |
| `04-stats-record` | STATS with a populated record (180 hands, several leaks). YOUR RETURN (EXPECTED) and PERFECT PLAY, SAME CARDS both land in 97–99.5% (under 100%). Actual payout is 870 credits (96.67% of 900 wagered). Nothing at the dialog's bottom edge is cut: the shot shows "Where you lose value", the leak-table header, and the first one or two rows whole (tiles may scroll off), or it ends cleanly above the heading. No button focused. |
| `05-strategy-chart` | The strategy chart, opened from SEE PAYS > STRATEGY CHART (the Menu entry can sit below the fold) |

```bash
npm ci && npm run ios:sync
xcodebuild test \
  -project ios/App/App.xcodeproj \
  -scheme App \
  -configuration Debug \
  -destination 'platform=iOS Simulator,name=HR iPhone 17 Pro Max' \
  -only-testing:AppUITests/StoreScreenshotTests/testStoreScreenshots \
  -derivedDataPath /tmp/hr-dd \
  -resultBundlePath /tmp/hr-shots.xcresult

# export the PNGs (Xcode 26), or save them from the report in Xcode
xcrun xcresulttool export attachments --path /tmp/hr-shots.xcresult --output-path /tmp/hr-shots
```

Every scene waits for a cabinet element (DEAL, DRAW, or "Place your bet") to be visible and hittable before it is driven or captured, so shot 01 is not taken during the 2.5s launch hold. The cabinet is `aria-hidden` until `native-ready`, because the launch overlay uses `pointer-events: none` and would otherwise leave DEAL looking hittable while the spade is still up.

The HOLD keys are exposed by WKWebView as **Switches** (`aria-pressed`), not Buttons. The test looks them up with `descendants(matching: .any)`, so the control type does not matter. DEAL, DRAW, STATS, MENU, STRATEGY CHART, CLOSE, and the "Best hold" / "STRATEGY" text use the same type-agnostic lookup.

The simulator status bar shows the real clock. For tidy store images set it first: `xcrun simctl status_bar "HR iPhone 17 Pro Max" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3`.

### How the seeding works, and why it cannot ship

- The states are localStorage entries (the app's own save format) in `ios/App/AppUITests/StoreScreenshotSeeds.swift`, which is **generated** by `npx vite-node scripts/gen-store-seeds.ts` from the engine, so they stay valid saves. `tests/storeSeeds.test.ts` fails if the file is stale, if a seed is not a save the app accepts, or if the hands do not do what the shot needs (the Pause miss, the 4,000 royal).
- The test passes a seed to the app with the launch argument `-HRStoreSeed '{"key":"value"}'`. The hook that reads it is `SeededBridgeViewController` in `ios/App/App/CapacitorView.swift`. It is **inside `#if DEBUG`**, and `CapacitorView` only creates it under `#if DEBUG` (Release builds `CAPBridgeViewController()` as before). The hook adds a `WKUserScript` that writes the localStorage entries before the page loads; with no `-HRStoreSeed` argument it does nothing.
- `DEBUG` is defined only in the Debug build configurations (`SWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG`); Release and Archive have none. The seeds and the test are compiled into the **AppUITests** target only, never into the app.
- The web code (`src/`) knows nothing about any of this, so the web bundle is identical in every build.
- `tests/storeSeeds.test.ts` ("the seed hook is excluded from Release builds") enforces all of that from the sources: every mention of the hook is inside `#if DEBUG`, no Release configuration defines DEBUG, the seed files are only in the UI-test target, and `src/` has no mention of it.
- To see it in a real build on the Mac:

```bash
# Release: no trace of the hook
xcodebuild build -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/hr-rel CODE_SIGNING_ALLOWED=NO
strings /tmp/hr-rel/Build/Products/Release-iphonesimulator/App.app/App | grep -c -e HRStoreSeed -e SeededBridgeViewController   # prints 0
grep -rl HRStoreSeed /tmp/hr-rel/Build/Products/Release-iphonesimulator/App.app || echo "web bundle: none"

# Debug: the hook is there
xcodebuild build -project ios/App/App.xcodeproj -scheme App -configuration Debug \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/hr-dbg CODE_SIGNING_ALLOWED=NO
strings /tmp/hr-dbg/Build/Products/Debug-iphonesimulator/App.app/App.debug.dylib 2>/dev/null | grep -c HRStoreSeed || \
  strings /tmp/hr-dbg/Build/Products/Debug-iphonesimulator/App.app/App | grep -c HRStoreSeed                          # prints 1 or more
```
