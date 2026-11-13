import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mtgatutor.app',
  appName: 'MtgaTutor',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
