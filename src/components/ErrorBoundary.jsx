import { Component } from 'react';

// Keeps one broken screen from blanking the whole app. The bottom nav lives
// outside this boundary, and `resetKey` clears the error when the tab changes.
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main role="alert" style={{ maxWidth: 480, margin: '0 auto', padding: '64px 24px', textAlign: 'center', color: 'var(--color-text-1)' }}>
      <h1 style={{ fontSize: 20, margin: '0 0 8px' }}>This screen didn’t load</h1>
      <p style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--color-text-2)', margin: '0 0 20px' }}>Your saved data is still on this device. Reload to get the latest version, or pick another tab below.</p>
      <button type="button" onClick={() => location.reload()} style={{ minHeight: 48, padding: '0 24px', borderRadius: 'var(--r-md)', border: '1px solid var(--color-gold)', background: 'var(--color-gold-surface)', color: 'var(--color-text-1)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>Reload</button>
    </main>;
  }
}
