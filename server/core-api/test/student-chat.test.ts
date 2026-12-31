import { it } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { prisma } from "../src/database/index.js";
import { chatRoutes } from "../src/modules/chat/chat.routes.js";

it("private message reads and writes require membership", async (t) => {
  function stub<T extends object, K extends keyof T>(
    target: T,
    key: K,
    impl: () => Promise<unknown>,
  ) {
    const original = target[key];
    const fn = t.mock.fn(impl);
    target[key] = fn as unknown as T[K];
    t.after(() => {
      target[key] = original;
    });
    return fn;
  }
  const app = Fastify();
  const old = process.env.INTERNAL_SERVICE_KEY;
  process.env.INTERNAL_SERVICE_KEY = "test-student-key";
  t.after(async () => {
    await app.close();
    if (old === undefined) delete process.env.INTERNAL_SERVICE_KEY;
    else process.env.INTERNAL_SERVICE_KEY = old;
  });
  stub(prisma.user, "findUnique", async () => ({ id: "alice", role: "USER" }));
  const room = {
    id: "room",
    title: "support",
    userId: "bob",
    visibility: "private",
    lastContext: { targetUserId: "carol" },
  };
  stub(prisma.chat, "findUnique", async () => room);
  const reads = stub(prisma.message, "findMany", async () => []);
  const writes = stub(prisma.message, "create", async () => ({
    id: "m",
    createdAt: new Date(),
  }));
  await app.register(chatRoutes);
  const headers = {
    "x-internal-service-key": "test-student-key",
    "x-user-id": "alice",
  };
  const url = "/rooms/room/messages";
  const read = () => app.inject({ method: "GET", url, headers });
  const write = () =>
    app.inject({ method: "POST", url, headers, payload: { content: "hello" } });
  assert.equal((await read()).statusCode, 404);
  assert.equal((await write()).statusCode, 404);
  assert.equal(reads.mock.callCount(), 0);
  assert.equal(writes.mock.callCount(), 0);
  room.lastContext.targetUserId = "alice";
  assert.equal((await read()).statusCode, 200);
  assert.equal((await write()).statusCode, 201);
  room.visibility = "deleted";
  assert.equal((await read()).statusCode, 404);
});
