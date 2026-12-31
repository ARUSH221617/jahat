CREATE TABLE "ChatReadState" (
  "chatId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "readThrough" TIMESTAMP(3) NOT NULL,
  "messageId" TEXT NOT NULL,
  CONSTRAINT "ChatReadState_pkey" PRIMARY KEY ("chatId", "userId"),
  CONSTRAINT "ChatReadState_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "Chat"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ChatReadState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ChatReadState_userId_idx" ON "ChatReadState"("userId");
CREATE INDEX "Message_chatId_createdAt_id_idx" ON "Message"("chatId", "createdAt", "id");
