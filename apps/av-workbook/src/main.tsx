import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { PageErrorBoundary } from "../../shared/av-console/PageErrorBoundary";

createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <PageErrorBoundary label="AV Workbook"><App /></PageErrorBoundary>
  </React.StrictMode>
);
