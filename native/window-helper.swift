// Window helper for the desktop pet: which app is in front, which windows are on screen, and what the user has highlighted.
//
// Window geometry and owner names need no permission: they are available to any process; window *titles* and pixels would
// need Screen Recording, and this helper never reads either. Reading the highlighted text DOES need Accessibility, and that
// is the only thing it is used for here: the selection, never the surrounding document.
//
//   window-helper windows
//       One JSON line: {"frontmost":{"name","bundleId","pid"}|null,
//                       "windows":[{"id","owner","bundleId","pid","x","y","w","h"}...],   (layer 0, on screen, front to back)
//                       "displays":[{"x","y","w","h","main"}...]}
//   window-helper preflight
//       {"screenCapture": true|false}  -- whether Screen Recording is already granted. Never prompts.
//   window-helper axcheck
//       {"trusted": true|false}  -- whether Accessibility is already granted. Never prompts.
//   window-helper axprompt
//       {"trusted": true|false}  -- same, but asks macOS to show its "open System Settings" dialog once.
//   window-helper selection [maxChars] [retry]
//       {"trusted":bool, "app":{"name","bundleId","pid"}|null, "text":"...", "truncated":bool,
//        "rect":{"x","y","w","h"}|null, "role":"AXTextArea"}
//       The highlighted text in the frontmost app and where it sits on screen. Empty text means nothing is highlighted
//       (or the app does not report it); the caller then falls back to looking at a screenshot.
import AppKit
import ApplicationServices
import CoreGraphics
import Foundation

func emit(_ obj: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: obj), let line = String(data: data, encoding: .utf8) else { return }
    print(line)
    fflush(stdout)
}

func bundleId(_ pid: pid_t) -> String {
    NSRunningApplication(processIdentifier: pid)?.bundleIdentifier ?? ""
}

// ---------- Accessibility: the highlighted text, and nothing else ----------

/// One attribute of an element, or nil. Never throws, never blocks for long (see the messaging timeout below).
func axCopy(_ el: AXUIElement, _ attr: String) -> CFTypeRef? {
    var value: CFTypeRef?
    return AXUIElementCopyAttributeValue(el, attr as CFString, &value) == .success ? value : nil
}

func axString(_ el: AXUIElement, _ attr: String) -> String? {
    guard let v = axCopy(el, attr), CFGetTypeID(v) == CFStringGetTypeID() else { return nil }
    return (v as! CFString) as String
}

/// Where the highlighted run of text sits on screen, in the same top-left-origin space as CGWindowList and CGDisplayBounds.
func axSelectionRect(_ el: AXUIElement) -> CGRect? {
    guard let range = axCopy(el, kAXSelectedTextRangeAttribute as String), CFGetTypeID(range) == AXValueGetTypeID() else { return nil }
    var bounds: CFTypeRef?
    guard AXUIElementCopyParameterizedAttributeValue(el, kAXBoundsForRangeParameterizedAttribute as CFString, range, &bounds) == .success,
          let b = bounds, CFGetTypeID(b) == AXValueGetTypeID() else { return nil }
    var rect = CGRect.zero
    guard AXValueGetValue(b as! AXValue, .cgRect, &rect) else { return nil }
    return rect.width > 0 || rect.height > 0 ? rect : nil
}

/// The element the user is typing or selecting in. Asked of the app rather than the system, which is what browsers answer.
func focusedElement(_ app: AXUIElement) -> AXUIElement? {
    guard let f = axCopy(app, kAXFocusedUIElementAttribute as String), CFGetTypeID(f) == AXUIElementGetTypeID() else { return nil }
    return (f as! AXUIElement)
}

/// The highlighted text of `el`, or of the first of its children that has some (web areas nest the selection one level down).
func selectedText(_ el: AXUIElement, depth: Int = 0) -> (String, AXUIElement)? {
    if let s = axString(el, kAXSelectedTextAttribute as String), !s.isEmpty { return (s, el) }
    guard depth < 3, let kids = axCopy(el, kAXChildrenAttribute as String) as? [AXUIElement] else { return nil }
    for child in kids.prefix(12) {
        if let found = selectedText(child, depth: depth + 1) { return found }
    }
    return nil
}

