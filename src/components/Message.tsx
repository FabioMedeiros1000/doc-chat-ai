import { User, Bot } from "lucide-react";
import { cn } from "@/lib/utils";

const resolvedDisplayTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const timeFormatter = new Intl.DateTimeFormat([], {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: resolvedDisplayTimezone,
});

export interface MessageData {
  id: string;
  role: "user" | "ai";
  content: string;
  timestamp: Date;
  isPending?: boolean;
}

interface MessageProps {
  message: MessageData;
}

export function Message({ message }: MessageProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn(
        "mt-3 flex gap-3 animate-fade-in",
        isUser ? "flex-row-reverse" : "flex-row",
      )}
    >
      <div
        className={cn(
          "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center",
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground",
        )}
      >
        {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
      </div>

      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-3",
          isUser
            ? "bg-user-message text-user-message-foreground rounded-br-md"
            : "bg-ai-message text-ai-message-foreground rounded-bl-md",
        )}
      >
        <p className="text-sm leading-relaxed whitespace-pre-wrap">
          {message.content}
        </p>
        <p
          className={cn(
            "text-xs mt-2 opacity-70",
            isUser ? "text-right" : "text-left",
          )}
        >
          {message.isPending
            ? "Enviando..."
            : timeFormatter.format(message.timestamp)}
        </p>
      </div>
    </div>
  );
}
