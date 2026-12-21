import AppIntents
import Foundation

struct AddGroceryItemIntent: AppIntent {
  static let title: LocalizedStringResource = "Add Item"
  static let description = IntentDescription("Adds an item to your GroceryApp list.")
  static let openAppWhenRun = false

  @Parameter(title: "Item", requestValueDialog: IntentDialog("What do you want to add?"))
  var item: String

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let trimmed = item.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else {
      throw $item.needsValueError("What do you want to add?")
    }

    switch VoiceCommandStore.credentials() {
    case .needsUnlock:
      return .result(dialog: "Unlock your iPhone once, then try again.")
    case .needsSetup:
      return .result(dialog: "Please open GroceryApp to set up Siri.")
    case .ready(let credentials):
      let dialog = await post(item: trimmed, credentials: credentials)
      return .result(dialog: dialog)
    }
  }

  private static var couldNotConfirm: IntentDialog {
    "I couldn't confirm that was added. Please check GroceryApp."
  }
  private static var couldNotAdd: IntentDialog {
    "I couldn't add that. Please try again in GroceryApp."
  }

  private func post(
    item: String,
    credentials: VoiceCommandStore.Credentials
  ) async -> IntentDialog {
    do {
      let status = try await postGrocery(item: item, credentials: credentials)
      if (200...299).contains(status) {
        return "I added \(item)."
      }
      if status == 401 {
        if VoiceCommandStore.deleteToken(ifMatches: credentials.token) {
          return "Please open GroceryApp to reconnect Siri."
        }
        // The stored token is no longer the one this request sent: the app minted a new
        // token (revoking the sent one) while the request was in flight. The new token
        // is kept, so the next attempt uses it.
        return "I was just reconnected to GroceryBot. Please try again."
      }
      if status == 403 {
        return "You no longer have access to that server in GroceryBot."
      }
      if status == 429 {
        return "Please try again in a moment."
      }
      if (500...599).contains(status) {
        // A gateway error or server timeout can arrive after the item was saved.
        return Self.couldNotConfirm
      }
      return Self.couldNotAdd
    } catch let error as URLError where Self.mayHaveReachedServer(error) {
      return Self.couldNotConfirm
    } catch let error as URLError where Self.isOffline(error) {
      return "I couldn't reach GroceryBot. Please try again when you're online."
    } catch {
      return Self.couldNotAdd
    }
  }

  private func postGrocery(
    item: String,
    credentials: VoiceCommandStore.Credentials
  ) async throws -> Int {
    guard let url = URL(string: credentials.apiBaseUrl + "/groceries") else {
      throw URLError(.badURL)
    }
    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.timeoutInterval = 10
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("Bearer \(credentials.token)", forHTTPHeaderField: "Authorization")
    request.setValue(credentials.guildId, forHTTPHeaderField: "X-Guild-ID")
    request.httpBody = try JSONSerialization.data(withJSONObject: ["item_desc": item])
    let (_, response) = try await URLSession.shared.data(for: request)
    guard let http = response as? HTTPURLResponse else {
      throw URLError(.badServerResponse)
    }
    return http.statusCode
  }

  /// The request may have been sent before the failure, so the item may already be added.
  private static func mayHaveReachedServer(_ error: URLError) -> Bool {
    error.code == .timedOut || error.code == .networkConnectionLost
  }

  private static func isOffline(_ error: URLError) -> Bool {
    switch error.code {
    case .notConnectedToInternet, .dataNotAllowed, .cannotConnectToHost, .cannotFindHost,
      .dnsLookupFailed, .internationalRoamingOff:
      return true
    default:
      return false
    }
  }
}
