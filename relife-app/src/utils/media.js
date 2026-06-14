// Thin wrapper around expo-image-picker for capturing / picking a proof photo.
// Returns { uri, base64 } or null (cancelled / permission denied). Quality is kept
// low so the base64 payload sent to the inspection service stays small.
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

const OPTS = { base64: true, quality: 0.3, allowsEditing: false };

export async function capturePhoto() {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert(
      'Camera permission needed',
      'Enable camera access to capture proof photos — or use "Pick from gallery".'
    );
    return null;
  }
  const res = await ImagePicker.launchCameraAsync(OPTS);
  if (res.canceled) return null;
  const a = res.assets?.[0];
  return a ? { uri: a.uri, base64: a.base64 } : null;
}

export async function pickPhoto() {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Photo permission needed', 'Enable photo access to pick an image.');
    return null;
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    ...OPTS,
    // SDK 52+ API: an array of media-type strings (replaces MediaTypeOptions.Images).
    mediaTypes: ['images'],
  });
  if (res.canceled) return null;
  const a = res.assets?.[0];
  return a ? { uri: a.uri, base64: a.base64 } : null;
}
