import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor configuration for native Android and iOS packaging.
 *
 * The browser build does not depend on any of this — native packaging is
 * optional. `webDir` points at the Vite production output.
 */
const config: CapacitorConfig = {
  appId: 'com.storitellah.photocue',
  appName: 'PhotoCue',
  webDir: 'dist',
  backgroundColor: '#F35B35',
  android: {
    backgroundColor: '#F35B35',
  },
  ios: {
    backgroundColor: '#F35B35',
    contentInset: 'always',
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#F35B35',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: true,
      splashImmersive: false,
    },
    StatusBar: {
      backgroundColor: '#F35B35',
      style: 'LIGHT',
      overlaysWebView: false,
    },
  },
};

export default config;
