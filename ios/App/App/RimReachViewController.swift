import UIKit
import Capacitor

class RimReachViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(RimReachLiveActivityPlugin())
    }
}
