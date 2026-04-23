import Navbar from "@/components/Navbar";
import RightSideBar from "@/components/RightSideBar";
import Sidebar from "@/components/Sidebar";
import React, { ReactNode, useEffect, useState } from "react";
import { UAParser } from "ua-parser-js";
import { Clock, Lock, ShieldAlert } from "lucide-react";
interface MainlayoutProps {
  children: ReactNode;
}
const Mainlayout = ({ children }: MainlayoutProps) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    const parser = new UAParser();
    const result = parser.getResult();
    const deviceType = result.device.type;
    const isMobile = deviceType === "mobile" || deviceType === "tablet";

    if (isMobile) {
      const now = new Date();
      const hour = now.getHours();
      // Access allowed only between 10:00 AM and 1:00 PM (13:00)
      if (hour < 10 || hour >= 13) {
        setAccessDenied(true);
      }
    }

    if (window.innerWidth <= 768) {
      setSidebarOpen(false);
    }
  }, []);
  const handleslidein = () => {
    if (window.innerWidth <= 768) {
      setSidebarOpen((state) => !state);
    }
  };

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6 text-center">
        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 shadow-2xl border border-slate-700 animate-in fade-in zoom-in duration-500">
          <div className="w-20 h-20 bg-orange-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <Lock className="w-10 h-10 text-orange-500" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-4">Access Denied</h1>
          <p className="text-slate-400 mb-8 leading-relaxed">
            Mobile access is restricted to a specific window for security and optimization.
          </p>
          <div className="bg-slate-900/50 rounded-xl p-4 mb-8 border border-slate-700/50">
            <div className="flex items-center justify-center gap-3 text-orange-400 font-semibold mb-1">
              <Clock className="w-5 h-5" />
              <span>Available Window</span>
            </div>
            <div className="text-white text-lg">10:00 AM — 01:00 PM</div>
          </div>
          <div className="flex items-center justify-center gap-2 text-slate-500 text-sm">
            <ShieldAlert className="w-4 h-4" />
            <span>Desktop users have 24/7 access</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#f8f9fa] text-[#3a3a3a] min-h-screen">
      <Navbar handleslidein={handleslidein} />
      <div className="flex max-w-full py-1">
        <Sidebar isopen={sidebarOpen} />
        <main className="flex-1 min-w-0 p-4 lg:p-6 bg-white">{children}</main>
        <div className="hidden lg:block border-1 borde-gray-200">
          <RightSideBar />
        </div>
      </div>
    </div>
  );
};

export default Mainlayout;
