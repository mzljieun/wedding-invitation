// Local-only macOS tool. Selection, source names, outputs and manifest stay outside Git.
import Foundation
import ImageIO
import CoreGraphics
import CryptoKit
import AppKit

struct Selection: Decodable { let source: String; let files: [String]; let output: String }
enum PreparationError: Error { case invalid(String) }
func require(_ condition: Bool, _ message: String) throws {
    if !condition { throw PreparationError.invalid(message) }
}
func sha(_ data: Data) -> String { SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() }
let fm = FileManager.default
try require(CommandLine.arguments.count == 2, "Usage: swift prepare-gallery.swift /absolute/selection.json")
let selection = try JSONDecoder().decode(Selection.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
let source = URL(fileURLWithPath: selection.source).resolvingSymlinksInPath()
let output = URL(fileURLWithPath: selection.output).resolvingSymlinksInPath()
try require(!selection.files.isEmpty && selection.files.count <= 30, "Select 1...30 photos")
try require(Set(selection.files).count == selection.files.count, "Duplicate source")
try require(!fm.fileExists(atPath: output.path), "Output already exists; use a new folder")
try require(!output.path.hasPrefix(source.path + "/"), "Output must be outside source")
try fm.createDirectory(at: output, withIntermediateDirectories: true)
var entries: [[String: Any]] = []
var sources: [[String: Any]] = []
var previews: [CGImage] = []
let srgb = CGColorSpace(name: CGColorSpace.sRGB)!

func resized(_ imageSource: CGImageSource, limit: Int) throws -> CGImage {
    let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: limit]
    guard let image = CGImageSourceCreateThumbnailAtIndex(imageSource, 0, options as CFDictionary),
          let context = CGContext(data: nil, width: image.width, height: image.height, bitsPerComponent: 8,
            bytesPerRow: 0, space: srgb, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else {
        throw PreparationError.invalid("Cannot decode/resize image")
    }
    context.interpolationQuality = .high
    context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
    return context.makeImage()!
}
func jpeg(_ image: CGImage, quality: Double) throws -> Data {
    let bytes = NSMutableData()
    guard let dest = CGImageDestinationCreateWithData(bytes, "public.jpeg" as CFString, 1, nil) else {
        throw PreparationError.invalid("Cannot create JPEG")
    }
    // Re-encode pixels with fresh properties; never copy EXIF/GPS/XMP/IPTC.
    CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
    try require(CGImageDestinationFinalize(dest), "JPEG encoding failed")
    // ImageIO may add its own EXIF block. Strip APP1 (EXIF/XMP), APP13
    // (IPTC/Photoshop) and COM, retaining JPEG tables and the sRGB ICC profile.
    let encoded = [UInt8](bytes as Data)
    var clean = Data(encoded[0..<2])
    var offset = 2
    while offset < encoded.count {
        let start = offset
        try require(encoded[offset] == 0xff, "Invalid JPEG marker")
        while offset < encoded.count && encoded[offset] == 0xff { offset += 1 }
        try require(offset < encoded.count, "Incomplete JPEG marker")
        let marker = encoded[offset]; offset += 1
        if marker == 0xda || marker == 0xd9 { clean.append(contentsOf: encoded[start...]); return clean }
        try require(offset + 1 < encoded.count, "Incomplete JPEG segment")
        let length = Int(encoded[offset]) * 256 + Int(encoded[offset + 1])
        try require(length >= 2 && offset + length <= encoded.count, "Invalid JPEG segment")
        if ![0xe1, 0xed, 0xfe].contains(marker) { clean.append(contentsOf: encoded[start..<(offset + length)]) }
        offset += length
    }
    throw PreparationError.invalid("JPEG scan missing")
}
for (index, filename) in selection.files.enumerated() {
    try autoreleasepool {
        let file = URL(fileURLWithPath: filename).resolvingSymlinksInPath()
        try require(file.deletingLastPathComponent() == source, "Source outside selected folder")
        try require(!file.lastPathComponent.precomposedStringWithCanonicalMapping.hasPrefix("#DSC01104_체리골드-"), "Excluded image selected")
        let original = try Data(contentsOf: file)
        let originalHash = sha(original)
        guard let imageSource = CGImageSourceCreateWithData(original as CFData, nil),
              let properties = CGImageSourceCopyPropertiesAtIndex(imageSource, 0, nil) as? [CFString: Any] else {
            throw PreparationError.invalid("Invalid source image")
        }
        let id = String(format: "gallery-%02d", index + 1)
        let directory = output.appendingPathComponent(id + "/v1")
        try fm.createDirectory(at: directory, withIntermediateDirectories: true)
        for (variant, limit, qualities, target) in [
            ("thumbnail", 800, [0.72, 0.64, 0.56, 0.50], 50_000),
            ("full", 1800, [0.86, 0.80, 0.74, 0.68], 1_000_000)
        ] {
            let image = try resized(imageSource, limit: limit)
            var data = Data(); var quality = qualities[0]
            for value in qualities { quality = value; data = try jpeg(image, quality: value); if data.count <= target { break } }
            let relative = "\(id)/v1/\(variant).jpg"
            try data.write(to: output.appendingPathComponent(relative), options: .atomic)
            let check = CGImageSourceCreateWithData(data as CFData, nil)!
            try require(CGImageSourceCreateImageAtIndex(check, 0, nil) != nil, "Output decode failed")
            let props = CGImageSourceCopyPropertiesAtIndex(check, 0, nil) as! [CFString: Any]
            for key in [kCGImagePropertyExifDictionary, kCGImagePropertyGPSDictionary, kCGImagePropertyIPTCDictionary, kCGImagePropertyTIFFDictionary] {
                try require(props[key] == nil, "Unexpected private metadata")
            }
            entries.append(["photoId": id, "revision": "v1", "variant": variant, "file": relative,
                "objectKey": "media/" + relative, "contentType": "image/jpeg", "width": image.width,
                "height": image.height, "byteSize": data.count, "sha256": sha(data), "quality": quality])
            if variant == "thumbnail" { previews.append(image) }
        }
        try require(sha(Data(contentsOf: file)) == originalHash, "Original changed during conversion")
        sources.append(["photoId": id, "sourceFile": file.lastPathComponent, "sourceSHA256": originalHash,
            "sourceBytes": original.count, "sourceWidth": properties[kCGImagePropertyPixelWidth]!,
            "sourceHeight": properties[kCGImagePropertyPixelHeight]!, "sortOrder": index + 1,
            "alt": "함께한 순간 \(index + 1)", "isPublic": false])
        print("Prepared \(id) (\(index + 1)/\(selection.files.count))")
    }
}
let manifest: [String: Any] = ["status": "local-review-only", "files": entries, "photos": sources]
try JSONSerialization.data(withJSONObject: manifest, options: [.prettyPrinted, .sortedKeys]).write(to: output.appendingPathComponent("manifest.json"))
// Private contact sheet for reviewing order, orientation and colors before upload.
let columns = 4, cellWidth = 260, cellHeight = 220
let rows = (previews.count + columns - 1) / columns
let sheet = CGContext(data: nil, width: columns * cellWidth, height: rows * cellHeight,
    bitsPerComponent: 8, bytesPerRow: 0, space: srgb, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
sheet.setFillColor(CGColor(gray: 0.97, alpha: 1)); sheet.fill(CGRect(x: 0, y: 0, width: columns * cellWidth, height: rows * cellHeight))
NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = NSGraphicsContext(cgContext: sheet, flipped: false)
for (i, image) in previews.enumerated() {
    let x = i % columns * cellWidth, y = (rows - 1 - i / columns) * cellHeight
    let scale = min(240.0 / Double(image.width), 184.0 / Double(image.height))
    let w = Double(image.width) * scale, h = Double(image.height) * scale
    sheet.draw(image, in: CGRect(x: Double(x) + (260 - w) / 2, y: Double(y) + 30 + (184 - h) / 2, width: w, height: h))
    (String(format: "%02d", i + 1) as NSString).draw(at: NSPoint(x: x + 120, y: y + 8),
        withAttributes: [.font: NSFont.systemFont(ofSize: 12), .foregroundColor: NSColor.black])
}
NSGraphicsContext.restoreGraphicsState()
try jpeg(sheet.makeImage()!, quality: 0.85).write(to: output.appendingPathComponent("contact-sheet.jpg"))
print("Completed \(sources.count) photos / \(entries.count) JPEG variants")
