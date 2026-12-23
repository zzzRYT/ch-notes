import ExpoModulesCore
import Foundation

public class RecordingBackupModule: Module {
  public func definition() -> ModuleDefinition {
    Name("RecordingBackup")

    Function("exclude") { () throws -> Bool in
      let documents = try FileManager.default.url(
        for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: false
      )
      return try excludeRecordings(in: documents)
    }
  }
}

func excludeRecordings(in documents: URL) throws -> Bool {
  var directory = documents.appendingPathComponent("recordings", isDirectory: true)
  let info = try directory.resourceValues(forKeys: [.isDirectoryKey, .isSymbolicLinkKey])
  guard info.isDirectory == true, info.isSymbolicLink == false else { return false }

  var values = URLResourceValues()
  values.isExcludedFromBackup = true
  try directory.setResourceValues(values)
  directory.removeAllCachedResourceValues()
  return try directory.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true
}
