import SwiftUI
import UIKit

@main
struct ClinicalRotationApp: App {
    @State private var isDark = false

    init() {
        NotificationManager.shared.configure()
    }

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(isDark ? UIColor(red: 12/255, green: 18/255, blue: 27/255, alpha: 1)
                             : UIColor(red: 22/255, green: 66/255, blue: 104/255, alpha: 1))
                    .ignoresSafeArea()

                WebViewContainer(isDark: $isDark)
                    .ignoresSafeArea()
            }
            .preferredColorScheme(isDark ? .dark : .light)
        }
    }
}
