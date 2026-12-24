// The home-screen icon: a flower opening on a soft sky. Run from the repo root:
//   swiftc -O design/icon.swift -o /tmp/bloom-icon && /tmp/bloom-icon
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let N = 1024
let space = CGColorSpace(name: CGColorSpace.sRGB)!

struct C { var r, g, b: Double
    init(_ r: Double, _ g: Double, _ b: Double) { self.r = r; self.g = g; self.b = b }
    init(_ hex: Int) { r = Double((hex >> 16) & 255) / 255; g = Double((hex >> 8) & 255) / 255; b = Double(hex & 255) / 255 }
    static func + (a: C, b: C) -> C { C(a.r + b.r, a.g + b.g, a.b + b.b) }
    static func * (a: C, k: Double) -> C { C(a.r * k, a.g * k, a.b * k) }
    func mix(_ o: C, _ t: Double) -> C { let k = min(1, max(0, t)); return C(r + (o.r - r) * k, g + (o.g - g) * k, b + (o.b - b) * k) }
    func cg(_ a: Double = 1) -> CGColor { CGColor(colorSpace: space, components: [CGFloat(r), CGFloat(g), CGFloat(b), CGFloat(a)])! }
}
func clamp(_ v: Double) -> Double { min(1, max(0, v)) }
func smooth(_ a: Double, _ b: Double, _ x: Double) -> Double { let t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
func hash(_ x: Int, _ y: Int) -> Double { var h = UInt64(bitPattern: Int64(x &* 374761393 &+ y &* 668265263)); h = (h ^ (h >> 13)) &* 1274126177; return Double((h ^ (h >> 16)) & 0xffff) / 65535 }
func context(_ w: Int, _ h: Int) -> CGContext {
    let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    c.translateBy(x: 0, y: CGFloat(h)); c.scaleBy(x: 1, y: -1)   // origin top-left
    return c
}
func image(_ c: CGContext, _ img: CGImage, _ rect: CGRect) {
    c.saveGState(); c.translateBy(x: rect.minX, y: rect.maxY); c.scaleBy(x: 1, y: -1)
    c.draw(img, in: CGRect(x: 0, y: 0, width: rect.width, height: rect.height)); c.restoreGState()
}
// a whole canvas computed pixel by pixel
func shade(_ c: CGContext, grain: Double = 0.018, _ f: (Double, Double) -> C) {
    var buf = [UInt8](repeating: 255, count: N * N * 4)
    for y in 0..<N { for x in 0..<N {
        let col = f(Double(x) + 0.5, Double(y) + 0.5), n = (hash(x, y) - 0.5) * 2 * grain, i = (y * N + x) * 4
        buf[i] = UInt8(clamp(col.r + n) * 255); buf[i+1] = UInt8(clamp(col.g + n) * 255); buf[i+2] = UInt8(clamp(col.b + n) * 255)
    } }
    let p = CGDataProvider(data: Data(buf) as CFData)!
    let img = CGImage(width: N, height: N, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: N * 4, space: space, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue), provider: p, decode: nil, shouldInterpolate: true, intent: .defaultIntent)!
    image(c, img, CGRect(x: 0, y: 0, width: N, height: N))
}
func gradient(_ stops: [(Double, C, Double)]) -> CGGradient {
    CGGradient(colorsSpace: space, colors: stops.map { $0.1.cg($0.2) } as CFArray, locations: stops.map { CGFloat($0.0) })!
}
func linear(_ c: CGContext, _ path: CGPath, _ a: CGPoint, _ b: CGPoint, _ stops: [(Double, C, Double)]) {
    c.saveGState(); c.addPath(path); c.clip()
    c.drawLinearGradient(gradient(stops), start: a, end: b, options: [.drawsBeforeStartLocation, .drawsAfterEndLocation]); c.restoreGState()
}
func P(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x, y: y) }
func closed(_ build: (CGMutablePath) -> Void) -> CGPath { let p = CGMutablePath(); build(p); p.closeSubpath(); return p }
func soft(_ blobs: [(Double, Double, Double, C)], _ base: C, _ grain: Double, _ c: CGContext) {
    shade(c, grain: grain) { x, y in
        var w = 0.25, sum = base * 0.25
        for b in blobs { let d = hypot(x - b.0, y - b.1) / b.2, k = exp(-d * d * 1.6); sum = sum + b.3 * k; w += k }
        return sum * (1 / w)
    }
}
func orb(_ c: CGContext, _ x: Double, _ y: Double, _ r: Double, _ col: C, _ alpha: Double = 1) {
    c.drawRadialGradient(gradient([(0, col, alpha), (1, col, 0)]), startCenter: P(x, y), startRadius: 0, endCenter: P(x, y), endRadius: CGFloat(r), options: [])
}
func dot(_ c: CGContext, _ x: Double, _ y: Double, _ r: Double, _ col: C, _ alpha: Double = 1) {
    c.setFillColor(col.cg(alpha)); c.fillEllipse(in: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2))
}
// a petal pointing from (cx,cy) at angle a: from r0 out to r1, w wide
func petal(_ cx: Double, _ cy: Double, _ a: Double, _ r0: Double, _ r1: Double, _ w: Double, _ round: Double) -> CGPath {
    let ux = cos(a), uy = sin(a), vx = -uy, vy = ux
    func at(_ r: Double, _ s: Double) -> CGPoint { P(cx + ux * r + vx * s, cy + uy * r + vy * s) }
    let len = r1 - r0
    return closed { p in
        p.move(to: at(r0, 0))
        p.addCurve(to: at(r1, 0), control1: at(r0 + len * 0.22, w * 0.92), control2: at(r1 - len * 0.04 * round, w * round * 0.9))
        p.addCurve(to: at(r0, 0), control1: at(r1 - len * 0.04 * round, -w * round * 0.9), control2: at(r0 + len * 0.22, -w * 0.92))
    }
}
func lifted(_ c: CGContext, _ p: CGPath, _ col: C, _ blur: Double, _ alpha: Double, _ drop: Double = 14) {
    c.saveGState(); c.setShadow(offset: CGSize(width: 0, height: -drop), blur: CGFloat(blur), color: C(0x5A2440).cg(alpha)); c.addPath(p); c.setFillColor(col.cg()); c.fillPath(); c.restoreGState()
}

