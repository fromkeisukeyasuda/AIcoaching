"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TALK_ENABLED } from "@/lib/features";

/* ── デザイントークン ── */
const C = {
  navy:   "#1B1A1F",   // アクティブな文字・アイコン
  accent: "#FF5A36",   // アクセント（ピンク）
  green:  "#13A86B",
  ink2:   "#55525C",
  ink3:   "#8A8691",
  border: "rgba(27,26,31,0.10)",
};

/* ── SVG アイコン ── */
function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  );
}
function ChatIcon({ active }: { active: boolean }) {
  return (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
  );
}
function ChartIcon({ active }: { active: boolean }) {
  return (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  );
}
function EssayIcon({ active }: { active: boolean }) {
  return (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9m-4-6l6 6h-6V3M8 13h8m-8 4h5" />
    </svg>
  );
}
function TranscriptIcon({ active }: { active: boolean }) {
  return <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 3h12v18H4V3h4m0 5h2m4 0h3M8 12h2m4 0h3m-9 4h2m4 0h3" /></svg>;
}
function UserIcon({ active }: { active: boolean }) {
  return (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  );
}
const NAV_ITEMS: { href: string; label: string; shortLabel?: string; Icon: (p: { active: boolean }) => React.JSX.Element; exact: boolean }[] = [
  { href: "/",         label: "ホーム",     Icon: HomeIcon,     exact: true  },
  { href: "/session",  label: "面接練習",   Icon: ChatIcon,     exact: false },
  ...(TALK_ENABLED ? [{ href: "/talk", label: "相談", Icon: ChatIcon, exact: false }] : []),
  { href: "/essay",    label: "論述練習",       Icon: EssayIcon,    exact: false },
  { href: "/transcript", label: "逐語録作成",    Icon: TranscriptIcon, exact: false },
  { href: "/history",  label: "評価結果",   Icon: ChartIcon,    exact: false },
  { href: "/mypage",   label: "マイページ", Icon: UserIcon,     exact: false },
];

export default function TopNav() {
  const path = usePathname();

  function isActive(href: string, exact: boolean) {
    return exact ? path === href : path.startsWith(href);
  }

  return (
    <>
    {/* 案A: 画面の一番上の、多色の帯 */}
    <div className="rm-bands" aria-hidden><i /><i /><i /><i /><i /></div>
    <nav
      className="topnav"
      style={{
        background: "#FFFFFF",
        height: 64,
        borderBottom: `1px solid ${C.border}`,
        display: "flex",
        alignItems: "stretch",
        padding: "0 32px",
        position: "sticky",
        top: 0,
        zIndex: 100,
        boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
        gap: 0,
      }}
    >
      {/* ロゴ */}
      <Link
        href="/"
        className="topnav-logo"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          textDecoration: "none",
          marginRight: 40,
          flexShrink: 0,
        }}
      >
        <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.1, whiteSpace: "nowrap" }}>
          <span className="en" style={{ color: C.navy, fontWeight: 800, fontSize: 20 }}>
            RoleMate<span aria-hidden style={{ display: "inline-block", width: 9, height: 9, borderRadius: 2, background: "var(--c1)", marginLeft: 3 }} />
          </span>
          <span style={{ color: C.ink3, fontWeight: 500, fontSize: 9.5, letterSpacing: "0.08em", marginTop: 3 }}>
            AI Roleplay Partner
          </span>
        </span>
      </Link>

      {/* ナビリンク（PC・タブレット。スマホでは下部タブバーに切り替え） */}
      <div className="topnav-links" style={{ display: "flex", alignItems: "stretch", gap: 0, flex: 1 }}>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`topnav-link${active ? " is-active" : ""}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "0 16px",
                textDecoration: "none",
                color: active ? C.navy : C.ink3,
                fontWeight: active ? 700 : 400,
                fontSize: 14,
                borderBottom: `3px solid ${active ? C.accent : "transparent"}`,
                transition: "all 0.15s",
                whiteSpace: "nowrap",
                position: "relative",
                top: 1,
              }}
            >
              <item.Icon active={active} />
              {item.label}
            </Link>
          );
        })}
      </div>

    </nav>

    {/* スマホ用 下部タブバー（CSSで768px以下のときだけ表示） */}
    <nav className="bottom-tabs" aria-label="メインメニュー">
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.href, item.exact);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`bottom-tab${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <item.Icon active={active} />
            <span>{item.shortLabel ?? item.label}</span>
          </Link>
        );
      })}
    </nav>
    </>
  );
}
