"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  GraduationCap,
  Layers,
  Moon,
  Sparkles,
  Sun,
  Activity,
  Library,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "./theme-provider";
import { studyeApi, type GatewayHealth } from "@/lib/api-client";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Thư viện", icon: Library },
  { href: "/flashcard", label: "Flashcard", icon: Layers },
  { href: "/quiz", label: "Trắc nghiệm", icon: Sparkles },
  { href: "/decks", label: "Quản lý bộ từ", icon: BookOpen },
];

export function Navbar() {
  const pathname = usePathname();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [health, setHealth] = React.useState<GatewayHealth | null>(null);

  React.useEffect(() => {
    let active = true;
    studyeApi
      .getHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const servicesOnline =
    health?.services.vocabulary.status === "healthy" &&
    health?.services.quiz.status === "healthy";

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold leading-none tracking-tight">StudyE</span>
              <span className="text-[11px] font-medium text-muted-foreground">
                VahizTech Learning
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge
            variant={servicesOnline ? "success" : "warning"}
            className="hidden sm:inline-flex font-mono text-[11px]"
            title={
              servicesOnline
                ? "Vocabulary Service (:4001) & Quiz Service (:4002) đều hoạt động"
                : "Đang kiểm tra kết nối microservice"
            }
          >
            <Activity className="h-3 w-3" />
            {servicesOnline ? "2/2 Services" : "Connecting..."}
          </Badge>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Chuyển đổi giao diện sáng/tối"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Mobile Navigation */}
      <div className="flex items-center justify-around border-t bg-card px-2 py-1.5 md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[11px] font-medium",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
