import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        #if DEBUG
        // Debug builds only: lets the App Store screenshot UI test start from a known state.
        return SeededBridgeViewController()
        #else
        return CAPBridgeViewController()
        #endif
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

#if DEBUG
import WebKit

/// UI-test seed hook. It exists only in Debug builds (`SWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG`
/// is set for the Debug configuration only), so a Release or Archive build contains none of it.
///
/// `testStoreScreenshots` launches the app with `-HRStoreSeed '{"key":"value",...}'`. Before the page
/// loads, each pair is written to localStorage (an empty value removes the key). Without that launch
/// argument nothing happens, and the web code is the same in every build: it knows nothing about this.
final class SeededBridgeViewController: CAPBridgeViewController {
    static let launchArgument = "-HRStoreSeed"

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Capacitor installs its own content controller after webViewConfiguration(for:), so the
        // script goes on the web view's final one.
        guard let script = Self.seedScript(arguments: CommandLine.arguments) else { return }
        webView?.configuration.userContentController.addUserScript(
            WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
    }

    /// The script for a launch argument list, or nil when the seed argument is absent or malformed.
    static func seedScript(arguments: [String]) -> String? {
        guard let flag = arguments.firstIndex(of: launchArgument), flag + 1 < arguments.count,
              let data = arguments[flag + 1].data(using: .utf8),
              let seed = (try? JSONSerialization.jsonObject(with: data)) as? [String: String],
              let json = try? JSONSerialization.data(withJSONObject: seed, options: [.sortedKeys]),
              let literal = String(data: json, encoding: .utf8)
        else { return nil }
        return "(function(){try{var s=\(literal);for(var k in s){if(s[k]===''){localStorage.removeItem(k);}else{localStorage.setItem(k,s[k]);}}}catch(e){}})();"
    }
}
#endif
