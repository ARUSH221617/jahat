import type { UseChatHelpers } from "@ai-sdk/react";
import equal from "fast-deep-equal";
import { memo } from "react";
import type { UIArtifact } from "@/hooks/use-artifact";

type ArtifactMessagesProps = {
  chatId: string;
  status: UseChatHelpers<any>["status"];
  votes: any[] | undefined;
  messages: any[];
  setMessages: UseChatHelpers<any>["setMessages"];
  regenerate: UseChatHelpers<any>["regenerate"];
  isReadonly: boolean;
  artifactStatus: UIArtifact["status"];
};

function PureArtifactMessages({
  chatId,
  status,
  messages,
}: ArtifactMessagesProps) {
  return (
    <div className="flex h-full flex-col items-center gap-4 overflow-y-scroll px-4 pt-20 w-full">
      {messages.map((m) => (
        <div key={m.id} className="w-full max-w-xl p-3 rounded-lg bg-card border text-sm">
          <div className="font-semibold text-xs mb-1 text-muted-foreground">{m.role}:</div>
          <div>{m.content}</div>
        </div>
      ))}
    </div>
  );
}

function areEqual(
  prevProps: ArtifactMessagesProps,
  nextProps: ArtifactMessagesProps
) {
  if (
    prevProps.artifactStatus === "streaming" &&
    nextProps.artifactStatus === "streaming"
  ) {
    return true;
  }

  if (prevProps.status !== nextProps.status) {
    return false;
  }
  if (prevProps.messages.length !== nextProps.messages.length) {
    return false;
  }

  return true;
}

export const ArtifactMessages = memo(PureArtifactMessages, areEqual);
