'use client'
import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-8">
          <div className="bg-white rounded-xl border border-red-200 p-8 max-w-md w-full text-center space-y-4">
            <div className="text-4xl">!</div>
            <h2 className="text-lg font-bold text-gray-900">오류가 발생했습니다</h2>
            <p className="text-sm text-gray-500">{this.state.error?.message || '알 수 없는 오류'}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
            >
              다시 시도
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
