import React from 'react';

// last safety net: if something unexpected breaks while drawing a screen, show a calm message instead of a blank page
export default class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error('Kutitap crashed:', error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="fatal" role="alert">
        <div className="panel">
          <div className="panel-title kutitap-title"><span>Oops!</span></div>
          <div className="note">Something went wrong while showing this screen. Your data is safe: it is saved on your phone and in the cloud.</div>
          <button type="button" className="btn btn-pink btn-block" onClick={() => window.location.reload()}>Reload Kutitap</button>
        </div>
      </div>
    );
  }
}
