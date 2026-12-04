import Foundation
#if canImport(ActivityKit)
import ActivityKit

@available(iOS 16.2, *)
public struct RimReachTimerAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var workoutCode: String
        public var workoutTitle: String
        public var exerciseName: String
        public var isRunning: Bool
        public var sessionStartDate: Date
        public var elapsedSeconds: Int
        public var restEndDate: Date?
        public var restSubtitle: String

        public init(
            workoutCode: String,
            workoutTitle: String,
            exerciseName: String,
            isRunning: Bool,
            sessionStartDate: Date,
            elapsedSeconds: Int,
            restEndDate: Date?,
            restSubtitle: String
        ) {
            self.workoutCode = workoutCode
            self.workoutTitle = workoutTitle
            self.exerciseName = exerciseName
            self.isRunning = isRunning
            self.sessionStartDate = sessionStartDate
            self.elapsedSeconds = elapsedSeconds
            self.restEndDate = restEndDate
            self.restSubtitle = restSubtitle
        }
    }

    public var sessionId: String

    public init(sessionId: String = "active-workout") {
        self.sessionId = sessionId
    }
}
#endif
