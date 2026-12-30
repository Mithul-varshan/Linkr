import { useCallback, useEffect, useState } from "react";
import "./App.css";
import HomePage from "./pages/HomePage";
import { API_BASE_URL } from "./config/api";

function App() {
  const [authToken, setAuthToken] = useState(
    localStorage.getItem("authToken") || "",
  );
  const [activeModal, setActiveModal] = useState(null);
  const [authUser, setAuthUser] = useState(() => {
    const rawUser = localStorage.getItem("authUser");
    if (!rawUser) return null;
    try {
      return JSON.parse(rawUser);
    } catch {
      return null;
    }
  });

  const handleAuthExpired = useCallback(() => {
    setAuthUser(null);
    setAuthToken("");
    localStorage.removeItem("authToken");
    localStorage.removeItem("authUser");
    setActiveModal("login");
  }, []);

  useEffect(() => {
    if (authToken) {
      localStorage.setItem("authToken", authToken);
    } else {
      localStorage.removeItem("authToken");
    }
  }, [authToken]);

  useEffect(() => {
    if (authUser) {
      localStorage.setItem("authUser", JSON.stringify(authUser));
    } else {
      localStorage.removeItem("authUser");
    }
  }, [authUser]);

  const isAuthenticated = Boolean(authUser && authToken);

  const openLogin = useCallback(() => setActiveModal("login"), []);
  const openSignup = useCallback(() => setActiveModal("signup"), []);
  const closeModal = useCallback(() => setActiveModal(null), []);

  const handleAuthSuccess = useCallback(({ user, token }) => {
    setAuthUser(user);
    setAuthToken(token);
    setActiveModal(null);
  }, []);

  const handleLogout = useCallback(() => {
    setAuthUser(null);
    setAuthToken("");
    setActiveModal(null);
  }, []);

  useEffect(() => {
    if (!authToken) return undefined;

    const controller = new AbortController();

    const verifySession = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
          signal: controller.signal,
        });

        if (response.ok) {
          const data = await response.json().catch(() => null);
          if (data?.user) {
            setAuthUser(data.user);
          }
          return;
        }

        if (response.status === 401) {
          handleAuthExpired();
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.log("Session verification failed:", error);
        }
      }
    };

    verifySession();

    return () => controller.abort();
  }, [authToken, handleAuthExpired]);

  useEffect(() => {
    const title = "Linkr | Spatial Link Studio";
    const description =
      "Linkr is a modern URL shortener studio with custom short codes, real-time click inspection, QR exports, and microservices architecture.";
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;

    document.title = title;

    const ensureMetaTag = (selector, attributes) => {
      let tag = document.head.querySelector(selector);
      if (!tag) {
        tag = document.createElement("meta");
        document.head.appendChild(tag);
      }
      Object.entries(attributes).forEach(([key, value]) => {
        tag.setAttribute(key, value);
      });
    };

    const ensureLinkTag = (selector, attributes) => {
      let tag = document.head.querySelector(selector);
      if (!tag) {
        tag = document.createElement("link");
        document.head.appendChild(tag);
      }
      Object.entries(attributes).forEach(([key, value]) => {
        tag.setAttribute(key, value);
      });
    };

    ensureMetaTag('meta[name="description"]', {
      name: "description",
      content: description,
    });
    ensureMetaTag('meta[property="og:title"]', {
      property: "og:title",
      content: title,
    });
    ensureMetaTag('meta[property="og:description"]', {
      property: "og:description",
      content: description,
    });
    ensureMetaTag('meta[property="og:url"]', {
      property: "og:url",
      content: canonicalUrl,
    });
    ensureLinkTag('link[rel="canonical"]', {
      rel: "canonical",
      href: canonicalUrl,
    });
  }, []);

  return (
    <HomePage
      activeModal={activeModal}
      isAuthenticated={isAuthenticated}
      authUser={authUser}
      authToken={authToken}
      onLoginClick={openLogin}
      onSignupClick={openSignup}
      onCloseModal={closeModal}
      onAuthSuccess={handleAuthSuccess}
      onLogout={handleLogout}
      onAuthExpired={handleAuthExpired}
    />
  );
}

export default App;
