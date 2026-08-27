import { getMyProvider } from "@/lib/ai/providers";
import { generateText } from "ai";
import { saveChat, saveMessages } from "@/lib/db/queries";
import { generateUUID } from "@/lib/utils";
import { getAiOutputLanguageInfo } from "@/lib/planner";

export async function POST(req: Request) {
  const userRole = (req.headers.get("x-user-role") || "").toUpperCase();
  const userId = req.headers.get("x-user-id") || "unknown";

  if (userRole !== "ADMIN" && userRole !== "SUPER_WRITER" && userRole !== "WRITER") {
    return Response.json({ error: "Unauthorized: Staff access required" }, { status: 401 });
  }

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const {
    type,
    formTitle,
    fields,
    prompt,
    currentValues,
    fieldName,
    fieldLabel,
    fieldType,
  } = body;

  try {
    const provider = await getMyProvider();
    const model = provider.languageModel("agent");
    const langInfo = await getAiOutputLanguageInfo();

    if (type === "form") {
      if (!fields || !Array.isArray(fields)) {
        return Response.json({ error: "fields parameter must be an array" }, { status: 400 });
      }

      const systemPrompt = `You are an expert content creator and data entry assistant.
Generate content for a form of type '${formTitle}'.
The user prompt is: "${prompt}".
Here are the fields to fill and their specifications (represented as a JSON array of FieldDefinition):
${JSON.stringify(fields, null, 2)}

Here are the current values of the form (if any):
${JSON.stringify(currentValues || {}, null, 2)}

Return a JSON object containing keys corresponding to the field names.
Requirements:
1. All generated text content (such as title, description, excerpt, content, role, name, subject, etc.) MUST be in ${langInfo.langName} (${langInfo.nativeName}, code: ${langInfo.langCode}) unless explicitly asked otherwise.
2. Slugs must be valid URL slugs (using lowercase English letters, numbers, and dashes. Native characters in slugs are also fine, but standard slugs are preferred).
3. Number fields must be numbers or numerical strings.
4. Switch fields must be booleans.
5. Relation fields (relation, relation-badges, select): If options are available in the field definitions, select one or more appropriate option IDs/values from them. If no options are specified, return an empty string or array.
6. Image fields: If the field is of type "image", output a detailed, clear prompt description of what the image should be (e.g. "A professional photo of a computer science teacher at a whiteboard, realistic style") instead of a URL. The user will generate it separately.
7. Return ONLY the JSON object with the keys as field names and values as the generated contents. Do not include markdown formatting like backticks or "json" prefix. Just return raw JSON.`;

      const result = await generateText({
        model,
        prompt: `Generate the form data according to the system prompt guidelines.`,
        system: systemPrompt,
      });

      let jsonStr = result.text.trim();
      if (!jsonStr) {
        return Response.json(
          { error: "AI returned an empty response. Please try again." },
          { status: 500 },
        );
      }

      // Strip markdown code block wrappers if any
      if (jsonStr.startsWith("```")) {
        jsonStr = jsonStr.replace(/^```json\s*/, "").replace(/^```\s*/, "").replace(/\s*```$/, "");
      }

      let data;
      try {
        data = JSON.parse(jsonStr);
      } catch (parseError) {
        console.error("AI form fill parse error", parseError, { jsonStr });
        return Response.json(
          {
            error:
              "Unable to parse the AI response. Please try again or adjust the prompt.",
            raw: jsonStr,
          },
          { status: 500 },
        );
      }

      // Persist as a chat thread in the database
      try {
        const chatId = generateUUID();
        await saveChat({
          id: chatId,
          userId: userId,
          title: `AI Form Fill: ${formTitle}`,
          visibility: "private",
        });

        await saveMessages({
          messages: [
            {
              id: generateUUID(),
              chatId,
              role: "user",
              parts: [{ type: "text", text: `Fill ${formTitle} form with AI. Prompt: "${prompt}"` }],
              createdAt: new Date(),
            },
            {
              id: generateUUID(),
              chatId,
              role: "assistant",
              parts: [{ type: "text", text: jsonStr }],
              createdAt: new Date(),
            }
          ]
        });
      } catch (dbErr) {
        console.error("Failed to persist AI form fill chat to database:", dbErr);
      }

      return Response.json({ success: true, data });

    } else if (type === "field") {
      if (!fieldName) {
        return Response.json({ error: "fieldName is required for field mode" }, { status: 400 });
      }

      const systemPrompt = `You are an expert content creator and data entry assistant.
Generate content for a single field inside a form of type '${formTitle}'.
Field name: "${fieldName}"
Field label: "${fieldLabel}"
Field type: "${fieldType}"

The user's specific instruction/prompt for this field is: "${prompt || "Generate suitable content"}".

Here are the current values of the other form fields for context:
${JSON.stringify(currentValues || {}, null, 2)}

Return ONLY the generated value for this field.
Requirements:
1. The generated text must be in ${langInfo.langName} (${langInfo.nativeName}, code: ${langInfo.langCode}) unless explicitly asked otherwise.
2. For image fields, output a detailed, clear prompt description of what the image should be (e.g. "A professional photo of a computer science teacher at a whiteboard, realistic style").
3. Do not wrap the response in quotes or additional explanation. Return the raw value directly (e.g. if it is a number, return the number; if text, return the raw text; if switch, return true or false).`;

      const result = await generateText({
        model,
        prompt: `Generate the field value according to the system prompt guidelines.`,
        system: systemPrompt,
      });

      let val: any = result.text.trim();
      if (!val) {
        return Response.json(
          { error: "AI returned an empty response for the field. Please try again." },
          { status: 500 },
        );
      }
      if (fieldType === "switch") {
        val = val.toLowerCase() === "true" || val === "1" || val === "yes";
      } else if (fieldType === "number") {
        val = parseFloat(val) || 0;
      }

      // Persist as a chat thread in the database
      try {
        const chatId = generateUUID();
        await saveChat({
          id: chatId,
          userId: userId,
          title: `AI Field Fill: ${fieldLabel}`,
          visibility: "private",
        });

        await saveMessages({
          messages: [
            {
              id: generateUUID(),
              chatId,
              role: "user",
              parts: [{ type: "text", text: `Generate value for ${formTitle} -> ${fieldLabel} (${fieldName}). Prompt: "${prompt || "Auto-fill"}"` }],
              createdAt: new Date(),
            },
            {
              id: generateUUID(),
              chatId,
              role: "assistant",
              parts: [{ type: "text", text: String(val) }],
              createdAt: new Date(),
            }
          ]
        });
      } catch (dbErr) {
        console.error("Failed to persist AI field fill chat to database:", dbErr);
      }

      return Response.json({ success: true, value: val });
    }

    return Response.json({ error: "Invalid type parameter" }, { status: 400 });

  } catch (error: any) {
    console.error("AI form fill error:", error);
    const errorMessage =
      error?.cause?.includes?.("API_KEY") || error?.message?.includes?.("API key") || error?.message?.includes?.("configured")
        ? "کلید هوش مصنوعی (OPENROUTER_API_KEY یا OPENAI_API_KEY) در فایل .env یا بخش تنظیمات پنل ادمین ثبت نشده است. لطفاً کلید API را در .env.local قرار دهید."
        : error.message || "Failed to generate AI response";

    return Response.json({ error: errorMessage }, { status: 500 });
  }
}
