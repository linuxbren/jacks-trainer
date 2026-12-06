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
