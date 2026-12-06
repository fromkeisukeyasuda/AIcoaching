"use client";

import { Message } from "@/types";

interface ChatMessageProps {
  message: Message;
  clientName: string;
  heartKey?: number;   // 心に響いたとき、この発言の横に、ハートを出す（スマホ）。数字が変わるたびに、動きなおす
}

export default function ChatMessage({ message, clientName, heartKey }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      <div
        className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${
          isUser
            ? "bg-[#1B1A1F] text-[#F7F4EE]"
            : "bg-[#FFFFFF] text-white/75 shadow-sm"
        }`}
      >
        {isUser ? "私" : clientName.charAt(0)}
      </div>

      <div
        className={`max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser
            ? "bg-[#1B1A1F] text-[#F7F4EE] rounded-tr-sm shadow-sm"
            : "bg-[#FFFFFF] text-white/90 border border-white/10 rounded-tl-sm shadow-sm"
        }`}
      >
        {message.content}
      </div>
      {/* スマホ: 心に響いたとき、発言の枠の横に、脈打つハートを出す（PCは、相談者の胸に出る） */}
      {heartKey !== undefined && !isUser && (
        <svg key={heartKey} aria-hidden viewBox="0 0 32 29" className="rm-heart-side self-center md:hidden">
          <path d="M16 28.5C14.7 27.4 1 17.2 1 8.7 1 4.4 4.3 1.2 8.3 1.2c3 0 5.7 1.7 7.7 4.4 2-2.7 4.7-4.4 7.7-4.4 4 0 7.3 3.2 7.3 7.5C31 17.2 17.3 27.4 16 28.5z" fill="#FF3B5C" stroke="#FFFFFF" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}