func selectionPayload(maxChars: Int, retry: Bool) -> [String: Any] {
    let trusted = AXIsProcessTrusted()
    var out: [String: Any] = ["trusted": trusted, "text": "", "truncated": false, "rect": NSNull(), "role": "", "app": NSNull()]
    guard let app = NSWorkspace.shared.frontmostApplication else { return out }
    out["app"] = ["name": app.localizedName ?? "", "bundleId": app.bundleIdentifier ?? "", "pid": Int(app.processIdentifier)]
    guard trusted else { return out }

    let axApp = AXUIElementCreateApplication(app.processIdentifier)
    AXUIElementSetMessagingTimeout(axApp, 1.0) // a hung app must never hang the pet
    guard let focused = focusedElement(axApp) else { return out }

    // Chrome and friends build their accessibility tree only once something asks for it, so the very first read can come
    // back empty. One short retry covers that, and is asked for only on a deliberate press, never on an idle poll.
    var hit = selectedText(focused)
    if hit == nil && retry {
        usleep(150_000)
        hit = selectedText(focusedElement(axApp) ?? focused)
    }
    guard let (text, element) = hit else {
        out["role"] = axString(focused, kAXRoleAttribute as String) ?? ""
        return out
    }
    let capped = String(text.prefix(max(1, maxChars)))
    out["text"] = capped
    out["truncated"] = capped.count < text.count
    out["role"] = axString(element, kAXRoleAttribute as String) ?? ""
    if let r = axSelectionRect(element) {
        out["rect"] = ["x": r.origin.x, "y": r.origin.y, "w": r.size.width, "h": r.size.height]
    }
    return out
}

// ---------- commands ----------

let args = CommandLine.arguments.dropFirst()
switch args.first ?? "windows" {
case "preflight":
    emit(["screenCapture": CGPreflightScreenCaptureAccess()])
case "axcheck":
    emit(["trusted": AXIsProcessTrusted()])
case "axprompt":
    // Shows the system's own "DeskPet would like to control this computer" dialog, once. Nothing is read.
    let opts = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary
    emit(["trusted": AXIsProcessTrustedWithOptions(opts)])
case "selection":
    let rest = Array(args.dropFirst())
    emit(selectionPayload(maxChars: Int(rest.first ?? "") ?? 4000, retry: rest.contains("retry")))
default:
    var front: Any = NSNull()
    if let app = NSWorkspace.shared.frontmostApplication {
        front = ["name": app.localizedName ?? "", "bundleId": app.bundleIdentifier ?? "", "pid": Int(app.processIdentifier)]
    }
    var windows: [[String: Any]] = []
    let opts: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
    if let list = CGWindowListCopyWindowInfo(opts, kCGNullWindowID) as? [[String: Any]] {
        for w in list {
            guard (w[kCGWindowLayer as String] as? Int) == 0 else { continue }
            let alpha = (w[kCGWindowAlpha as String] as? Double) ?? 1
            guard alpha > 0.05 else { continue }
            let b = (w[kCGWindowBounds as String] as? [String: Any]) ?? [:]
            let wd = (b["Width"] as? Double) ?? 0, ht = (b["Height"] as? Double) ?? 0
            guard wd >= 40, ht >= 40 else { continue }
            let pid = (w[kCGWindowOwnerPID as String] as? Int) ?? 0
            windows.append([
                "id": (w[kCGWindowNumber as String] as? Int) ?? 0,
                "owner": (w[kCGWindowOwnerName as String] as? String) ?? "",
                "bundleId": bundleId(pid_t(pid)),
                "pid": pid,
                "x": (b["X"] as? Double) ?? 0, "y": (b["Y"] as? Double) ?? 0, "w": wd, "h": ht
            ])
        }
    }
    var displays: [[String: Any]] = []
    var ids = [CGDirectDisplayID](repeating: 0, count: 16)
    var count: UInt32 = 0
    if CGGetActiveDisplayList(16, &ids, &count) == .success {
        for id in ids.prefix(Int(count)) {
            let r = CGDisplayBounds(id)
            displays.append(["x": r.origin.x, "y": r.origin.y, "w": r.size.width, "h": r.size.height, "main": CGDisplayIsMain(id) != 0])
        }
    }
    emit(["frontmost": front, "windows": windows, "displays": displays])
}
