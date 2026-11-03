import CoreGraphics
import Foundation
import LocalAuthentication
import Security

enum Outcome: Int32 {
    case granted = 0
    case refused = 1
    case cancelled = 2
    case noSession = 3
    case unavailable = 4
    case closedByMacOS = 5
    case misused = 64
}

func finish(_ outcome: Outcome) -> Never {
    exit(outcome.rawValue)
}

func isOnConsole() -> Bool {
    guard let session = CGSessionCopyCurrentDictionary() as? [String: Any] else { return false }
    return session["kCGSSessionOnConsoleKey"] as? Bool == true
}

func hasGraphicAccess() -> Bool {
    var id = SecuritySessionId()
    var attributes = SessionAttributeBits()
    guard SessionGetInfo(callerSecuritySession, &id, &attributes) == errSecSuccess else { return false }
    return attributes.contains(.sessionHasGraphicAccess)
}

func outcomeOf(_ error: Error?) -> Outcome {
    switch (error as? LAError)?.code {
    case .userCancel: return .cancelled
    case .appCancel, .systemCancel: return .closedByMacOS
    case .notInteractive: return .noSession
    default: return .refused
    }
}

// A process with no window server session can't show a prompt, and a prompt nobody can answer must never read as a yes.
guard isOnConsole(), hasGraphicAccess() else { finish(.noSession) }

let context = LAContext()
var problem: NSError?
guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &problem) else {
    finish(problem?.code == LAError.notInteractive.rawValue ? .noSession : .unavailable)
}

let arguments = Array(CommandLine.arguments.dropFirst())
if arguments == ["--check"] { finish(.granted) }
guard arguments.count == 2, arguments[0] == "--ask", !arguments[1].isEmpty else { finish(.misused) }

// deviceOwnerAuthentication is Touch ID where the Mac has it, and the login password where it doesn't or the touch fails.
context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: arguments[1]) { isOwner, error in
    finish(isOwner ? .granted : outcomeOf(error))
}
dispatchMain()
