// 앱 화면 사진의 글자를 읽어 한 줄로 출력한다 (아이폰 앱 시험용, macOS Vision)
import AppKit
import Vision

let image = NSImage(contentsOfFile: CommandLine.arguments[1])!
let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let req = VNRecognizeTextRequest()
req.recognitionLevel = .accurate
req.recognitionLanguages = ["ko-KR", "en-US"]
try VNImageRequestHandler(cgImage: cg).perform([req])
print((req.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " | "))
