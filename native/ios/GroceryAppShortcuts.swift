import AppIntents

struct GroceryAppShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: AddGroceryItemIntent(),
      phrases: [
        "Add to \(.applicationName)",
        "Add an item to \(.applicationName)",
        "Add to my \(.applicationName) list",
      ],
      shortTitle: "Add Item",
      systemImageName: "cart"
    )
  }
}
