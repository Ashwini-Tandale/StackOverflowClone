import { useState, useEffect } from "react";
import { createContext } from "react";
import axiosInstance from "./axiosinstance";
import { fetchMe } from "./rewardApi";
import { toast } from "react-toastify";
import { useContext } from "react";
const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("user");
      return stored ? JSON.parse(stored) : null;
    }
    return null;
  });
  const [loading, setloading] = useState(false);
  const [error, seterror] = useState(null);

  const refreshSession = async () => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("user");
    if (!raw) return;
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    const token = parsed?.token;
    if (!token) return;
    try {
      const me = await fetchMe();
      const session = { ...me, token };
      localStorage.setItem("user", JSON.stringify(session));
      setUser(session);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    const onSessionInvalid = () => {
      setUser(null);
    };
    window.addEventListener("auth:session-invalid", onSessionInvalid);
    return () =>
      window.removeEventListener("auth:session-invalid", onSessionInvalid);
  }, []);

  useEffect(() => {
    refreshSession();
  }, []);

  const Signup = async ({ name, email, password, phone }) => {
    setloading(true);
    seterror(null);
    try {
      const body = { name, email, password };
      if (phone != null && String(phone).trim() !== "") {
        body.phone = String(phone).trim();
      }
      const res = await axiosInstance.post("/user/signup", body);
      const { data, token } = res.data;
      const session = { ...data, token };
      localStorage.setItem("user", JSON.stringify(session));
      setUser(session);
      await refreshSession();
      toast.success("Signup Successful");
    } catch (error) {
      const msg = error.response?.data.message || "Signup failed";
      seterror(msg);
      toast.error(msg);
    } finally {
      setloading(false);
    }
  };
  const Login = async ({ email, password }) => {
    setloading(true);
    seterror(null);
    try {
      const res = await axiosInstance.post("/user/login", {
        email,
        password,
      });
      if (res.data.otpRequired) {
        return res.data;
      }
      const { data, token } = res.data;
      const session = { ...data, token };
      localStorage.setItem("user", JSON.stringify(session));
      setUser(session);
      await refreshSession();
      toast.success("Login Successful");
      return res.data;
    } catch (error) {
      const msg = error.response?.data.message || "Login failed";
      seterror(msg);
      toast.error(msg);
      throw error;
    } finally {
      setloading(false);
    }
  };
  const VerifyLoginOtp = async ({ email, otp }) => {
    setloading(true);
    try {
      const res = await axiosInstance.post("/user/verify-login-otp", { email, otp });
      const { data, token } = res.data;
      const session = { ...data, token };
      localStorage.setItem("user", JSON.stringify(session));
      setUser(session);
      await refreshSession();
      toast.success("Login Successful");
      return res.data;
    } catch (error) {
      const msg = error.response?.data.message || "Verification failed";
      toast.error(msg);
      throw error;
    } finally {
      setloading(false);
    }
  };
  const ResendLoginOtp = async (email) => {
    try {
      const res = await axiosInstance.post("/user/resend-login-otp", { email });
      if (res.data.devOtp) return res.data;
      toast.success("OTP resent successfully");
      return res.data;
    } catch (error) {
      const msg = error.response?.data.message || "Resend failed";
      toast.error(msg);
      throw error;
    }
  };

  const Logout = () => {
    setUser(null);
    localStorage.removeItem("user");
    toast.info("Logged out");
  };
  return (
    <AuthContext.Provider
      value={{ user, Signup, Login, VerifyLoginOtp, ResendLoginOtp, Logout, refreshSession, loading, error }}
    >
      {children}
    </AuthContext.Provider>
  );
};
export const useAuth = () => useContext(AuthContext);
