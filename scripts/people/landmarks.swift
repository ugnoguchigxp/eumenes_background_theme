// Optional macOS input for portrait-balance.ts. One image on stdin, points in pixels (+y up).
import Foundation
import Vision
import ImageIO

func fail(_ reason: String) -> Never {
    FileHandle.standardError.write(Data((reason + "\n").utf8))
    exit(1)
}

let data = FileHandle.standardInput.readDataToEndOfFile()
guard let source = CGImageSourceCreateWithData(data as CFData, nil),
      let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [String: Any],
      let width = properties[kCGImagePropertyPixelWidth as String] as? Int,
      let height = properties[kCGImagePropertyPixelHeight as String] as? Int else {
    fail("Cannot read this image")
}
let raw = properties[kCGImagePropertyOrientation as String] as? UInt32 ?? 1
let orientation = CGImagePropertyOrientation(rawValue: raw) ?? .up
let size = raw >= 5 ? CGSize(width: height, height: width) : CGSize(width: width, height: height)
let request = VNDetectFaceLandmarksRequest()
do {
    try VNImageRequestHandler(data: data, orientation: orientation).perform([request])
} catch {
    fail(error.localizedDescription)
}
guard let faces = request.results, faces.count == 1,
      let face = faces.first, let marks = face.landmarks else {
    fail("Supply one face looking towards the camera")
}
func points(_ region: VNFaceLandmarkRegion2D?) -> [[CGFloat]] {
    region?.pointsInImage(imageSize: size).map { [$0.x, $0.y] } ?? []
}
let out: [String: Any] = [
    "eyes": [points(marks.leftEye), points(marks.rightEye)],
    "brows": [points(marks.leftEyebrow), points(marks.rightEyebrow)],
    "lips": points(marks.outerLips),
    "yaw": face.yaw?.doubleValue ?? 0,
    "confidence": face.confidence
]
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: out))
