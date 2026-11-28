import { MotionConfig } from "framer-motion";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider, SiteProvider, ThemeProvider, ToastProvider } from "./lib/context";
import "./styles/app.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <SiteProvider>
            <AuthProvider>
              {/* Honour the OS "reduce motion" setting for every Framer Motion animation. */}
              <MotionConfig reducedMotion="user">
                <App />
              </MotionConfig>
            </AuthProvider>
          </SiteProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);

// Installable app: register the service worker in production builds only (never during `npm run dev`).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}
