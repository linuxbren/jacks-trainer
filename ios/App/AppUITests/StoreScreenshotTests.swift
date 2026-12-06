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

        // 4. STATS with a populated record (180 hands). Nothing at the bottom edge of the
        //    dialog may be cut: scroll so "Where you lose value", the leak-table header, and
        //    the first one or two rows sit fully in view (tiles and even RECORD may leave).
        //    If that cannot be done, end the shot cleanly above the heading. No button focused.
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
        fitLeakTableInShot(app)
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

    /// Scroll the STATS dialog so nothing is sliced by its bottom edge.
    ///
    /// The dialog (`overflow: auto`, max-height min(86dvh, 820px)) clips its own content; the
    /// RESET STATS / CLOSE row sits at the *end* of that content, so it is not the clip edge
    /// when we are looking at the top. The on-screen dialog rect is measured from RECORD while
    /// the dialog is still scrolled to the top, then we drag by the difference in element frames.
    ///
    /// Preferred frame: "Where you lose value", the SITUATION…EV LOST header, and the first one
    /// or two leak-table rows, fully inside the dialog. RECORD and the tiles may scroll off.
    /// Fallback: the heading is entirely below the fold, so the shot ends on the fine print.
    private func fitLeakTableInShot(_ app: XCUIApplication) {
        let record = labeled(app, exactly: "RECORD")
        let heading = labeled(app, exactly: "Where you lose value")
        let headerTitles = ["SITUATION", "DEALT", "MISSED", "FIRST MISS", "EV LOST"]
        // Seed order is ev-lost descending; these are the first two leak-table rows.
        let firstRows = ["low pair", "4 to a flush"]

        let web = app.webViews.firstMatch
        let paddingTop: CGFloat = 18
        let paddingBottom: CGFloat = 16
        let border: CGFloat = 2
        let dialogH = min(web.frame.height * 0.86, 820)
        // Measure the dialog's on-screen box now, while RECORD is at the top of the scroll.
        let clipTop = (record.exists ? record.frame.minY - paddingTop : web.frame.midY - dialogH / 2) - border
        let clipBottom = clipTop + dialogH - border
        let contentTop = clipTop + border + paddingTop
        let contentBottom = clipBottom - border - paddingBottom
        let clip = CGRect(x: web.frame.minX, y: contentTop, width: web.frame.width, height: max(1, contentBottom - contentTop))

        func frame(of el: XCUIElement) -> CGRect? {
            guard el.exists, el.frame.height > 0.5, el.frame.width > 0.5 else { return nil }
            return el.frame
        }
        func union(_ names: [String]) -> CGRect? {
            var r: CGRect?
            for name in names {
                guard let f = frame(of: labeled(app, exactly: name)) else { continue }
                r = r.map { $0.union(f) } ?? f
            }
            return r
        }
        func fullyIn(_ f: CGRect, _ clip: CGRect) -> Bool {
            f.minY >= clip.minY - 0.5 && f.maxY <= clip.maxY + 0.5
        }
        /// Intersects the clip, but extends past its bottom edge — i.e. sliced by the dialog.
        func cutAtBottom(_ f: CGRect, _ clip: CGRect) -> Bool {
            f.minY < clip.maxY - 1 && f.maxY > clip.maxY + 1 && f.minY >= clip.minY - 1
        }
        func drag(dy: CGFloat) {
            guard abs(dy) >= 1 else { return }
            // Clamp a single drag so we do not flick past the target; the loop corrects leftovers.
            let step = max(-clip.height * 0.8, min(clip.height * 0.8, dy))
            let origin = web.coordinate(withNormalizedOffset: .zero)
            let start = origin.withOffset(CGVector(dx: clip.midX - web.frame.minX, dy: clip.midY - web.frame.minY))
            start.press(forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: 0, dy: step)))
            // Let the scroll settle so the next frame read is current.
            Thread.sleep(forTimeInterval: 0.2)
        }

        // Preferred cluster: heading + header row + the first one or two body rows.
        for _ in 0..<12 {
            let headF = frame(of: heading)
            let headerF = union(headerTitles)
            let rowF = union(firstRows)
            var cluster: CGRect? = nil
            for part in [headF, headerF, rowF] {
                if let part { cluster = cluster.map { $0.union(part) } ?? part }
            }

            if let cluster {
                if fullyIn(cluster, clip) {
                    let extras = headerTitles + firstRows + ["Where you lose value"]
                    let sliced = extras.contains { name in
                        frame(of: labeled(app, exactly: name)).map { cutAtBottom($0, clip) } ?? false
                    }
                    if !sliced { return }
                }
                // Finger moves up (negative dy) to bring a cluster that sits too low up into view.
                if cluster.maxY > clip.maxY {
                    drag(dy: -(cluster.maxY - clip.maxY + 8))
                    continue
                }
                if cluster.minY < clip.minY {
                    drag(dy: clip.minY - cluster.minY + 8)
                    continue
                }
            } else if !heading.exists {
                // Still above the heading; bring it on screen.
                drag(dy: -min(180, clip.height * 0.4))
                continue
            }
            break
        }

        // Fallback: end cleanly above the heading (it is fully below the fold, nothing sliced).
        if let headF = frame(of: heading), cutAtBottom(headF, clip) || !fullyIn(headF, clip) && headF.minY < clip.maxY {
            drag(dy: clip.maxY - headF.minY + 8) // move the heading fully below the fold
        }
        if let headF = frame(of: heading), fullyIn(headF, clip) {
            let headerF = union(headerTitles)
            if let headerF, cutAtBottom(headerF, clip) {
                XCTFail("STATS leak-table header is still sliced by the dialog's bottom edge.")
            }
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
