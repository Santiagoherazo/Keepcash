import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.keepcash.app',
  appName: 'KeepCash',
  // ⚠️ IMPORTANTE: cambia esta URL por la de tu deploy en Vercel
  // Ejemplo: https://keepcash-santiago.vercel.app
  webDir: 'out',
  server: {
    url: 'https://finanzas-app-delta-five.vercel.app',
    cleartext: false,
    // Esto hace que la app use la URL de Vercel en lugar de archivos locales
    // Es decir: el APK es solo una cáscara nativa que carga tu web
  },
  android: {
    backgroundColor: '#f5f5f4',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false, // true solo para desarrollo
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#3266ad',
      androidSplashResourceName: 'splash',
      showSpinner: false,
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#ffffff',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#3266ad',
    },
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
  },
};

export default config;
