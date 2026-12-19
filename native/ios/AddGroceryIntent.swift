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
      return .result(dialog: "Open GroceryApp to set up Siri.")
    case .ready(let credentials):
      let dialog = await post(item: trimmed, credentials: credentials)
      return .result(dialog: "\(dialog)")
    }
  }

  private func post(item: String, credentials: VoiceCommandStore.Credentials) async -> String {
    do {
      let status = try await postGrocery(item: item, credentials: credentials)
      if (200...299).contains(status) {
        return "Added \(item)."
      }
      if status == 401 {
        if VoiceCommandStore.deleteToken(ifMatches: credentials.token) {
          return "Open GroceryApp to reconnect Siri."
        }
        return "Siri was just reconnected. Try again."
      }
      if status == 403 {
        return "You no longer have access to that server in GroceryApp."
      }
      if status == 429 {
        return "Try again in a moment."
      }
      if (500...599).contains(status) {
        // A gateway error or server timeout can arrive after the item was saved.
        return "Couldn't confirm that was added. Check GroceryApp."
      }
      return "Couldn't add that. Try again in GroceryApp."
    } catch let error as URLError where Self.mayHaveReachedServer(error) {
      return "Couldn't confirm that was added. Check GroceryApp."
    } catch let error as URLError where Self.isOffline(error) {
      return "Couldn't reach GroceryApp. Try again when you're online."
    } catch {
      return "Couldn't add that. Try again in GroceryApp."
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
