import MotionModal from './MotionModal'
import { brand } from '../config/brand'

export default function PrivacyPolicyModal({ isOpen, onClose }) {
  return (
    <MotionModal
      isOpen={isOpen}
      onClose={onClose}
      title="Privacy Policy"
      subtitle={`How ${brand.name} handles your account, messages, and media`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 text-xs text-[var(--text-normal)] leading-relaxed max-h-[65vh] overflow-y-auto pr-1">
        <section className="space-y-1">
          <h3 className="text-sm font-semibold text-[var(--text-bright)]">1. Account Data</h3>
          <p>
            {brand.name} stores your email address for authentication and account recovery, alongside your chosen username, avatar, and optional profile details. Your email is never exposed to other users in public profile queries.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="text-sm font-semibold text-[var(--text-bright)]">2. Messages &amp; Uploaded Media</h3>
          <p>
            Direct messages, server channel messages, reactions, polls, and uploaded attachments are stored in Supabase under Row-Level Security (RLS) so only authorized participants or channel members can read them.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="text-sm font-semibold text-[var(--text-bright)]">3. Voice &amp; Video Calls</h3>
          <p>
            Voice and video calls run peer-to-peer over WebRTC (with ephemeral TURN relay fallback when required by network firewalls). Audio and video streams are not recorded or stored on {brand.name} servers.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="text-sm font-semibold text-[var(--text-bright)]">4. Preferences &amp; Local Storage</h3>
          <p>
            Session tokens, theme preferences, and draft message inputs are saved locally in your browser to keep the app responsive. You can sign out or clear browser storage at any time.
          </p>
        </section>

        <div className="pt-2 flex justify-end border-t border-white/[0.06]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            Close
          </button>
        </div>
      </div>
    </MotionModal>
  )
}
