import React from "react";
import { Link } from "react-router-dom";
import HapstrLogo from "@/components/brand/HapstrLogo";

export default function AuthLayout({ icon: Icon, title, subtitle, footer, children, light = false, tone = null }) {
  const buyer = tone === 'buyer';
  const realtor = tone === 'realtor';
  const themed = light || buyer || realtor;
  const wash = buyer || realtor;
  const pageClass = wash
    ? "workspace-light relative min-h-screen overflow-hidden"
    : light
      ? "workspace-light min-h-screen flex items-center justify-center bg-[#F5F5F7] px-4 py-10 text-slate-900"
      : "min-h-screen flex items-center justify-center bg-background px-4";
  const cardClass = `rounded-2xl border p-8 transition-[background-color,border-color,box-shadow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
    realtor
      ? "border-[#2C2C36] bg-[#F7F4EF] shadow-[0_24px_60px_rgba(0,0,0,0.28)]"
      : buyer
        ? "border-[#E6DDD2] bg-white shadow-[0_18px_50px_rgba(26,26,46,0.06)]"
        : light
          ? "border-slate-200/80 bg-white shadow-sm"
          : "border-border bg-card shadow-sm"
  }`;

  return (
    <div className={pageClass}>
      {wash && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className={`absolute inset-0 bg-[#F6F1EA] transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${buyer ? "opacity-100" : "opacity-0"}`} />
          <div className={`absolute inset-0 bg-[#14141C] transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${realtor ? "opacity-100" : "opacity-0"}`} />
        </div>
      )}
      <div className={wash ? "relative flex min-h-screen items-center justify-center px-4 py-10" : "w-full max-w-md"}>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          {themed ? (
            <div className="relative mb-5 flex h-[34px] items-center justify-center">
              <div className={`absolute transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${realtor ? "pointer-events-none opacity-0" : "opacity-100"}`}>
                <HapstrLogo to="/buyer-open-house" height={34} variant="ink" />
              </div>
              <div className={`absolute transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${realtor ? "opacity-100" : "pointer-events-none opacity-0"}`}>
                <HapstrLogo to="/buyer-open-house" height={34} variant="white" />
              </div>
            </div>
          ) : (
            <Link
              to="/"
              aria-label="Back to home"
              className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary mb-4 hover:opacity-90 transition-opacity"
            >
              <Icon className="w-7 h-7 text-primary-foreground" aria-hidden="true" />
            </Link>
          )}
          <div key={tone || "plain"} className={wash ? "animate-in fade-in slide-in-from-bottom-2 duration-700" : undefined}>
          <h1 className={`transition-colors duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            realtor
              ? "text-3xl font-semibold tracking-tight text-[#F6F1EA]"
              : themed
                ? "text-3xl font-semibold tracking-tight text-[#1A1A2E]"
                : "text-3xl font-bold tracking-tight text-foreground"
          }`}>{title}</h1>
          {subtitle && (
            <p className={`transition-colors duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              realtor
                ? "mt-2 text-sm leading-relaxed text-[#C8C2B8]"
                : themed
                  ? "mt-2 text-sm leading-relaxed text-[#6F6A63]"
                  : "text-muted-foreground mt-2"
            }`}>
              {subtitle}
            </p>
          )}
          </div>
        </div>
        <div className={`${cardClass} text-[#1A1A2E]`}>
          {children}
        </div>
        {footer && (
          <p className={`text-center text-sm transition-colors duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            realtor
              ? "mt-6 text-[#C8C2B8]"
              : themed
                ? "mt-6 text-[#6F6A63]"
                : "mt-6 text-muted-foreground"
          }`}>{footer}</p>
        )}
      </div>
      </div>
    </div>
  );
}
