import MotionModal from './MotionModal'
import BillingSettingsTab from './settings/BillingSettingsTab'
import { brand } from '../config/brand'

export default function UpgradeModal({ isOpen, onClose, profile, isDemo = false }) {
  return (
    <MotionModal
      isOpen={isOpen}
      onClose={onClose}
      title={`${brand.name} Pro & Billing`}
      subtitle="Upgrade your workspace limits and currency balance"
      maxWidth="max-w-xl"
    >
      <div className="max-h-[72vh] overflow-y-auto pr-1">
        <BillingSettingsTab profile={profile} isDemo={isDemo} />
      </div>
    </MotionModal>
  )
}
