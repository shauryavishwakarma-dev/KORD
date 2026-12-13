import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.kord.app',
  appName: 'Kord',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
}

export default config
