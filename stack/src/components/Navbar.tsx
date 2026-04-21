import { useAuth } from "@/lib/AuthContext";
import { languageOptions, type LanguageCode, useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Menu, Search } from "lucide-react";
import Link from "next/link";
import { type ChangeEvent, useEffect, useState } from "react";
import { toast } from "react-toastify";

// const User = {
//   _id: "1",
//   name: "Alice Johnson",
// };

const Navbar = ({ handleslidein }: any) => {
  const { user, Logout } = useAuth();
  const { language, setLanguage, t, requestLanguageOtp, verifyLanguageOtp } =
    useI18n();
  const [hasMounted, setHasMounted] = useState(false);
  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [otpValue, setOtpValue] = useState("");
  const [pendingLanguage, setPendingLanguage] = useState<LanguageCode | null>(
    null
  );
  const [pendingChannel, setPendingChannel] = useState<"email" | "mobile">(
    "mobile"
  );
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  useEffect(() => {
    setHasMounted(true);
  }, []);
  useEffect(() => {
    const preferred = user?.preferredLanguage;
    if (preferred && preferred !== language) {
      setLanguage(preferred);
    }
  }, [language, setLanguage, user?.preferredLanguage]);
  const handlelogout = () => {
    Logout();
  };
  const closeOtpDialog = () => {
    setOtpDialogOpen(false);
    setOtpValue("");
    setPendingLanguage(null);
    setPendingChannel("mobile");
    setVerifyingOtp(false);
  };
  const handleVerifyOtp = async () => {
    if (!pendingLanguage) return;
    const otp = otpValue.trim();
    if (!/^\d{6}$/.test(otp)) {
      toast.error("Please enter a valid 6-digit OTP");
      return;
    }
    try {
      setVerifyingOtp(true);
      await verifyLanguageOtp(pendingLanguage, otp);
      toast.success(`Language switched to ${pendingLanguage.toUpperCase()}`);
      closeOtpDialog();
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        "Could not verify OTP and switch language";
      toast.error(msg);
    } finally {
      setVerifyingOtp(false);
    }
  };
  const handleLanguageChange = async (e: ChangeEvent<HTMLSelectElement>) => {
    const targetLanguage = e.target.value as LanguageCode;
    if (targetLanguage === language) return;
    if (!user) {
      setLanguage(targetLanguage);
      return;
    }
    try {
      const otpData = await requestLanguageOtp(targetLanguage);
      setPendingLanguage(targetLanguage);
      setPendingChannel(otpData.channel);
      setOtpDialogOpen(true);
      const verifyMessage =
        targetLanguage === "fr" ? t("verifyFrenchByEmail") : t("verifyOthersByMobile");
      toast.info(verifyMessage);
      if (otpData.devOtp) {
        toast.info(`Dev OTP: ${otpData.devOtp}`);
      }
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        "Could not verify OTP and switch language";
      toast.error(msg);
    }
  };
  return (
    <div className=" top-0 z-50 w-full min-h-[53px] bg-white border-t-[3px] border-[#ef8236] shadow-[0_1px_5px_#00000033] flex items-center justify-center">
      <div className="w-[90%] max-w-[1440px] flex items-center justify-between mx-auto py-1">
        <button
          aria-label="Toggle sidebar"
          className="sm:block md:hidden p-2 rounded hover:bg-gray-100 transition"
          onClick={handleslidein}
        >
          <Menu className="w-5 h-5 text-gray-800" />
        </button>
        <div className="flex items-center gap-2 flex-grow">
          <Link href="/" className="px-3 py-1">
            <img src="/logo.png" alt="Logo" className="h-6 w-auto" />
          </Link>

          <div className="hidden sm:flex gap-1">
            {[
              { label: t("about"), href: "/" },
              { label: t("products"), href: "/" },
              { label: t("forTeams"), href: "/" },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="text-sm text-[#454545] font-medium px-4 py-2 rounded hover:bg-gray-200 transition"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <form className="hidden lg:block flex-grow relative px-3">
            <input
              type="text"
              placeholder={t("searchPlaceholder")}
              className="w-full max-w-[600px] pl-9 pr-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-orange-300"
            />
            <Search className="absolute left-4 top-2.5 h-4 w-4 text-gray-600" />
          </form>
        </div>
        <div className="flex items-center gap-2">
          <label className="hidden sm:flex items-center gap-2 text-xs text-gray-700">
            <span>{t("language")}:</span>
            <select
              value={language}
              onChange={handleLanguageChange}
              className="border border-gray-300 rounded px-2 py-1 text-xs bg-white"
            >
              {languageOptions.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
           {!hasMounted ? null : !user ? (
            <Link
              href="/auth"
              className="text-sm font-medium text-[#454545] bg-[#e7f8fe] hover:bg-[#d3e4eb] border border-blue-500 px-4 py-1.5 rounded transition"
            >
              {t("login")}
            </Link>
          ) : (
            <>
              <Link
                href={`/users/${user._id}`}
                className="flex items-center gap-2 rounded-full pl-2 pr-1 py-1 hover:bg-gray-100 transition"
                title="Your profile and reward points"
              >
                <span className="inline-flex items-baseline gap-0.5 text-xs sm:text-sm tabular-nums max-w-[4.5rem] sm:max-w-none truncate">
                  <span className="font-bold text-[#0a0a0a]">
                    {user.points ?? 0}
                  </span>
                  <span className="text-[10px] sm:text-xs font-medium text-gray-500 shrink-0">
                    pts
                  </span>
                </span>
                <span className="flex items-center justify-center bg-orange-600 text-white text-sm font-semibold w-9 h-9 rounded-full shrink-0">
                  {user.name?.charAt(0).toUpperCase()}
                </span>
              </Link>

              <button
                onClick={handlelogout}
                className="text-sm font-medium text-[#454545] bg-[#e7f8fe] hover:bg-[#d3e4eb] border border-blue-500 px-4 py-1.5 rounded transition"
              >
                {t("logout")}
              </button>
            </>
          )}
        </div>
      </div>
      <Dialog
        open={otpDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            closeOtpDialog();
            return;
          }
          setOtpDialogOpen(true);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Verify OTP</DialogTitle>
            <DialogDescription>
              {pendingChannel === "email"
                ? "Enter the OTP sent to your email to switch to French."
                : "Enter the OTP sent to your mobile number to switch language."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Input
              value={otpValue}
              maxLength={6}
              inputMode="numeric"
              placeholder={t("otpPrompt")}
              onChange={(event) =>
                setOtpValue(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
            />
            <p className="text-xs text-gray-500">OTP must be 6 digits.</p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeOtpDialog}
              disabled={verifyingOtp}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-blue-600 hover:bg-blue-700"
              onClick={handleVerifyOtp}
              disabled={verifyingOtp}
            >
              {verifyingOtp ? "Verifying..." : "Verify and switch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Navbar;
