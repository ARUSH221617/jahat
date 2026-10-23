import { z } from "zod";

const textPartSchema = z
  .object({
    type: z.enum(["text"]),
    text: z.string().min(1).max(50000),
  })
  .passthrough();

const filePartSchema = z
  .object({
    type: z.enum(["file"]),
    mediaType: z.string().optional(),
    name: z.string().min(1).max(255),
    url: z.string(),
  })
  .passthrough();

const partSchema = z.union([textPartSchema, filePartSchema]);

export const postRequestBodySchema = z.object({
  id: z.string().uuid(),
  message: z.object({
    id: z.string().uuid(),
    role: z.enum(["user"]),
    parts: z.array(partSchema),
  }),
  selectedChatModel: z.string().min(1),
  selectedVisibilityType: z.enum(["public", "private"]),
});

export type PostRequestBody = z.infer<typeof postRequestBodySchema>;
