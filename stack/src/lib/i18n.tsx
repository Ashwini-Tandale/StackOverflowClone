import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import axiosInstance from "@/lib/axiosinstance";

export type LanguageCode = "en" | "es" | "hi" | "pt" | "zh" | "fr";

type Dictionary = Record<string, string>;
type Dictionaries = Record<LanguageCode, Dictionary>;

const dictionaries: Dictionaries = {
  en: {
    about: "About",
    products: "Products",
    forTeams: "For Teams",
    searchPlaceholder: "Search...",
    login: "Log in",
    logout: "Log out",
    language: "Language",
    verifyFrenchByEmail: "French needs email OTP verification.",
    verifyOthersByMobile: "This language needs mobile OTP verification.",
    otpPrompt: "Enter the 6-digit OTP",
  },
  es: {
    about: "Acerca de",
    products: "Productos",
    forTeams: "Para equipos",
    searchPlaceholder: "Buscar...",
    login: "Iniciar sesion",
    logout: "Cerrar sesion",
    language: "Idioma",
    verifyFrenchByEmail: "El frances necesita verificacion OTP por correo.",
    verifyOthersByMobile: "Este idioma necesita verificacion OTP por movil.",
    otpPrompt: "Ingresa el OTP de 6 digitos",
  },
  hi: {
    about: "About",
    products: "Products",
    forTeams: "For Teams",
    searchPlaceholder: "Search...",
    login: "Log in",
    logout: "Log out",
    language: "Language",
    verifyFrenchByEmail: "French ke liye email OTP verification chahiye.",
    verifyOthersByMobile: "Is language ke liye mobile OTP verification chahiye.",
    otpPrompt: "6-digit OTP darj karein",
  },
  pt: {
    about: "Sobre",
    products: "Produtos",
    forTeams: "Para equipes",
    searchPlaceholder: "Pesquisar...",
    login: "Entrar",
    logout: "Sair",
    language: "Idioma",
    verifyFrenchByEmail: "Frances exige verificacao por OTP no email.",
    verifyOthersByMobile: "Este idioma exige verificacao por OTP no celular.",
    otpPrompt: "Digite o OTP de 6 digitos",
  },
  zh: {
    about: "About",
    products: "Products",
    forTeams: "For Teams",
    searchPlaceholder: "Search...",
    login: "Log in",
    logout: "Log out",
    language: "Language",
    verifyFrenchByEmail: "French requires email OTP verification.",
    verifyOthersByMobile: "This language requires mobile OTP verification.",
    otpPrompt: "Enter 6-digit OTP",
  },
  fr: {
    about: "A propos",
    products: "Produits",
    forTeams: "Pour les equipes",
    searchPlaceholder: "Rechercher...",
    login: "Se connecter",
    logout: "Se deconnecter",
    language: "Langue",
    verifyFrenchByEmail: "Le francais demande une verification OTP par email.",
    verifyOthersByMobile: "Cette langue demande une verification OTP par mobile.",
    otpPrompt: "Entrez le code OTP a 6 chiffres",
  },
};

type I18nContextValue = {
  language: LanguageCode;
  setLanguage: (language: LanguageCode) => void;
  t: (key: string) => string;
  requestLanguageOtp: (language: LanguageCode) => Promise<{ channel: "email" | "mobile"; devOtp?: string }>;
  verifyLanguageOtp: (language: LanguageCode, otp: string) => Promise<void>;
};

const I18nContext = createContext<I18nContextValue | null>(null);
const STORAGE_KEY = "preferred_language";

const isLanguageCode = (value: string): value is LanguageCode =>
  ["en", "es", "hi", "pt", "zh", "fr"].includes(value);

export const I18nProvider = ({ children }: { children: React.ReactNode }) => {
  const [language, setLanguageState] = useState<LanguageCode>("en");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && isLanguageCode(saved)) {
      setLanguageState(saved);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, language);
    }
  }, [language]);

  const setLanguage = (next: LanguageCode) => {
    setLanguageState(next);
  };

  const t = (key: string) => dictionaries[language]?.[key] ?? dictionaries.en[key] ?? key;

  const requestLanguageOtp = async (targetLanguage: LanguageCode) => {
    const res = await axiosInstance.post("/user/language/request-otp", {
      language: targetLanguage,
    });
    return {
      channel: res.data?.data?.channel,
      devOtp: res.data?.data?.devOtp,
    };
  };

  const verifyLanguageOtp = async (targetLanguage: LanguageCode, otp: string) => {
    await axiosInstance.post("/user/language/verify-otp", {
      language: targetLanguage,
      otp,
    });
    setLanguage(targetLanguage);
  };

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      requestLanguageOtp,
      verifyLanguageOtp,
    }),
    [language]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = () => {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
};

export const languageOptions: Array<{ code: LanguageCode; label: string }> = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "hi", label: "Hindi" },
  { code: "pt", label: "Portuguese" },
  { code: "zh", label: "Chinese" },
  { code: "fr", label: "French" },
];
