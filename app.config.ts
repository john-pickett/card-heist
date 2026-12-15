import type { ConfigContext, ExpoConfig } from 'expo/config';

// Google Sign-In's config plugin refuses to build without the iOS URL scheme from the Google Cloud
// iOS client, so it's only added once EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME is set.
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ...(iosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme }] as [string, unknown]] : []),
    ],
  } as ExpoConfig;
};
