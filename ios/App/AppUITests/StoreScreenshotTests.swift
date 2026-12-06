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
        waitForCabinet(app)
        settle()
        capture("01-fresh-bet")
        app.terminate()

        // 2. A Pause miss: A♥ K♥ Q♥ J♥ 9♥ dealt, all five held (a flush), DRAW pressed. The coach
        //    stops the draw and shows "Your hold" and "Best hold" side by side.
        app = launch(StoreSeeds.pauseMiss)
        waitForCabinet(app)
        for card in 1...5 { control(app, "Hold card \(card)").tap() }
        control(app, "DRAW").tap()
        let best = labeled(app, containing: "Best hold")
        XCTAssertTrue(best.waitForExistence(timeout: 10), "The Pause warning with the two columns never appeared.\n\(app.debugDescription)")
        settle()
        capture("02-pause-miss-two-columns")
        app.terminate()

        // 3. A royal at 5 coins: 10♥ J♥ Q♥ K♥ held, A♥ next, DRAW pays 4,000. Wait until the
        //    count-up has finished so WIN shows 4,000 and CREDIT matches (4,995: the seed
        //    started at 1,000, less the 5-coin bet, plus the 4,000 win).
        app = launch(StoreSeeds.bigWin)
        waitForCabinet(app)
        control(app, "DRAW").tap()
        waitForLabel(app, "4,000")
        waitForLabel(app, "4,995")
        settle()
        capture("03-big-win-count-up")
        app.terminate()

        // 4. STATS with a populated record (180 hands). Capture the top: the tiles and the
        //    start of the leak table, with no button focused (CLOSE would scroll to the bottom
        //    and leave a focus ring).
        app = launch(StoreSeeds.stats)
        waitForCabinet(app)
        let statsBtn = control(app, "STATS")
        XCTAssertTrue(statsBtn.isHittable, "STATS is not hittable.\n\(app.debugDescription)")
        statsBtn.tap()
        let record = labeled(app, exactly: "RECORD")
        XCTAssertTrue(record.waitForExistence(timeout: 10), "The STATS dialog never opened.\n\(app.debugDescription)")
        let optimal = labeled(app, containing: "OPTIMAL")
        // If a previous lookup left the dialog scrolled down, swipe until the tiles are on screen.
        for _ in 0..<4 where !optimal.isHittable {
            app.swipeDown()
        }
        XCTAssertTrue(optimal.waitForExistence(timeout: 5) && optimal.isHittable, "STATS tiles were not on screen.\n\(app.debugDescription)")
        // Tap the heading so no button (RESET STATS / CLOSE) keeps a focus ring.
        if record.isHittable { record.tap() }
        // Don't leave "Where you lose value" sliced at the bottom of the dialog: show the
        // heading whole, or leave it below the fold so the shot ends cleanly above it.
        showHeadingWholeOrHideIt(app, heading: "Where you lose value", footer: "RESET STATS")
        settle()
        capture("04-stats-record")
        app.terminate()

        // 5. The strategy chart, opened from SEE PAYS (its STRATEGY CHART button sits beside
        //    CLOSE near the top, so it is on screen; the Menu's can sit below the fold).
        app = launch(StoreSeeds.strategyChart)
        waitForCabinet(app)
        let seePays = control(app, "SEE PAYS")
        XCTAssertTrue(seePays.isHittable, "SEE PAYS is not hittable.\n\(app.debugDescription)")
        seePays.tap()
        let paysTitle = labeled(app, exactly: "SEE PAYS")
        XCTAssertTrue(paysTitle.waitForExistence(timeout: 10), "The SEE PAYS dialog never opened.\n\(app.debugDescription)")
        let chartBtn = control(app, "STRATEGY CHART")
        XCTAssertTrue(chartBtn.waitForExistence(timeout: 10) && chartBtn.isHittable, "STRATEGY CHART in SEE PAYS is not hittable.\n\(app.debugDescription)")
        chartBtn.tap()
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



    /// Wait until this exact accessibility label is on screen (meter values use grouped digits).
    private func waitForLabel(_ app: XCUIApplication, _ text: String) {
        let el = labeled(app, exactly: text)
        XCTAssertTrue(el.waitForExistence(timeout: 15), "Timed out waiting for \"\(text)\".\n\(app.debugDescription)")
    }

    /// If `heading` is clipped by the dialog footer, swipe until it is fully above `footer`,
    /// or until it has left the screen (the shot then ends cleanly above it).
    private func showHeadingWholeOrHideIt(_ app: XCUIApplication, heading: String, footer: String) {
        let head = labeled(app, exactly: heading)
        let foot = labeled(app, exactly: footer)
        guard head.exists else { return }
        for _ in 0..<8 {
            if !head.exists { return }
            let bottom = foot.exists ? foot.frame.minY : app.frame.maxY
            let f = head.frame
            if f.height > 1 && f.maxY <= bottom + 0.5 { return }
            if f.maxY > bottom { app.swipeUp() }
            else { return }
        }
    }

    /// The native launch hold covers the cabinet for 2.5s (opacity 0, with a pointer-events-none
    /// spade overlay). Wait until DEAL, DRAW, or "Place your bet" is visible and hittable — which,
    /// with the cabinet aria-hidden until native-ready, is after the hold ends — before driving
    /// or capturing a scene.
    private func waitForCabinet(_ app: XCUIApplication) {
        let names = ["DEAL", "DRAW", "Place your bet"]
        let start = Date()
        while Date().timeIntervalSince(start) < 20 {
            for name in names {
                let predicate = NSPredicate(format: "identifier == %@ OR label == %@", name, name)
                let nodes = [
                    app.webViews.firstMatch.descendants(matching: .any).matching(predicate).firstMatch,
                    app.descendants(matching: .any).matching(predicate).firstMatch,
                ]
                for el in nodes where el.waitForExistence(timeout: 0.4) && el.isHittable {
                    return
                }
            }
        }
        XCTFail("Timed out waiting for the cabinet (DEAL, DRAW, or Place your bet).\n\(app.debugDescription)")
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
