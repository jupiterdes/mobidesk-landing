import "@fontsource-variable/onest/wght.css";
import "@fontsource-variable/unbounded/wght.css";
import "./index.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { ApiError } from "./lib/api";
import { ToastProvider } from "./lib/hooks";
import { routes } from "./routes";

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } } });
const router = createBrowserRouter(routes);
createRoot(document.getElementById("root")!).render(
  <StrictMode><QueryClientProvider client={client}><ToastProvider><RouterProvider router={router} /></ToastProvider></QueryClientProvider></StrictMode>,
);
