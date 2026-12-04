import WidgetKit
import SwiftUI
import ActivityKit

private let rimOrange = Color(red: 217.0 / 255.0, green: 79.0 / 255.0, blue: 24.0 / 255.0)

@available(iOS 16.2, *)
struct RimReachTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RimReachTimerAttributes.self) { context in
            // Lock Screen / Notification Center Live Activity Banner
            LockScreenTimerView(state: context.state)
                .activityBackgroundTint(Color(red: 0.08, green: 0.11, blue: 0.16))
                .activitySystemActionForegroundColor(Color.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    HStack(spacing: 6) {
                        Image(systemName: "figure.basketball")
                            .foregroundStyle(rimOrange)
                            .font(.system(size: 15, weight: .bold))
                        Text(context.state.workoutCode)
                            .font(.system(size: 14, weight: .bold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    }
                }
                DynamicIslandExpandedRegion(.trailing) {
                    if let restEnd = context.state.restEndDate, restEnd > Date() {
                        HStack(spacing: 4) {
                            Image(systemName: "timer")
                                .font(.system(size: 12, weight: .bold))
                            Text(timerInterval: Date()...restEnd, countsDown: true)
                                .monospacedDigit()
                                .font(.system(size: 15, weight: .bold))
                        }
                        .foregroundStyle(rimOrange)
                    } else if context.state.isRunning {
                        Text(timerInterval: context.state.sessionStartDate...Date.distantFuture, countsDown: false)
                            .monospacedDigit()
                            .font(.system(size: 15, weight: .bold))
                            .foregroundStyle(.white)
                    } else {
                        Text(formatClock(context.state.elapsedSeconds))
                            .monospacedDigit()
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(.secondary)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 6) {
                        if let restEnd = context.state.restEndDate, restEnd > Date() {
                            HStack {
                                Text("REST")
                                    .font(.system(size: 11, weight: .heavy))
                                    .foregroundStyle(rimOrange)
                                if !context.state.restSubtitle.isEmpty {
                                    Text("· \(context.state.restSubtitle)")
                                        .font(.system(size: 12, weight: .medium))
                                        .foregroundStyle(.white.opacity(0.85))
                                        .lineLimit(1)
                                }
                                Spacer()
                            }
                            ProgressView(timerInterval: Date()...restEnd, countsDown: true)
                                .tint(rimOrange)
                        } else if !context.state.exerciseName.isEmpty {
                            HStack {
                                Text(context.state.exerciseName)
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundStyle(.white)
                                    .lineLimit(1)
                                Spacer()
                                Text(context.state.isRunning ? "LIVE" : "PAUSED")
                                    .font(.system(size: 10, weight: .heavy))
                                    .foregroundStyle(context.state.isRunning ? rimOrange : .secondary)
                            }
                        } else {
                            Text(context.state.workoutTitle)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(.white.opacity(0.8))
                                .lineLimit(1)
                        }
                    }
                    .padding(.top, 2)
                }
            } compactLeading: {
                HStack(spacing: 4) {
                    Image(systemName: "figure.basketball")
                        .foregroundStyle(rimOrange)
                        .font(.system(size: 12, weight: .bold))
                    Text(context.state.workoutCode)
                        .font(.system(size: 12, weight: .bold))
                        .lineLimit(1)
                }
            } compactTrailing: {
                if let restEnd = context.state.restEndDate, restEnd > Date() {
                    Text(timerInterval: Date()...restEnd, countsDown: true)
                        .monospacedDigit()
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(rimOrange)
                        .frame(maxWidth: 48, alignment: .trailing)
                } else if context.state.isRunning {
                    Text(timerInterval: context.state.sessionStartDate...Date.distantFuture, countsDown: false)
                        .monospacedDigit()
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(.white)
                        .frame(maxWidth: 52, alignment: .trailing)
                } else {
                    Text(formatClock(context.state.elapsedSeconds))
                        .monospacedDigit()
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(.secondary)
                        .frame(maxWidth: 48, alignment: .trailing)
                }
            } minimal: {
                Image(systemName: context.state.restEndDate != nil ? "timer" : "figure.basketball")
                    .foregroundStyle(rimOrange)
                    .font(.system(size: 12, weight: .bold))
            }
        }
    }
}

@available(iOS 16.2, *)
private struct LockScreenTimerView: View {
    let state: RimReachTimerAttributes.ContentState

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .center) {
                HStack(spacing: 6) {
                    Image(systemName: "figure.basketball")
                        .foregroundStyle(rimOrange)
                        .font(.system(size: 15, weight: .bold))
                    Text(state.workoutCode)
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(.white)
                    if !state.exerciseName.isEmpty {
                        Text("· \(state.exerciseName)")
                            .font(.system(size: 13, weight: .medium))
                            .foregroundStyle(.white.opacity(0.75))
                            .lineLimit(1)
                    }
                }
                Spacer()
                if state.isRunning {
                    Text(timerInterval: state.sessionStartDate...Date.distantFuture, countsDown: false)
                        .monospacedDigit()
                        .font(.system(size: 20, weight: .bold))
                        .foregroundStyle(.white)
                } else {
                    Text(formatClock(state.elapsedSeconds))
                        .monospacedDigit()
                        .font(.system(size: 20, weight: .semibold))
                        .foregroundStyle(.white.opacity(0.65))
                }
            }

            if let restEnd = state.restEndDate, restEnd > Date() {
                HStack(spacing: 8) {
                    Label {
                        Text(state.restSubtitle.isEmpty ? "Rest Timer" : state.restSubtitle)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    } icon: {
                        Image(systemName: "timer")
                            .foregroundStyle(rimOrange)
                    }
                    Spacer()
                    Text(timerInterval: Date()...restEnd, countsDown: true)
                        .monospacedDigit()
                        .font(.system(size: 16, weight: .heavy))
                        .foregroundStyle(rimOrange)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .background(rimOrange.opacity(0.16), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
    }
}

private func formatClock(_ totalSeconds: Int) -> String {
    let clamped = max(0, totalSeconds)
    let hrs = clamped / 3600
    let mins = (clamped % 3600) / 60
    let secs = clamped % 60
    if hrs > 0 {
        return String(format: "%d:%02d:%02d", hrs, mins, secs)
    }
    return String(format: "%02d:%02d", mins, secs)
}
