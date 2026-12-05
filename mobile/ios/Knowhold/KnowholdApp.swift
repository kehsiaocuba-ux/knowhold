// Knowhold on iPhone and iPad: the whole game (the web version, inside the app) in a WKWebView.
// See mobile/ios/README.md for the steps in Xcode. A Mac with Xcode is needed to build it.

import SwiftUI

@main
struct KnowholdApp: App {
    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea(edges: .bottom)
                .statusBarHidden(false)
        }
    }
}
