import Foundation
import Security

enum VoiceCommandStoreError: Error {
  case keychain(OSStatus)
}

enum VoiceCommandStore {
  private static let service = "net.grocerybot.voice"
  private static let tokenAccount = "intent_token"
  private static let expiresKey = "voice.intentTokenExpiresAtMs"
  private static let guildKey = "voice.guildId"
  private static let apiBaseKey = "voice.apiBaseUrl"

  static func setIntentToken(_ token: String, expiresAtMs: Double) throws {
    let query = tokenQuery()
    let attributes: [String: Any] = [
      kSecValueData as String: Data(token.utf8),
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    ]
    let updated = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
    if updated == errSecItemNotFound {
      var add = query
      attributes.forEach { add[$0.key] = $0.value }
      let added = SecItemAdd(add as CFDictionary, nil)
      guard added == errSecSuccess else { throw VoiceCommandStoreError.keychain(added) }
    } else if updated != errSecSuccess {
      throw VoiceCommandStoreError.keychain(updated)
    }
    UserDefaults.standard.set(expiresAtMs, forKey: expiresKey)
  }

  /// Nil when no token is stored. Throws when the keychain cannot be read, including while the
  /// device is locked before the first unlock since boot.
  static func intentTokenExpiresAtMs() throws -> Double? {
    guard try readToken() != nil else { return nil }
    guard UserDefaults.standard.object(forKey: expiresKey) != nil else { return 0 }
    return UserDefaults.standard.double(forKey: expiresKey)
  }

  static func setContext(guildId: String?, apiBaseUrl: String) {
    if let guildId, !guildId.isEmpty {
      UserDefaults.standard.set(guildId, forKey: guildKey)
    } else {
      UserDefaults.standard.removeObject(forKey: guildKey)
    }
    UserDefaults.standard.set(apiBaseUrl, forKey: apiBaseKey)
  }

  static func clear() {
    deleteToken()
    UserDefaults.standard.removeObject(forKey: guildKey)
    UserDefaults.standard.removeObject(forKey: apiBaseKey)
  }

  static func deleteToken() {
    SecItemDelete(tokenQuery() as CFDictionary)
    UserDefaults.standard.removeObject(forKey: expiresKey)
  }

  /// Deletes the token only if it is still `token`. Returns false when JS has already stored a
  /// newer token, e.g. a re-mint that revoked `token` while the request was in flight.
  static func deleteToken(ifMatches token: String) -> Bool {
    if let stored = try? readToken(), stored != token {
      return false
    }
    deleteToken()
    return true
  }

  struct Credentials {
    let token: String
    let guildId: String
    let apiBaseUrl: String
  }

  enum CredentialsResult {
    case ready(Credentials)
    case needsSetup
    case needsUnlock
  }

  static func credentials() -> CredentialsResult {
    let token: String?
    do {
      token = try readToken()
    } catch let VoiceCommandStoreError.keychain(status)
      where status == errSecInteractionNotAllowed
    {
      return .needsUnlock
    } catch {
      return .needsSetup
    }
    guard let token, token.hasPrefix("gbi_") else { return .needsSetup }

    let expiresAt = UserDefaults.standard.double(forKey: expiresKey)
    if expiresAt <= Date().timeIntervalSince1970 * 1000 {
      return .needsSetup
    }

    let guildId = UserDefaults.standard.string(forKey: guildKey) ?? ""
    let apiBaseUrl = UserDefaults.standard.string(forKey: apiBaseKey) ?? ""
    guard !guildId.isEmpty, let url = URL(string: apiBaseUrl), url.host != nil else {
      return .needsSetup
    }
    return .ready(
      Credentials(
        token: token,
        guildId: guildId,
        apiBaseUrl: apiBaseUrl.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
      )
    )
  }

  private static func tokenQuery() -> [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: tokenAccount,
    ]
  }

  private static func readToken() throws -> String? {
    var query = tokenQuery()
    query[kSecReturnData as String] = true
    query[kSecMatchLimit as String] = kSecMatchLimitOne
    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)
    if status == errSecItemNotFound { return nil }
    guard status == errSecSuccess else { throw VoiceCommandStoreError.keychain(status) }
    guard let data = item as? Data, let token = String(data: data, encoding: .utf8), !token.isEmpty
    else { return nil }
    return token
  }
}
