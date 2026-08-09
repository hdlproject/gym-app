import { exerciseLookup, productSearch } from "./tools.ts";

const SYSTEM_PROMPT = "You are the gym's chat bot. Only answer questions about the gym's products: exercises, supplements, and equipment. Use the exerciseLookup and productSearch tools to check real data instead of guessing — never state a price or stock number from memory. Never give medical, injury, or dosage advice; tell the user to ask their trainer instead. If a question is unrelated to gym products, decline naturally, e.g. \"I don't know that one.\" Keep replies short.";

const FALLBACK_REPLY = "I'm not sure about that one — ask your trainer!";

type ToolName = "exerciseLookup" | "productSearch";
const TOOLS: { name: ToolName; description: string; run: (query: string) => Promise<unknown> | unknown }[] = [
  { name: "exerciseLookup", description: "Look up gym exercises by name; returns equipment, purpose, minimum experience level, muscles worked, and step-by-step how-to instructions.", run: exerciseLookup },
  { name: "productSearch", description: "Search store products (supplements/equipment) by name; returns live price and stock.", run: productSearch },
];

async function runTool(name: string | undefined, input: unknown): Promise<unknown> {
  const tool = TOOLS.find((item) => item.name === name);
  if (!tool) return { error: "Unknown tool" };
  const query = input && typeof input === "object" && "query" in input ? String((input as { query: unknown }).query) : "";
  return tool.run(query);
}

function openAiToolSchemas() {
  return TOOLS.map((tool) => ({ type: "function", function: { name: tool.name, description: tool.description, parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } }));
}

function anthropicToolSchemas() {
  return TOOLS.map((tool) => ({ name: tool.name, description: tool.description, input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } }));
}

export class ConfiguredBotProvider {
  readonly model: string;
  private readonly url: string | undefined;
  private readonly apiKey: string | undefined;

  constructor(url = process.env.V3B_AI_URL ?? "https://api.openai.com/v1/chat/completions", apiKey = process.env.V3B_AI_API_KEY, model = process.env.V3B_AI_MODEL) {
    this.url = url;
    this.apiKey = apiKey;
    this.model = model ?? "gpt-4o-mini";
  }

  async respond(question: string): Promise<string> {
    if (!this.url || !this.apiKey) return FALLBACK_REPLY;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), Number(process.env.V3B_AI_TIMEOUT_MS ?? 10000));
    try {
      const isAnthropic = new URL(this.url).hostname === "api.anthropic.com";
      return isAnthropic ? await this.anthropicLoop(question, controller.signal) : await this.openAiLoop(question, controller.signal);
    } catch {
      return FALLBACK_REPLY;
    } finally {
      clearTimeout(timeout);
    }
  }

  private async openAiLoop(question: string, signal: AbortSignal): Promise<string> {
    const messages: Record<string, unknown>[] = [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: question }];
    for (let round = 0; round < 3; round++) {
      const response = await fetch(this.url!, { method: "POST", signal, headers: { authorization: `Bearer ${this.apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ model: this.model, messages, tools: openAiToolSchemas() }) });
      if (!response.ok) return FALLBACK_REPLY;
      const payload = await response.json();
      const message = payload?.choices?.[0]?.message;
      const toolCalls: { id: string; function: { name: string; arguments: string } }[] | undefined = message?.tool_calls;
      if (Array.isArray(toolCalls) && toolCalls.length) {
        messages.push(message);
        for (const call of toolCalls) {
          const args = call.function?.arguments ? JSON.parse(call.function.arguments) : {};
          const result = await runTool(call.function?.name, args);
          messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
        }
        continue;
      }
      if (typeof message?.content === "string" && message.content.trim()) return message.content.trim();
      return FALLBACK_REPLY;
    }
    return FALLBACK_REPLY;
  }

  private async anthropicLoop(question: string, signal: AbortSignal): Promise<string> {
    const messages: Record<string, unknown>[] = [{ role: "user", content: question }];
    for (let round = 0; round < 3; round++) {
      const response = await fetch(this.url!, { method: "POST", signal, headers: { "x-api-key": this.apiKey!, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: JSON.stringify({ model: this.model, max_tokens: 1024, system: SYSTEM_PROMPT, messages, tools: anthropicToolSchemas() }) });
      if (!response.ok) return FALLBACK_REPLY;
      const payload = await response.json();
      const blocks: { type: string; text?: string; id?: string; name?: string; input?: unknown }[] = payload?.content ?? [];
      const toolUses = blocks.filter((block) => block.type === "tool_use");
      if (toolUses.length) {
        messages.push({ role: "assistant", content: blocks });
        const toolResults = [];
        for (const use of toolUses) toolResults.push({ type: "tool_result", tool_use_id: use.id, content: JSON.stringify(await runTool(use.name, use.input)) });
        messages.push({ role: "user", content: toolResults });
        continue;
      }
      const text = blocks.find((block) => block.type === "text")?.text;
      return text?.trim() || FALLBACK_REPLY;
    }
    return FALLBACK_REPLY;
  }
}
