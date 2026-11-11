import 'package:device_info_plus/device_info_plus.dart';

/// A service that provides device information.
class DeviceInfoService {
  /// The device info plugin.
  final DeviceInfoPlugin deviceInfo;
  DeviceInfoService._() : deviceInfo = DeviceInfoPlugin();

  /// The singleton instance of [DeviceInfoService].
  static final instance = DeviceInfoService._();

  /// Returns the device ID.
  Future<String> deviceId() async {
    final info = await deviceInfo.deviceInfo;

    return switch (info) {
      AndroidDeviceInfo() => info.id,
      IosDeviceInfo() => info.identifierForVendor ?? info.model,
      MacOsDeviceInfo() => info.systemGUID ?? info.model,
      WindowsDeviceInfo() => info.deviceId,
      LinuxDeviceInfo() => info.machineId ?? info.id,
      _ => 'Unknown',
    };
  }

  /// Returns the computer name.
  Future<String> computerName() async {
    final info = await deviceInfo.deviceInfo;

    return switch (info) {
      AndroidDeviceInfo() => info.model,
      IosDeviceInfo() => info.localizedModel,
      MacOsDeviceInfo() => info.computerName,
      WindowsDeviceInfo() => info.computerName,
      LinuxDeviceInfo() => info.name,
      _ => 'Unknown',
    };
  }
}
