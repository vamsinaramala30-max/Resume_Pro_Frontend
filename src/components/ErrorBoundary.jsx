import { Component } from 'react'
import ErrorFallback from './ErrorFallback.jsx'
import { isChunkLoadError } from '../lib/lazyWithRetry.js'

export class ErrorBoundary extends Component {
  state = { hasError: false, error: null, errorInfo: null }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    // Log error to console in development
    console.error('React ErrorBoundary caught an error:', error, errorInfo?.componentStack || error.stack)

    // Store error info for potential reporting
    this.setState({ errorInfo })
  }

  handleRetry = () => {
    if (isChunkLoadError(this.state.error)) {
      window.location.reload()
      return
    }
    this.setState({ hasError: false, error: null, errorInfo: null })
    this.props.onReset?.()
  }

  render() {
    if (!this.state.hasError) return this.props.children

    if (typeof this.props.fallback === 'function') {
      return this.props.fallback({
        error: this.state.error,
        errorInfo: this.state.errorInfo,
        onRetry: this.handleRetry,
      })
    }

    if (this.props.fallback) {
      return this.props.fallback
    }

    return (
      <ErrorFallback
        error={this.state.error}
        errorInfo={this.state.errorInfo}
        onRetry={this.handleRetry}
      />
    )
  }
}