/* a flower opening: a little growth every day */
func flower() -> CGImage {
    let c = context(N, N)
    soft([(100, 100, 420, C(0xA9CCF5)), (940, 180, 380, C(0xCDBDF7)), (180, 930, 420, C(0xFFD3BE)), (900, 900, 420, C(0xF6B5CF))], C(0xEBD9EE), 0.035, c)
    orb(c, 512, 512, 440, C(1, 1, 1), 0.75)
    let rings: [(Int, Double, Double, Double, C, C)] = [(8, 385, 150, -90, C(0xE85D88), C(0xFFC7D6)), (8, 298, 120, -67.5, C(0xE4477A), C(0xFFB1C6)), (6, 212, 100, -90, C(0xD83A6B), C(0xFF9DB6)), (5, 130, 70, -54, C(0xC92F5E), C(0xFF86A2))]
    for (n, r, w, turn, deep, pale) in rings {
        for i in 0..<n {
            let a = (turn + Double(i) * 360 / Double(n)) * .pi / 180
            let p = petal(512, 512, a, 6, r, w, 1.0)
            lifted(c, p, pale, 34, 0.28, 8)
            linear(c, p, P(512, 512), P(512 + cos(a) * r, 512 + sin(a) * r), [(0, deep, 1), (0.62, deep.mix(pale, 0.6), 1), (1, pale.mix(C(1, 1, 1), 0.45), 1)])
            c.saveGState(); c.addPath(petal(512, 512, a, r * 0.18, r * 0.86, w * 0.09, 1.0)); c.setFillColor(C(1, 1, 1).cg(0.22)); c.fillPath(); c.restoreGState()
        }
    }
    orb(c, 512, 512, 110, C(0xFFE6A0), 1); dot(c, 512, 512, 44, C(0xF7B538))
    for i in 0..<14 { let a = Double(i) * 2.39996, r = 8 + Double(i) * 3.1; dot(c, 512 + cos(a) * r, 512 + sin(a) * r, 7, C(0xFFE08A)) }
    return c.makeImage()!
}

// the petals reach 0.75 of the half-width, inside the maskable safe circle: one drawing serves every size
let art = flower()
for (name, px) in [("icon-180.png", 180), ("icon-192.png", 192), ("icon-512.png", 512), ("icon-512-maskable.png", 512)] {
    let c = CGContext(data: nil, width: px, height: px, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    c.interpolationQuality = .high
    c.draw(art, in: CGRect(x: 0, y: 0, width: px, height: px))
    let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: name) as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(d, c.makeImage()!, nil)
    CGImageDestinationFinalize(d)
}
print("icons written")
