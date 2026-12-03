import { Linking } from 'react-native';
import { getFeeddoNativeModule, PickedMediaFile } from '../native/FeeddoNative';

export type { PickedMediaFile };

export class MediaHelper {
  private static customPicker: (() => Promise<PickedMediaFile | null>) | null = null;

  public static setCustomMediaPicker(
    picker: (() => Promise<PickedMediaFile | null>) | null
  ): void {
    this.customPicker = picker;
  }

  /**
   * Pick an image from the device gallery using:
   * 1. Custom registered picker (if provided)
   * 2. Built-in native iOS (PHPickerViewController) / Android (ACTION_GET_CONTENT) module
   * 3. Optional `react-native-image-picker` if installed
   * 4. Optional `expo-image-picker` if installed
   */
  public static async pickImage(): Promise<PickedMediaFile | null> {
    if (this.customPicker) {
      return await this.customPicker();
    }

    // 1. Built-in native module
    const nativeMod = getFeeddoNativeModule();
    if (nativeMod && typeof nativeMod.pickImage === 'function') {
      const picked = await nativeMod.pickImage();
      return picked || null;
    }

    // 2. Optional `react-native-image-picker`
    try {
      const rnPicker = require('react-native-image-picker');
      const launch = rnPicker.launchImageLibrary || rnPicker.default?.launchImageLibrary;
      if (typeof launch === 'function') {
        const result = await launch({
          mediaType: 'photo',
          selectionLimit: 1,
        });
        if (result?.didCancel || !result?.assets?.length) {
          return null;
        }
        const asset = result.assets[0];
        if (asset?.uri) {
          return {
            uri: asset.uri,
            name: asset.fileName || 'image.jpg',
            type: asset.type || 'image/jpeg',
          };
        }
        return null;
      }
    } catch (_) {}

    // 3. Optional `expo-image-picker`
    try {
      const expoPicker = require('expo-image-picker');
      const launchAsync =
        expoPicker.launchImageLibraryAsync || expoPicker.default?.launchImageLibraryAsync;
      if (typeof launchAsync === 'function') {
        const result = await launchAsync({
          mediaTypes: expoPicker.MediaTypeOptions?.Images ?? 'images',
          quality: 0.9,
        });
        if (result?.canceled || !result?.assets?.length) {
          return null;
        }
        const asset = result.assets[0];
        if (asset?.uri) {
          return {
            uri: asset.uri,
            name: asset.fileName || 'image.jpg',
            type: asset.mimeType || 'image/jpeg',
          };
        }
        return null;
      }
    } catch (_) {}

    throw new Error(
      'Image picker native module is unavailable. Rebuild your iOS/Android native app (pod install / gradle sync) or install react-native-image-picker.'
    );
  }

  /**
   * Opens a video attachment in a native iOS/Android video player with auth headers,
   * falling back to `Linking.openURL` if native player is unavailable.
   */
  public static async openVideoPlayer(url: string, apiKey?: string): Promise<void> {
    const nativeMod = getFeeddoNativeModule();
    const headers = apiKey ? { 'x-api-key': apiKey } : undefined;

    if (nativeMod && typeof nativeMod.openVideoPlayer === 'function') {
      try {
        await nativeMod.openVideoPlayer(url, headers);
        return;
      } catch (_) {}
    }

    await Linking.openURL(url).catch(() => {});
  }
}
