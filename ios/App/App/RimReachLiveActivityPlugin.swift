import Foundation
import Capacitor
#if canImport(ActivityKit)
import ActivityKit
#endif

@objc(RimReachLiveActivityPlugin)
public class RimReachLiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RimReachLiveActivityPlugin"
    public let jsName = "RimReachLiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "startOrUpdate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise)
    ]

    @objc func startOrUpdate(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            guard ActivityAuthorizationInfo().areActivitiesEnabled else {
                call.resolve(["supported": false, "reason": "Live Activities disabled"])
                return
            }

            let workoutCode = call.getString("workoutCode") ?? "RimReach"
            let workoutTitle = call.getString("workoutTitle") ?? "Workout"
            let exerciseName = call.getString("exerciseName") ?? ""
            let isRunning = call.getBool("isRunning") ?? false
            let elapsedSeconds = max(0, call.getInt("elapsedSeconds") ?? 0)
            let restEndAtMs = call.getDouble("restEndAtMs") ?? 0
            let restSubtitle = call.getString("restSubtitle") ?? ""

            let now = Date()
            let sessionStartDate = now.addingTimeInterval(TimeInterval(-elapsedSeconds))
            let restEndDate: Date? = restEndAtMs > (now.timeIntervalSince1970 * 1000.0)
                ? Date(timeIntervalSince1970: restEndAtMs / 1000.0)
                : nil

            let state = RimReachTimerAttributes.ContentState(
                workoutCode: workoutCode,
                workoutTitle: workoutTitle,
                exerciseName: exerciseName,
                isRunning: isRunning,
                sessionStartDate: sessionStartDate,
                elapsedSeconds: elapsedSeconds,
                restEndDate: restEndDate,
                restSubtitle: restSubtitle
            )

            let staleDate = restEndDate?.addingTimeInterval(60) ?? now.addingTimeInterval(4 * 3600)
            let content = ActivityContent(state: state, staleDate: staleDate)

            Task {
                if let existing = Activity<RimReachTimerAttributes>.activities.first {
                    await existing.update(content)
                    call.resolve(["ok": true, "action": "updated"])
                } else {
                    do {
                        let attributes = RimReachTimerAttributes(sessionId: "active-workout")
                        _ = try Activity<RimReachTimerAttributes>.request(
                            attributes: attributes,
                            content: content,
                            pushType: nil
                        )
                        call.resolve(["ok": true, "action": "started"])
                    } catch {
                        call.reject("Failed to start Live Activity: \(error.localizedDescription)")
                    }
                }
            }
            return
        }
        #endif
        call.resolve(["supported": false])
    }

    @objc func end(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            Task {
                for activity in Activity<RimReachTimerAttributes>.activities {
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
                call.resolve(["ok": true])
            }
            return
        }
        #endif
        call.resolve(["supported": false])
    }
}
