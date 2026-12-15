internal import ExpoModulesCore

final class GroceryVoiceCommandsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("GroceryVoiceCommands")

    Function("setIntentToken") { (token: String, expiresAtMs: Double) throws in
      do {
        try VoiceCommandStore.setIntentToken(token, expiresAtMs: expiresAtMs)
      } catch {
        throw Exception(name: "VoiceCommandStore", description: "Could not store the intent token.")
      }
    }

    Function("getIntentTokenExpiresAt") { () throws -> Double? in
      do {
        return try VoiceCommandStore.intentTokenExpiresAtMs()
      } catch {
        throw Exception(name: "VoiceCommandStore", description: "Could not read the intent token.")
      }
    }

    Function("setContext") { (guildId: String?, apiBaseUrl: String) in
      VoiceCommandStore.setContext(guildId: guildId, apiBaseUrl: apiBaseUrl)
    }

    Function("clear") {
      VoiceCommandStore.clear()
    }
  }
}
