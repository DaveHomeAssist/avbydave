import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { PageErrorBoundary } from "../../shared/av-console/PageErrorBoundary";
import "../../shared/av-console/console.css";
import "./styles.css";
createRoot(document.getElementById("root")!).render(<React.StrictMode><PageErrorBoundary label="Audio"><App /></PageErrorBoundary></React.StrictMode>);
