import XCTest

/// Persistence smoke test for the Hold Right iPhone app.
/// Taps BET ONE, opens the Menu, changes the bankroll and the Haptics toggle,
/// kills and relaunches, then checks that the credit meter and the setting survived.
///
/// Run from the repo root (Mac, Xcode installed), after `npm ci && npm run ios:sync`:
///
///     xcodebuild test \
///       -project ios/App/App.xcodeproj \
///       -scheme App \
///       -configuration Debug \
///       -destination 'platform=iOS Simulator,name=HR iPhone 17 Pro' \
///       -only-testing:AppUITests/HoldRightUITests/testCreditsAndHapticsSurviveRelaunch \
///       -derivedDataPath /tmp/hr-dd
///
/// The App scheme's normal `build` action does not compile or run this target.
final class HoldRightUITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    func testCreditsAndHapticsSurviveRelaunch() throws {
        let app = XCUIApplication()
        app.launch()

        let betOne = waitForButton(app, named: "BET ONE")
        betOne.tap()

        waitForButton(app, named: "MENU").tap()
        // Reset then add 100 so the credit check is meaningful even if a previous
        // run left a leftover bankroll. Default on a fresh install is already 1,000.
        waitForButton(app, named: "RESET TO 1,000").tap()
        waitForButton(app, named: "+100").tap()
        toggleHaptics(app, wantOn: false)
        waitForButton(app, named: "CLOSE").tap()

        app.terminate()
        app.launch()

        _ = waitForButton(app, named: "BET ONE")
        XCTAssertTrue(
            hasCredit(app, "1,100") || hasCredit(app, "1100"),
            "Credit meter should still read 1,100 after relaunch. Accessibility snapshot:\n\(app.debugDescription)"
        )

        waitForButton(app, named: "MENU").tap()
        let haptics = waitForHaptics(app)
        XCTAssertFalse(isOn(haptics), "Haptics should stay off after relaunch. Value: \(haptics.value ?? "nil")")
    }

    // MARK: - Element lookup (WKWebView may expose controls on the app or inside webViews)

    private func root(_ app: XCUIApplication) -> XCUIElement {
        let web = app.webViews.firstMatch
        return web.exists ? web : app
    }

    @discardableResult
    private func waitForButton(_ app: XCUIApplication, named name: String) -> XCUIElement {
        let predicate = NSPredicate(format: "identifier == %@ OR label == %@", name, name)
        // Type-agnostic: WKWebView has been seen to expose some cabinet controls as Switches.
        let candidates = [
            app.webViews.firstMatch.descendants(matching: .any).matching(predicate).firstMatch,
            app.descendants(matching: .any).matching(predicate).firstMatch,
        ]
        let timeout: TimeInterval = 15
        let start = Date()
        while Date().timeIntervalSince(start) < timeout {
            for el in candidates where el.waitForExistence(timeout: 0.4) && el.isHittable {
                return el
            }
        }
        // Last try: any matching button, even if not yet hittable.
        for el in candidates where el.exists {
            return el
        }
        XCTFail("Timed out waiting for \(name). Accessibility snapshot:\n\(app.debugDescription)")
        return app.buttons[name]
    }

    private func waitForHaptics(_ app: XCUIApplication) -> XCUIElement {
        let names = ["Haptics", "haptics-on"]
        let timeout: TimeInterval = 8
        let start = Date()
        while Date().timeIntervalSince(start) < timeout {
            for name in names {
                let queries = [
                    app.webViews.firstMatch.switches[name],
                    app.switches[name],
                    app.webViews.firstMatch.checkBoxes[name],
                    app.checkBoxes[name],
                    app.webViews.firstMatch.buttons[name],
                    app.buttons[name],
                ]
                for el in queries where el.waitForExistence(timeout: 0.3) {
                    return el
                }
            }
        }
        XCTFail("Timed out waiting for the Haptics toggle. Accessibility snapshot:\n\(app.debugDescription)")
        return app.switches["Haptics"]
    }

    private func isOn(_ el: XCUIElement) -> Bool {
        if let value = el.value as? String {
            let v = value.lowercased()
            return v == "1" || v == "on" || v == "true" || v == "checked"
        }
        if el.value as? Int == 1 { return true }
        return el.isSelected
    }

    private func toggleHaptics(_ app: XCUIApplication, wantOn: Bool) {
        let el = waitForHaptics(app)
        if isOn(el) != wantOn {
            el.tap()
        }
    }

    private func hasCredit(_ app: XCUIApplication, _ amount: String) -> Bool {
        let labels = ["Credit \(amount)", "CREDIT \(amount)", amount]
        for label in labels {
            let queries = [
                app.webViews.firstMatch.otherElements[label],
                app.otherElements[label],
                app.webViews.firstMatch.staticTexts[label],
                app.staticTexts[label],
            ]
            if queries.contains(where: { $0.exists }) { return true }
        }
        // Fallback: the number appears somewhere in the tree next to CREDIT.
        return app.debugDescription.contains("Credit \(amount)") || app.debugDescription.contains(amount)
    }
}
