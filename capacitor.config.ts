import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'edu.rd.cielo_obs_20240134',
  appName: 'cielo_obs_20240134',
  webDir: 'dist/cielo-obs-20240134/browser',
  android: {
    allowMixedContent: false,
  },
  plugins: {
    CapacitorSQLite: {
      androidIsEncryption: false,
    },
  },
};

export default config;
