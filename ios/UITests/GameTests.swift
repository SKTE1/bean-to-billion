import XCTest

/// Plays the real game from the website in the app and keeps pictures of what a player sees.
@MainActor
final class GameTests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() async throws {
        continueAfterFailure = false
        app.launch()
    }

    /// The top and the bottom of the map, a page that scrolls under the clock, and the same in the dark.
    func testEdges() {
        picture("1-title")
        startGame()
        press("Show me how")
        pause(4)
        picture("2-map")
        press("Show me a list")
        pause(2)
        app.swipeUp()
        pause(1)
        picture("3-list")
        XCUIDevice.shared.appearance = .dark
        pause(2)
        picture("4-list-dark")
        XCUIDevice.shared.appearance = .light
    }

    /// Save a copy to Files, load it again and say yes: the way a running game moves into the app.
    func testCopy() {
        startGame()
        press("I know how it works")
        press("Settings")
        press("Save a copy")
        let toFiles = app.descendants(matching: .any).matching(NSPredicate(format: "label == 'Save to Files'")).firstMatch
        XCTAssertTrue(toFiles.waitForExistence(timeout: 15), app.debugDescription)
        picture("5-share")
        toFiles.tap()
        let save = app.buttons["Save"].firstMatch
        XCTAssertTrue(save.waitForExistence(timeout: 20), app.debugDescription)
        pause(2)
        picture("6-files")
        save.tap()
        pause(3)
        press("Load a copy")
        let file = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'bean-to-billion'")).firstMatch
        XCTAssertTrue(file.waitForExistence(timeout: 20), app.debugDescription)
        picture("7-pick")
        file.tap()
        let yes = app.alerts.buttons["OK"]
        XCTAssertTrue(yes.waitForExistence(timeout: 20), app.debugDescription)
        picture("8-question")
        yes.tap()
        pause(3)
        picture("9-loaded")
    }

    /// Stop the app and open it again: the game is still there.
    func testKeepsTheGame() {
        startGame()
        press("I know how it works")
        pause(2)
        app.terminate()
        app.launch()
        let go = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Continue'")).firstMatch
        XCTAssertTrue(go.waitForExistence(timeout: 60), app.debugDescription)
        picture("10-continue")
    }

    private func startGame() {
        press("New game", wait: 90)
        // A game of an earlier test: the title asks first.
        let new = button("Start new")
        if new.waitForExistence(timeout: 3) { new.tap() }
        let start = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Start in'")).firstMatch
        XCTAssertTrue(start.waitForExistence(timeout: 20), app.debugDescription)
        start.tap()
    }

    private func button(_ label: String) -> XCUIElement { app.webViews.buttons[label].firstMatch }

    private func press(_ label: String, wait: TimeInterval = 25) {
        let it = button(label)
        XCTAssertTrue(it.waitForExistence(timeout: wait), "no button \(label)\n\(app.debugDescription)")
        it.tap()
    }

    private func pause(_ seconds: TimeInterval) { _ = XCTWaiter.wait(for: [expectation(description: "a moment")], timeout: seconds) }

    private func picture(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }
}
