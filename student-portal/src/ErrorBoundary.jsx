import React from 'react';

// If any screen crashes while drawing, the visitor sees this message instead of a blank page.
// The error text is shown so it can be copied and sent to whoever looks after the site.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Screen crashed:', error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const detail = String(error?.message || error).slice(0, 400);
    const reset = () => {
      try {
        window.sessionStorage.clear();
      } catch {
        // storage may be blocked; reloading is still fine
      }
      window.location.hash = '';
      window.location.reload();
    };

    return (
      <div role="alert" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.5rem', background: '#f4f7fb', fontFamily: 'system-ui, sans-serif', color: '#102a56' }}>
        <div style={{ maxWidth: '28rem', background: '#fff', border: '1px solid #dce4ef', borderRadius: '14px', padding: '1.5rem', boxShadow: '0 10px 30px rgba(16,42,86,.08)' }}>
          <h1 style={{ margin: '0 0 .5rem', fontSize: '1.25rem' }}>Something went wrong on this page</h1>
          <p style={{ margin: '0 0 1rem', color: '#536278', lineHeight: 1.5 }}>
            Please reload the page. If it happens again, tell the Institute and share the message below.
          </p>
          <pre style={{ margin: '0 0 1rem', padding: '.75rem', background: '#f4f7fb', borderRadius: '8px', fontSize: '.8rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail}</pre>
          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => window.location.reload()} style={{ border: 0, borderRadius: '8px', background: '#0f2b5b', color: '#fff', padding: '.6rem 1rem', fontWeight: 700, cursor: 'pointer' }}>Reload page</button>
            <button type="button" onClick={reset} style={{ border: '1px solid #c9d4e5', borderRadius: '8px', background: '#fff', color: '#0f2b5b', padding: '.6rem 1rem', fontWeight: 700, cursor: 'pointer' }}>Start fresh</button>
          </div>
        </div>
      </div>
    );
  }
}
