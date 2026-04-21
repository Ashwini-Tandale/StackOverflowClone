import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import axiosInstance from "@/lib/axiosinstance";
import { generateLetterOnlyPassword } from "@/lib/passwordGenerator";
import { useRouter } from "next/router";
import React, { useState } from "react";
import { toast } from "react-toastify";

type IdentifierMode = "email" | "phone";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [mode, setMode] = useState<IdentifierMode>("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const [requesting, setRequesting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload =
      mode === "email"
        ? { email: email.trim(), phone: "" }
        : { email: "", phone: phone.trim() };
    if (mode === "email" && !payload.email) {
      toast.error("Enter your email");
      return;
    }
    if (mode === "phone" && !payload.phone) {
      toast.error("Enter your phone number");
      return;
    }
    setRequesting(true);
    try {
      const res = await axiosInstance.post("/user/forgot-password", {
        email: mode === "email" ? payload.email : undefined,
        phone: mode === "phone" ? payload.phone : undefined,
      });
      toast.success(res.data.message || "Reset code sent");
      if (res.data.resetToken) {
        setResetToken(res.data.resetToken);
      }
      setStep(2);
    } catch (err: any) {
      const status = err.response?.status;
      const msg =
        err.response?.data?.message ||
        err.response?.data ||
        "Could not start reset";
      if (status === 429) {
        toast.warning(
          typeof msg === "string"
            ? msg
            : "You can only request a password reset once per day. Please try again tomorrow."
        );
      } else {
        toast.error(typeof msg === "string" ? msg : "Request failed");
      }
    } finally {
      setRequesting(false);
    }
  };

  const applyGeneratedPassword = () => {
    const pwd = generateLetterOnlyPassword(14);
    setNewPassword(pwd);
    setConfirmPassword(pwd);
    toast.info("Generated a new password (letters only).");
  };

  const completeReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetToken.trim()) {
      toast.error("Reset code is required");
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setSubmitting(true);
    try {
      const res = await axiosInstance.post("/user/reset-password", {
        token: resetToken.trim(),
        newPassword,
      });
      toast.success(res.data.message || "Password updated");
      router.push("/auth");
    } catch (err: any) {
      const msg = err.response?.data?.message || "Reset failed";
      toast.error(typeof msg === "string" ? msg : "Reset failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6 lg:mb-8">
          <Link href="/" className="flex items-center justify-center mb-4">
            <div className="w-6 h-6 lg:w-8 lg:h-8 bg-orange-500 rounded mr-2 flex items-center justify-center">
              <div className="w-4 h-4 lg:w-6 lg:h-6 bg-white rounded-sm flex items-center justify-center">
                <div className="w-3 h-3 lg:w-4 lg:h-4 bg-orange-500 rounded-sm"></div>
              </div>
            </div>
            <span className="text-lg lg:text-xl font-bold text-gray-800">
              stack<span className="font-normal">overflow</span>
            </span>
          </Link>
        </div>

        {step === 1 ? (
          <form onSubmit={requestReset}>
            <Card>
              <CardHeader className="space-y-1 text-center">
                <CardTitle className="text-xl lg:text-2xl">
                  Reset your password
                </CardTitle>
                <CardDescription>
                  Enter the email or phone number on your account. You can
                  request a reset once per day.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2 justify-center text-sm">
                  <Button
                    type="button"
                    variant={mode === "email" ? "default" : "outline"}
                    className={
                      mode === "email"
                        ? "bg-blue-600 hover:bg-blue-700"
                        : "bg-transparent"
                    }
                    onClick={() => setMode("email")}
                  >
                    Email
                  </Button>
                  <Button
                    type="button"
                    variant={mode === "phone" ? "default" : "outline"}
                    className={
                      mode === "phone"
                        ? "bg-blue-600 hover:bg-blue-700"
                        : "bg-transparent"
                    }
                    onClick={() => setMode("phone")}
                  >
                    Phone
                  </Button>
                </div>

                {mode === "email" ? (
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm">
                      Email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="m@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-sm">
                      Phone number
                    </Label>
                    <Input
                      id="phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="Digits only or formatted"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-sm"
                  disabled={requesting}
                >
                  {requesting ? "Sending…" : "Send reset code"}
                </Button>
                <div className="text-center text-sm">
                  <Link href="/auth" className="text-blue-600 hover:underline">
                    Back to log in
                  </Link>
                </div>
              </CardContent>
            </Card>
          </form>
        ) : (
          <form onSubmit={completeReset}>
            <Card>
              <CardHeader className="space-y-1 text-center">
                <CardTitle className="text-xl lg:text-2xl">
                  Choose a new password
                </CardTitle>
                <CardDescription>
                  Paste the reset code you received, then set a new password.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="resetToken" className="text-sm">
                    Reset code
                  </Label>
                  <Input
                    id="resetToken"
                    autoComplete="off"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="newPassword" className="text-sm">
                      New password
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-xs h-8 shrink-0"
                      onClick={applyGeneratedPassword}
                    >
                      Generate password
                    </Button>
                  </div>
                  <Input
                    id="newPassword"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <p className="text-xs text-gray-600">
                    Generator uses only uppercase and lowercase letters (no
                    numbers or special characters).
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="text-sm">
                    Confirm password
                  </Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-sm"
                  disabled={submitting}
                >
                  {submitting ? "Updating…" : "Update password"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full text-sm"
                  onClick={() => {
                    setStep(1);
                    setResetToken("");
                    setNewPassword("");
                    setConfirmPassword("");
                  }}
                >
                  Start over
                </Button>
              </CardContent>
            </Card>
          </form>
        )}
      </div>
    </div>
  );
}
