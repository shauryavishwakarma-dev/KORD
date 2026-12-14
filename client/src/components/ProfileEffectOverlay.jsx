import { getEffectCssClass } from '../lib/cosmetics'

export default function ProfileEffectOverlay({ effectId }) {
  const fxClass = getEffectCssClass(effectId)
  if (!fxClass) return null
  return <div aria-hidden="true" className={`kord-fx-layer ${fxClass}`} />
}
