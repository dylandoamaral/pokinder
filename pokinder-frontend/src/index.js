import React, { lazy } from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "react-query";
import { ReactQueryDevtools } from "react-query/devtools";
import { RouterProvider, createBrowserRouter } from "react-router-dom";
import { ToastContainer } from "react-toastify";

import "react-toastify/dist/ReactToastify.css";
import "./index.css";

import { shouldRetryQuery } from "./api/retry";

import UnexpectedError from "./page/UnexpectedError/UnexpectedError";

import Layout from "./component/organism/Layout/Layout";

import { AuthenticationProvider } from "./context/authentication";
import AxiosErrorHandler from "./context/axios";
import { initInternationalization } from "./context/internationalization";
import { MotionProvider } from "./context/motion";
import { ThemeProvider } from "./context/theme";

const Admin = lazy(() => import("./page/Admin/Admin"));
const Analytics = lazy(() => import("./page/Analytics/Analytics"));
const Explore = lazy(() => import("./page/Explore/Explore"));
const ForgotPassword = lazy(() => import("./page/ForgotPassword/ForgotPassword"));
const LogIn = lazy(() => import("./page/LogIn/LogIn"));
const NewPassword = lazy(() => import("./page/NewPassword/NewPassword"));
const NotFound = lazy(() => import("./page/NotFound/NotFound"));
const Proposals = lazy(() => import("./page/Proposals/Proposals"));
const Settings = lazy(() => import("./page/Settings/Settings"));
const Signup = lazy(() => import("./page/SignUp/SignUp"));
const Vote = lazy(() => import("./page/Vote/Vote"));

const root = ReactDOM.createRoot(document.getElementById("root"));

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetryQuery } },
});

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      {
        // NOTE: Inside the layout to keep the navigation. Not lazy, as a page failing to load ends up here too.
        errorElement: <UnexpectedError />,
        children: [
          { path: "/", element: <Vote /> },
          { path: "/explore", element: <Explore /> },
          { path: "/analytics", element: <Analytics /> },
          { path: "/admin", element: <Admin /> },
          { path: "/login", element: <LogIn /> },
          { path: "/signup", element: <Signup /> },
          { path: "/forgotpassword", element: <ForgotPassword /> },
          { path: "/newpassword", element: <NewPassword /> },
          { path: "/settings", element: <Settings /> },
          { path: "/proposals", element: <Proposals /> },
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
  },
]);

const application = (
  <AuthenticationProvider>
    <ThemeProvider>
      <AxiosErrorHandler>
        <QueryClientProvider client={queryClient}>
          <MotionProvider>
            <RouterProvider router={router}></RouterProvider>
          </MotionProvider>
          <ToastContainer
            position="bottom-right"
            autoClose={1500}
            hideProgressBar={true}
            newestOnTop={false}
            closeOnClick
            rtl={false}
            pauseOnFocusLoss
            draggable
            pauseOnHover
            theme="light"
          />
          {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
        </QueryClientProvider>
      </AxiosErrorHandler>
    </ThemeProvider>
  </AuthenticationProvider>
);

// NOTE: Wait for the translations, otherwise the keys would be displayed first.
initInternationalization().then(() => root.render(application));
