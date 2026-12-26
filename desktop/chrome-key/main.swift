import Foundation
import Security

func refuse(_ why: String) -> Never {
    FileHandle.standardError.write(Data("\(why)\n".utf8))
    exit(1)
}

func ownTeam() -> String? {
    var code: SecCode?
    var file: SecStaticCode?
    var facts: CFDictionary?
    guard SecCodeCopySelf([], &code) == errSecSuccess, let code,
        SecCodeCopyStaticCode(code, [], &file) == errSecSuccess, let file,
        SecCodeCopySigningInformation(file, SecCSFlags(rawValue: kSecCSSigningInformation), &facts) == errSecSuccess
    else { return nil }
    return (facts as? [CFString: Any])?[kSecCodeInfoTeamIdentifier] as? String
}

// The key opens every password Chrome saved, and an Always Allow stays, so only the Sidecar this was signed with is told it.
func isAskedBySidecar(of team: String) -> Bool {
    let words = "anchor apple generic and identifier \"local.sidecar.desktop\" and certificate leaf[subject.OU] = \"\(team)\""
    let who = [kSecGuestAttributePid: getppid()] as CFDictionary
    var asker: SecCode?
    var sidecar: SecRequirement?
    guard SecCodeCopyGuestWithAttributes(nil, who, [], &asker) == errSecSuccess, let asker,
        SecRequirementCreateWithString(words as CFString, [], &sidecar) == errSecSuccess, let sidecar
    else { return false }
    return SecCodeCheckValidity(asker, [], sidecar) == errSecSuccess
}

// A build with no certificate has no team to hold anyone to.
if let team = ownTeam(), !isAskedBySidecar(of: team) { refuse("only Sidecar's app may ask for this key") }

let asked: [CFString: Any] = [
    kSecAttrAccount: "Chrome",
    kSecAttrService: "Chrome Safe Storage",
    kSecClass: kSecClassGenericPassword,
    kSecMatchLimit: kSecMatchLimitOne,
    kSecReturnData: true,
]
var found: CFTypeRef?
let status = SecItemCopyMatching(asked as CFDictionary, &found)
guard status == errSecSuccess, let key = found as? Data else {
    refuse(SecCopyErrorMessageString(status, nil) as String? ?? "the keychain answered \(status)")
}
FileHandle.standardOutput.write(key)
