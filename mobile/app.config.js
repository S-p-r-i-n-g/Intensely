module.exports = {
  expo: {
    name: "Intensely",
    slug: "intensely",
    scheme: "intensely",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "automatic",
    ios: {
      // Runs on iPad as an iPhone app. Once an iPad version is released, Apple
      // doesn't allow taking it away, so turn this on only after testing there.
      supportsTablet: false,
      bundleIdentifier: "com.intensely.app",
      // The app only uses standard encryption (HTTPS), which needs no export papers
      config: { usesNonExemptEncryption: false },
      // Apple asks apps to say why they use these system features. These are the
      // reasons the included packages give in their own PrivacyInfo.xcprivacy files.
      privacyManifests: {
        NSPrivacyAccessedAPITypes: [
          { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults", NSPrivacyAccessedAPITypeReasons: ["CA92.1"] },
          { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp", NSPrivacyAccessedAPITypeReasons: ["C617.1", "0A2A.1", "3B52.1"] },
          { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategorySystemBootTime", NSPrivacyAccessedAPITypeReasons: ["35F9.1"] },
          { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace", NSPrivacyAccessedAPITypeReasons: ["E174.1", "85F4.1"] },
        ],
      }
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#0F172A"
      },
      predictiveBackGestureEnabled: false
    },
    web: {
      // One page that loads the whole app. vercel.json sends every address to it.
      output: "single",
      favicon: "./assets/favicon.png",
    },
    plugins: [
      ["expo-splash-screen", {
        image: "./assets/splash-icon.png",
        imageWidth: 200,
        backgroundColor: "#0F172A",
      }],
      // The app only plays short sounds: no recording, and none while it is in the background
      ["expo-audio", {
        microphonePermission: false,
        recordAudioAndroid: false,
        enableBackgroundPlayback: false,
      }],
      // Profile photo
      ["expo-image-picker", {
        cameraPermission: "Intensely uses the camera so you can take a profile photo.",
        photosPermission: "Intensely uses your photos so you can choose a profile photo.",
        microphonePermission: false,
      }],
    ],
    extra: {
      // Links the app to its project on Expo's build servers. Not a secret.
      eas: { projectId: "39c9519b-1aa9-49c1-881d-8142bf503856" },
      // These will be available via expo-constants
      EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
      EXPO_PUBLIC_CDN_BASE_URL: process.env.EXPO_PUBLIC_CDN_BASE_URL,
    }
  }
};
