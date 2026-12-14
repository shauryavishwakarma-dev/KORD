import { Download, Monitor, Smartphone, Share, PlusSquare, X } from 'lucide-react'
import MotionModal from './MotionModal'
import { DOWNLOAD_LINKS } from '../config/downloads'
import { brand } from '../config/brand'

const PLATFORMS = [
  {
    id: 'windows',
    title: 'Windows',
    subtitle: 'Windows 10 / 11 Installer (.exe)',
    href: DOWNLOAD_LINKS.windows,
    filename: 'Kord-Windows-Setup.exe',
    icon: Monitor,
  },
  {
    id: 'linux',
    title: 'Linux',
    subtitle: 'Debian / Ubuntu Package (.deb)',
    href: DOWNLOAD_LINKS.linuxDeb,
    filename: 'Kord-Linux.deb',
    icon: Monitor,
  },
  {
    id: 'android',
    title: 'Android',
    subtitle: 'APK Installer (.apk)',
    comingSoon: true,
    icon: Smartphone,
  },
]

export default function DownloadAppModal({ isOpen, onClose }) {
  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-lg">
      <div className="p-5 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-bright)]">Download {brand.name}</h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Install {brand.name} natively on desktop or mobile. Always synced with your account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-bright)] hover:bg-white/[0.06] flex items-center justify-center transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {PLATFORMS.map((platform) => {
            const Icon = platform.icon
            if (platform.comingSoon) {
              return (
                <div
                  key={platform.id}
                  aria-disabled="true"
                  className="flex items-center justify-between gap-3 p-3.5 rounded-[4px] bg-[var(--bg-base)]/70 border border-white/[0.04] opacity-70 cursor-not-allowed"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-[4px] bg-white/[0.06] text-[var(--text-muted)] flex items-center justify-center shrink-0">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-normal)]">{platform.title}</p>
                      <p className="text-xs text-[var(--text-muted)] truncate">{platform.subtitle}</p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-[4px] bg-white/[0.06] text-[var(--text-muted)] text-xs font-medium shrink-0">
                    Coming Soon
                  </span>
                </div>
              )
            }
            return (
              <a
                key={platform.id}
                href={platform.href}
                download={platform.filename}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 p-3.5 rounded-[4px] bg-[var(--bg-base)] hover:bg-[var(--bg-elevated)] border border-white/[0.06] transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-[4px] bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center shrink-0">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-bright)]">{platform.title}</p>
                    <p className="text-xs text-[var(--text-muted)] truncate">{platform.subtitle}</p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-[4px] bg-[var(--accent)] group-hover:bg-[var(--accent-hover)] text-white text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors">
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </span>
              </a>
            )
          })}
        </div>

        {/* iOS PWA Guide */}
        <div className="p-3.5 rounded-[4px] bg-[var(--bg-base)] border border-white/[0.06] space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            iPhone &amp; iPad (iOS)
          </p>
          <p className="text-xs text-[var(--text-normal)] leading-relaxed flex flex-wrap items-center gap-1.5">
            <span>Open {brand.name} in Safari, tap</span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/[0.08] text-[var(--text-bright)] font-medium">
              <Share className="h-3 w-3" /> Share
            </span>
            <span>then select</span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/[0.08] text-[var(--text-bright)] font-medium">
              <PlusSquare className="h-3 w-3" /> Add to Home Screen
            </span>
          </p>
        </div>
      </div>
    </MotionModal>
  )
}
