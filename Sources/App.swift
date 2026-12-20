import SwiftUI
import UIKit

@main
struct ClinicalRotationApp: App {
    @State private var isDark = UITraitCollection.current.userInterfaceStyle == .dark

    init() {
        NotificationManager.shared.configure()
    }

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(isDark ? UIColor(red: 20/255, green: 23/255, blue: 26/255, alpha: 1)
                             : UIColor(red: 245/255, green: 244/255, blue: 240/255, alpha: 1))
                    .ignoresSafeArea()

                WebViewContainer(isDark: $isDark)
                    .ignoresSafeArea()
            }
            .preferredColorScheme(isDark ? .dark : .light)
        }
    }
}
