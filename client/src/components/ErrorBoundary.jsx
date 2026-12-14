import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { reportError } from '../lib/telemetry'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info)
    reportError(error, { componentStack: info?.componentStack })
  }

  handleReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
    } catch {
      // ignore cache cleanup errors
    }
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen bg-[var(--bg-base)] text-[var(--text-bright)] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-[var(--bg-surface)] border border-white/[0.08] rounded-xl p-8 text-center space-y-4">
            <AlertTriangle className="h-7 w-7 text-[var(--danger)] mx-auto" aria-hidden="true" />
            <h1 className="text-lg font-semibold tracking-[-0.02em] text-white">Something went wrong</h1>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {this.state.error?.message || 'An unexpected error occurred in the interface.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2.5 rounded-md bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] active:opacity-90 text-xs font-semibold inline-flex items-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
