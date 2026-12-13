//
//  SampleHandler.swift
//  BroadcastExtension
//
//  The other half of screen sharing on iOS. An app cannot capture anything
//  outside itself, so sharing a whole screen — slides, a browser, another app —
//  goes through a ReplayKit Broadcast Upload Extension: iOS runs this process,
//  hands it every frame of the screen, and it passes them to the app over a
//  Unix socket in the App Group container. flutter_webrtc's
//  FlutterBroadcastScreenCapturer is listening on the other end, and LiveKit
//  publishes what it reads.
//
//  Adapted from the livekit_client example extension (Apache 2.0), which is in
//  turn Jitsi's. The one behavioural change is in setupConnection().
//

import OSLog
import ReplayKit

let broadcastLogger = OSLog(subsystem: "com.eduxfair.app.BroadcastExtension", category: "Broadcast")

class SampleHandler: RPBroadcastSampleHandler {

    private var clientConnection: SocketConnection?
    private var uploader: SampleUploader?

    /// Read from Info.plist rather than repeated here, so the app, this
    /// extension and both entitlements files have one value to agree on.
    private var appGroupIdentifier: String? {
        Bundle.main.object(forInfoDictionaryKey: "RTCAppGroupIdentifier") as? String
    }

    var socketFilePath: String {
        guard let group = appGroupIdentifier,
              let container = FileManager.default.containerURL(
                forSecurityApplicationGroupIdentifier: group)
        else { return "" }
        return container.appendingPathComponent("rtc_SSFD").path
    }

    override init() {
        super.init()
        if let connection = SocketConnection(filePath: socketFilePath) {
            clientConnection = connection
            setupConnection()
            uploader = SampleUploader(connection: connection)
        }
        os_log(.debug, log: broadcastLogger, "%{public}s", socketFilePath)
    }

    override func broadcastStarted(withSetupInfo setupInfo: [String: NSObject]?) {
        // The app's LiveKit plugin is listening for this, and publishes the
        // screen-share track when it arrives.
        DarwinNotificationCenter.shared.postNotification(.broadcastStarted)
        openConnection()
    }

    override func broadcastPaused() {}

    override func broadcastResumed() {}

    override func broadcastFinished() {
        // Stopped from the red status-bar pill or Control Center.
        DarwinNotificationCenter.shared.postNotification(.broadcastStopped)
        clientConnection?.close()
    }

    override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer,
                                      with sampleBufferType: RPSampleBufferType) {
        switch sampleBufferType {
        case RPSampleBufferType.video:
            uploader?.send(sample: sampleBuffer)
        default:
            break
        }
    }
}

private extension SampleHandler {

    func setupConnection() {
        clientConnection?.didClose = { [weak self] error in
            os_log(.debug, log: broadcastLogger,
                   "client connection did close \(String(describing: error))")

            // The app closed its end: "Stop sharing" in the call, or leaving
            // it. Say so BEFORE finishing — finishBroadcastWithError does not
            // run broadcastFinished(), and without this the app would still
            // believe a broadcast was running, so the next tap would skip the
            // picker and wait forever for frames from a broadcast that ended.
            DarwinNotificationCenter.shared.postNotification(.broadcastStopped)

            if let error = error {
                self?.finishBroadcastWithError(error)
            } else {
                // NSError rather than Error: iOS shows this text to the user.
                let stopped = NSError(
                    domain: RPRecordingErrorDomain,
                    code: 10001,
                    userInfo: [NSLocalizedDescriptionKey: "You stopped sharing your screen."])
                self?.finishBroadcastWithError(stopped)
            }
        }
    }

    /// The app may still be creating its socket when the broadcast starts, so
    /// keep trying every 100 ms until it is there.
    func openConnection() {
        let queue = DispatchQueue(label: "broadcast.connectTimer")
        let timer = DispatchSource.makeTimerSource(queue: queue)
        timer.schedule(deadline: .now(), repeating: .milliseconds(100), leeway: .milliseconds(500))
        timer.setEventHandler { [weak self] in
            guard self?.clientConnection?.open() == true else { return }
            timer.cancel()
        }
        timer.resume()
    }
}
