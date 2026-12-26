const works = (what: string): string => `An agent or a command in Sidecar wants to work with ${what}.`;
const page = (what: string): string => `A page you opened in Sidecar wants ${what}.`;

/** What macOS says under its question, for each thing it asks the user about in Sidecar's name. */
export const REASONS: Record<string, string> = {
  NSAppDataUsageDescription: works("what another app keeps"),
  NSAppleEventsUsageDescription: works("this app for you"),
  NSAppleMusicUsageDescription: works("your music library"),
  NSAudioCaptureUsageDescription: page("to record what your Mac plays"),
  NSBluetoothAlwaysUsageDescription: page("to reach a Bluetooth device"),
  NSBluetoothPeripheralUsageDescription: page("to reach a Bluetooth device"),
  NSCalendarsFullAccessUsageDescription: works("your calendars"),
  NSCalendarsUsageDescription: works("your calendars"),
  NSCameraUsageDescription: page("to use your camera"),
  NSContactsUsageDescription: works("your contacts"),
  NSDesktopFolderUsageDescription: works("the files on your Desktop"),
  NSDocumentsFolderUsageDescription: works("the files in Documents"),
  NSDownloadsFolderUsageDescription: works("the files in Downloads"),
  NSFileProviderDomainUsageDescription: works("the files in your cloud drive"),
  NSLocalNetworkUsageDescription: works("something on your network"),
  NSLocationUsageDescription: page("to know where you are"),
  NSLocationWhenInUseUsageDescription: page("to know where you are"),
  NSMicrophoneUsageDescription: page("to use your microphone"),
  NSNetworkVolumesUsageDescription: works("the files on a network drive"),
  NSPhotoLibraryUsageDescription: works("your photos"),
  NSRemindersFullAccessUsageDescription: works("your reminders"),
  NSRemindersUsageDescription: works("your reminders"),
  NSRemovableVolumesUsageDescription: works("the files on a drive you plugged in"),
};
