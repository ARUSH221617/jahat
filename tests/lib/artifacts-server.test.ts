import { createDocumentHandler } from "@/lib/artifacts/server";
import { saveDocument } from "@/lib/db/queries";
import type { Session } from "next-auth";
import type { Document } from "@prisma/client";

jest.mock("@/lib/db/queries", () => ({
  saveDocument: jest.fn(),
}));

describe("createDocumentHandler", () => {
  const mockSaveDocument = saveDocument as jest.MockedFunction<typeof saveDocument>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns a handler with the specified artifact kind", () => {
    const config = {
      kind: "text" as const,
      onCreateDocument: jest.fn().mockResolvedValue("created content"),
      onUpdateDocument: jest.fn().mockResolvedValue("updated content"),
    };

    const handler = createDocumentHandler(config);

    expect(handler.kind).toBe("text");
    expect(typeof handler.onCreateDocument).toBe("function");
    expect(typeof handler.onUpdateDocument).toBe("function");
  });

  describe("onCreateDocument", () => {
    it("calls config.onCreateDocument and saves document when session user exists", async () => {
      const mockConfigOnCreate = jest.fn().mockResolvedValue("draft document content");
      const handler = createDocumentHandler({
        kind: "text" as const,
        onCreateDocument: mockConfigOnCreate,
        onUpdateDocument: jest.fn(),
      });

      const mockSession = {
        user: { id: "user-123", email: "user@example.com" },
      } as Session;
      const mockDataStream = {} as any;

      const args = {
        id: "doc-1",
        title: "Test Document",
        dataStream: mockDataStream,
        session: mockSession,
      };

      await handler.onCreateDocument(args);

      expect(mockConfigOnCreate).toHaveBeenCalledWith({
        id: "doc-1",
        title: "Test Document",
        dataStream: mockDataStream,
        session: mockSession,
      });

      expect(mockSaveDocument).toHaveBeenCalledWith({
        id: "doc-1",
        title: "Test Document",
        content: "draft document content",
        kind: "text",
        userId: "user-123",
      });
    });

    it("calls config.onCreateDocument but does not save document when session or user id is missing", async () => {
      const mockConfigOnCreate = jest.fn().mockResolvedValue("draft document content");
      const handler = createDocumentHandler({
        kind: "code" as const,
        onCreateDocument: mockConfigOnCreate,
        onUpdateDocument: jest.fn(),
      });

      const mockDataStream = {} as any;

      const argsWithoutSession = {
        id: "doc-2",
        title: "Anonymous Document",
        dataStream: mockDataStream,
        session: {} as Session,
      };

      await handler.onCreateDocument(argsWithoutSession);

      expect(mockConfigOnCreate).toHaveBeenCalledWith(argsWithoutSession);
      expect(mockSaveDocument).not.toHaveBeenCalled();
    });
  });

  describe("onUpdateDocument", () => {
    it("calls config.onUpdateDocument and saves document when session user exists", async () => {
      const mockConfigOnUpdate = jest.fn().mockResolvedValue("updated draft content");
      const handler = createDocumentHandler({
        kind: "sheet" as const,
        onCreateDocument: jest.fn(),
        onUpdateDocument: mockConfigOnUpdate,
      });

      const mockSession = {
        user: { id: "user-456" },
      } as Session;
      const mockDataStream = {} as any;

      const mockDocument: Document = {
        id: "doc-3",
        title: "Sheet Document",
        kind: "sheet",
        content: "old content",
        userId: "user-456",
        createdAt: new Date(),
      };

      const args = {
        document: mockDocument,
        description: "Add columns",
        dataStream: mockDataStream,
        session: mockSession,
      };

      await handler.onUpdateDocument(args);

      expect(mockConfigOnUpdate).toHaveBeenCalledWith({
        document: mockDocument,
        description: "Add columns",
        dataStream: mockDataStream,
        session: mockSession,
      });

      expect(mockSaveDocument).toHaveBeenCalledWith({
        id: "doc-3",
        title: "Sheet Document",
        content: "updated draft content",
        kind: "sheet",
        userId: "user-456",
      });
    });

    it("calls config.onUpdateDocument but does not save document when session or user id is missing", async () => {
      const mockConfigOnUpdate = jest.fn().mockResolvedValue("updated content");
      const handler = createDocumentHandler({
        kind: "text" as const,
        onCreateDocument: jest.fn(),
        onUpdateDocument: mockConfigOnUpdate,
      });

      const mockDocument: Document = {
        id: "doc-4",
        title: "No User Document",
        kind: "text",
        content: "initial content",
        userId: "user-789",
        createdAt: new Date(),
      };

      const args = {
        document: mockDocument,
        description: "Update text",
        dataStream: {} as any,
        session: { user: undefined } as unknown as Session,
      };

      await handler.onUpdateDocument(args);

      expect(mockConfigOnUpdate).toHaveBeenCalledWith(args);
      expect(mockSaveDocument).not.toHaveBeenCalled();
    });
  });
});
