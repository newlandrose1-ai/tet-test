import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.baselinevelocity.hellshock',
  appName: 'Tank Eat Tank',
  webDir: 'out',
  backgroundColor: '#0A0A0A',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0A0A0A',
  },
};

export default config;
