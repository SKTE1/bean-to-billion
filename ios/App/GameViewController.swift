import UIKit
import WebKit

/// The whole screen is the game from the website. This shell only does what a web page cannot do itself:
/// reach every edge without a haze, save a copy to Files, and give a small tap in the hand.
final class GameViewController: UIViewController {
    static let home = URL(string: "https://skte1.github.io/bean-to-billion/")!

    private var web: WKWebView!
    private let cover = CoverView()
    private var tint: NSKeyValueObservation?
    private var clock = UIStatusBarStyle.default
    private var copies: [ObjectIdentifier: URL] = [:]

    override var preferredStatusBarStyle: UIStatusBarStyle { clock }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Sky")

        let config = WKWebViewConfiguration()
        config.limitsNavigationsToAppBoundDomains = true
        config.applicationNameForUserAgent = "BeanToBillionApp/1.0"
        config.userContentController.add(Haptics(), name: "haptic")

        web = WKWebView(frame: view.bounds, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsLinkPreview = false
        fill(with: web)
        reachTheEdges(web.scrollView)

        cover.onRetry = { [weak self] in self?.start() }
        fill(with: cover)

        // The page says which colour is behind the clock: dark letters on a light colour, light ones on a dark colour.
        tint = web.observe(\.themeColor, options: [.initial, .new]) { [weak self] web, _ in
            MainActor.assumeIsolated { self?.follow(web.themeColor) }
        }
        start()
    }

    private func start() {
        cover.wait()
        web.load(URLRequest(url: Self.home))
    }

    private func fill(with part: UIView) {
        part.frame = view.bounds
        part.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(part)
    }

    /// The page keeps clear of the clock and the home bar itself, so nothing is moved and no edge gets a haze.
    private func reachTheEdges(_ scroll: UIScrollView) {
        scroll.contentInsetAdjustmentBehavior = .never
        scroll.bounces = false
        if #available(iOS 26.0, *) {
            for edge in [scroll.topEdgeEffect, scroll.bottomEdgeEffect, scroll.leftEdgeEffect, scroll.rightEdgeEffect] { edge.isHidden = true }
        }
    }

    private func follow(_ color: UIColor?) {
        guard let color else { return }
        view.backgroundColor = color
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0
        guard color.getRed(&r, green: &g, blue: &b, alpha: nil) else { return }
        clock = 0.299 * r + 0.587 * g + 0.114 * b > 0.5 ? .darkContent : .lightContent
        setNeedsStatusBarAppearanceUpdate()
    }

    private func isGame(_ url: URL) -> Bool { url.host == Self.home.host || ["blob", "about", "data"].contains(url.scheme) }
}

// MARK: - Pages, files and what goes wrong

extension GameViewController: WKNavigationDelegate, WKDownloadDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { return decisionHandler(.download) }
        guard let url = action.request.url, !isGame(url) else { return decisionHandler(.allow) }
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { cover.leave() }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        // Stopped by ourselves (a download, a second try) is not a problem.
        let e = error as NSError
        if e.domain == NSURLErrorDomain && e.code != NSURLErrorCancelled { cover.fail() }
    }

    /// iOS throws a page away when it needs the memory. The game is saved every week, so opening it again is enough.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { start() }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping @MainActor (URL?) -> Void) {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        guard (try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)) != nil else { return completionHandler(nil) }
        let file = folder.appendingPathComponent(suggestedFilename)
        copies[ObjectIdentifier(download)] = file
        completionHandler(file)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = copies.removeValue(forKey: ObjectIdentifier(download)) else { return }
        let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        share.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
        present(share, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        copies[ObjectIdentifier(download)] = nil
        let alert = UIAlertController(title: "The copy was not saved", message: error.localizedDescription, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default))
        present(alert, animated: true)
    }
}

// MARK: - Questions the game asks

extension GameViewController: WKUIDelegate {
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { UIApplication.shared.open(url) }
        return nil
    }
}

/// `window.webkit.messageHandlers.haptic.postMessage("light")` from the page.
private final class Haptics: NSObject, WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.body as? String {
        case "light": UIImpactFeedbackGenerator(style: .light).impactOccurred()
        case "heavy": UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
        case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "warning": UINotificationFeedbackGenerator().notificationOccurred(.warning)
        default: break
        }
    }
}

/// Sky while the game loads; words and a button when there is no internet and nothing was kept yet.
private final class CoverView: UIView {
    var onRetry: (() -> Void)?
    private let spinner = UIActivityIndicatorView(style: .large), words = UILabel(), again = UIButton(configuration: .filled())

    init() {
        super.init(frame: .zero)
        backgroundColor = UIColor(named: "Sky")
        words.text = "The game needs internet the first time. After that it also works without."
        words.font = .preferredFont(forTextStyle: .body)
        words.numberOfLines = 0
        words.textAlignment = .center
        again.configuration?.title = "Try again"
        again.configuration?.cornerStyle = .capsule
        again.configuration?.baseBackgroundColor = UIColor(red: 0.72, green: 0.28, blue: 0.18, alpha: 1)
        again.addAction(UIAction { [weak self] _ in self?.onRetry?() }, for: .touchUpInside)
        let stack = UIStackView(arrangedSubviews: [spinner, words, again])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 20
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerYAnchor.constraint(equalTo: centerYAnchor),
            stack.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 40),
            stack.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -40),
        ])
    }

    @available(*, unavailable) required init?(coder: NSCoder) { fatalError("made in code only") }

    func wait() { show(problem: false) }
    func fail() { show(problem: true) }
    func leave() { UIView.animate(withDuration: 0.25) { self.alpha = 0 } }

    private func show(problem: Bool) {
        alpha = 1
        words.isHidden = !problem
        again.isHidden = !problem
        if problem { spinner.stopAnimating() } else { spinner.startAnimating() }
    }
}
