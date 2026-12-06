import XCTest

/// App Store screenshots for the Hold Right iPhone app.
///
/// Launches the Debug app five times, each with a seeded localStorage state (`-HRStoreSeed`, see
/// `SeededBridgeViewController`; the states are in the generated `StoreScreenshotSeeds.swift`), drives it
/// to the screen to capture, and attaches a full-screen screenshot named `01-…`, `02-…` with
/// `lifetime = .keepAlways`. The test fails unless every image is exactly 1320 × 2868 pixels, the 6.9"
/// iPhone size, so run it on the "HR iPhone 17 Pro Max" simulator:
///
///     npm ci && npm run ios:sync
///     xcodebuild test \
///       -project ios/App/App.xcodeproj \
///       -scheme App \
///       -configuration Debug \
///       -destination 'platform=iOS Simulator,name=HR iPhone 17 Pro Max' \
///       -only-testing:AppUITests/StoreScreenshotTests/testStoreScreenshots \
///       -derivedDataPath /tmp/hr-dd \
///       -resultBundlePath /tmp/hr-shots.xcresult
///
/// Export the PNGs: `xcrun xcresulttool export attachments --path /tmp/hr-shots.xcresult --output-path /tmp/hr-shots`
/// (Xcode 26), or open the result bundle in Xcode and save the attachments from the test report.
/// Debug configuration only: Release builds have no seed hook, so the app would start unseeded.
final class StoreScreenshotTests: XCTestCase {
    static let width = 1320
    static let height = 2868

    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    func testStoreScreenshots() throws {
        // 1. A fresh bet screen (5 coins, empty record, Pause).
        var app = launch(StoreSeeds.freshBet)
        _ = control(app, "DEAL")
        settle()
        capture("01-fresh-bet")
        app.terminate()

        // 2. A Pause miss: A♥ K♥ Q♥ J♥ 9♥ dealt, all five held (a flush), DRAW pressed. The coach
        //    stops the draw and shows "Your hold" and "Best hold" side by side.
        app = launch(StoreSeeds.pauseMiss)
        for card in 1...5 { control(app, "Hold card \(card)").tap() }
        control(app, "DRAW").tap()
        let best = labeled(app, containing: "Best hold")
        XCTAssertTrue(best.waitForExistence(timeout: 10), "The Pause warning with the two columns never appeared.\n\(app.debugDescription)")
        settle()
        capture("02-pause-miss-two-columns")
        app.terminate()

        // 3. A big win mid count-up: 10♥ J♥ Q♥ K♥ held, A♥ next, 5 coins, so DRAW pays 4,000 for a royal
        //    flush. The WIN meter counts up over about 3.3 s; the shot is taken partway through.
        app = launch(StoreSeeds.bigWin)
        control(app, "DRAW").tap()
        Thread.sleep(forTimeInterval: 1.4)
        capture("03-big-win-count-up")
        app.terminate()

        // 4. STATS with a populated record (180 hands).
        app = launch(StoreSeeds.stats)
        control(app, "STATS").tap()
        _ = control(app, "CLOSE")
        settle()
        capture("04-stats-record")
        app.terminate()

        // 5. The strategy chart, opened from the Menu.
        app = launch(StoreSeeds.strategyChart)
        control(app, "MENU").tap()
        control(app, "STRATEGY CHART").tap()
        let title = labeled(app, exactly: "STRATEGY")
        XCTAssertTrue(title.waitForExistence(timeout: 10), "The strategy chart never opened.\n\(app.debugDescription)")
        settle()
        capture("05-strategy-chart")
        app.terminate()
    }

    // MARK: - Helpers

    /// Terminates any running copy, then launches with the seed in the `-HRStoreSeed` argument.
    private func launch(_ seed: [String: String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.terminate()
        let data = try! JSONSerialization.data(withJSONObject: seed, options: [.sortedKeys])
        app.launchArguments += ["-HRStoreSeed", String(data: data, encoding: .utf8)!]
        app.launch()
        return app
    }

    /// Lets deal-in animations and dialog transitions finish before a still is taken.
    private func settle() {
        Thread.sleep(forTimeInterval: 1.2)
    }

    private func capture(_ name: String) {
        let shot = XCUIScreen.main.screenshot()
        let pixels = shot.image.cgImage
        XCTAssertEqual(pixels?.width, Self.width, "\(name): width in pixels. Use the HR iPhone 17 Pro Max simulator.")
        XCTAssertEqual(pixels?.height, Self.height, "\(name): height in pixels. Use the HR iPhone 17 Pro Max simulator.")
        let attachment = XCTAttachment(screenshot: shot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    /// A hittable control by accessibility identifier or label, regardless of element type.
    /// WKWebView exposes the HOLD keys as Switches (`aria-pressed`) and the other cabinet
    /// controls as Buttons, so this walks every descendant rather than `.buttons` only.
    @discardableResult
    private func control(_ app: XCUIApplication, _ name: String) -> XCUIElement {
        let predicate = NSPredicate(format: "identifier == %@ OR label == %@", name, name)
        let candidates = [
            app.webViews.firstMatch.descendants(matching: .any).matching(predicate).firstMatch,
            app.descendants(matching: .any).matching(predicate).firstMatch,
        ]
        let start = Date()
        while Date().timeIntervalSince(start) < 20 {
            for el in candidates where el.waitForExistence(timeout: 0.4) && el.isHittable {
                return el
            }
        }
        XCTFail("Timed out waiting for \(name).\n\(app.debugDescription)")
        return candidates[0]
    }

    /// Visible text, also type-agnostic: headings and coach copy may be StaticText or something else.
    private func labeled(_ app: XCUIApplication, containing text: String? = nil, exactly: String? = nil) -> XCUIElement {
        let predicate: NSPredicate
        if let exactly {
            predicate = NSPredicate(format: "identifier == %@ OR label == %@", exactly, exactly)
        } else {
            predicate = NSPredicate(format: "label CONTAINS[c] %@", text ?? "")
        }
        return app.webViews.firstMatch.descendants(matching: .any).matching(predicate).firstMatch
    }
}
