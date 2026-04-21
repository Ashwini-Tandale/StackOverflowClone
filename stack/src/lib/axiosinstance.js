import axios from "axios";

const axiosInstance = axios.create({
  // In Next.js, client-side env vars must be prefixed with NEXT_PUBLIC_
  baseURL:
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.BACKEND_URL ||
    "http://localhost:5000",
  headers: {
    "Content-Type": "application/json",
  },
});
axiosInstance.interceptors.request.use((req) => {
  if (typeof window !== "undefined") {
    const user = localStorage.getItem("user");
    if (user) {
      try {
        const token = JSON.parse(user).token;
        if (token) {
          req.headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        localStorage.removeItem("user");
        window.dispatchEvent(new CustomEvent("auth:session-invalid"));
      }
    }
  }
  return req;
});

const sessionAuthMessages = new Set([
  "Invalid token",
  "Token expired",
  "Token missing",
  "Authorization header missing",
]);

axiosInstance.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.message;
    if (
      typeof window !== "undefined" &&
      status === 401 &&
      typeof message === "string" &&
      sessionAuthMessages.has(message)
    ) {
      localStorage.removeItem("user");
      window.dispatchEvent(new CustomEvent("auth:session-invalid"));
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
