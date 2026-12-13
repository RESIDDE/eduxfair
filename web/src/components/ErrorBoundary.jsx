import { Component } from 'react';
import { Alert, Button } from './ui';

/**
 * Keeps one broken page from blanking the whole console: the header and the
 * other pages stay usable. Give it a `key` that changes with the page, so
 * moving elsewhere clears the error.
 */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Alert
        tone="error"
        action={(
          <Button size="sm" variant="outline" onClick={() => this.setState({ failed: false })}>
            Try again
          </Button>
        )}
      >
        This page hit a problem. The rest of the dashboard still works.
      </Alert>
    );
  }
}
