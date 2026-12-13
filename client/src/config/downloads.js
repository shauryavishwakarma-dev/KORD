export const DOWNLOAD_LINKS = {
  windows:
    import.meta.env.VITE_DOWNLOAD_WINDOWS ||
    'https://github.com/shauryavishwakarma-dev/KORD/releases/latest/download/Kord-Windows-Setup.exe',
  linuxAppImage:
    import.meta.env.VITE_DOWNLOAD_LINUX ||
    'https://github.com/shauryavishwakarma-dev/KORD/releases/latest/download/Kord-Linux.AppImage',
  android:
    import.meta.env.VITE_DOWNLOAD_ANDROID ||
    'https://github.com/shauryavishwakarma-dev/KORD/releases/latest/download/Kord-Android.apk',
}
