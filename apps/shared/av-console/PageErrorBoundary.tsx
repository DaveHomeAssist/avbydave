import { Component, type ErrorInfo, type ReactNode } from "react";
import "./page-error.css";

/* The standalone tool pages (Equipment Lab, AV Calculator and the department
   apps when opened outside the console) mount one React root each. Without a
   boundary a render or effect error unmounts that root and leaves a blank page.
   This is the console's whole-page crash screen (apps/av-suite/src/ErrorBoundary.tsx)
   worded for a single tool. Saved data is never touched here. */
type Props = { children: ReactNode; label: string };
type State = { error: Error | null };

export class PageErrorBoundary extends Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: unknown): State { return { error: error instanceof Error ? error : new Error(String(error)) }; }
  componentDidCatch(error: unknown, info: ErrorInfo) { console.error(`AV by Dave ${this.props.label} error`, error, info.componentStack); }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const { label } = this.props;
    return <main className="av-page-error" role="alert"><h1>{label} hit a problem</h1><p>{label} stopped before it finished opening. Nothing you saved on this device was changed. Reload to try again; if it keeps happening, update this browser or try another one.</p><p className="av-page-error__detail">{error.message}</p><p><button type="button" onClick={() => location.reload()}>Reload {label}</button> <a href="/av/">Open the AV by Dave console</a> <a href="/tools.html">Browse the tools directory</a></p></main>;
  }
}
