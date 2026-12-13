import { streamText, stepCountIs, type ModelMessage } from "ai";
import { getModel } from "../../lib/model";
import { agentTools } from "./tools";
import { systemPromptForLanguage } from "./prompt";

type PriorTurn = { role: "user" | "assistant"; text: string };

export type StreamEvent =
  | { type: "start" }
  | { type: "step_start"; index: number }
  | { type: "reasoning"; text: string }
  | { type: "tool_start"; id: string; name: string; input: unknown }
  | { type: "tool_result"; id: string; name: string; output: unknown }
  | { type: "step_end"; index: number }
  | { type: "assistant"; text: string }
  | { type: "done"; steps: number; tools: number }
  | { type: "error"; message: string };

/**
 * Streams agent execution as typed events. A step that invokes tools contributes its text
 * as "reasoning" (narration); the LAST step's text is the final answer (type "assistant"),
 * emitted once — so the UI never shows the same content twice.
 */
export async function* runAgentStream(
  goal: string,
  history: PriorTurn[] = [],
  lang: "ar" | "en" = "ar",
): AsyncGenerator<StreamEvent> {
  const messages: ModelMessage[] = [
    ...history.map((h) => ({ role: h.role, content: h.text }) as ModelMessage),
    { role: "user", content: goal } as ModelMessage,
  ];

  const result = streamText({
    model: getModel(),
    system: systemPromptForLanguage(lang),
    messages,
    tools: agentTools,
    stopWhen: stepCountIs(20),
  });

  yield { type: "start" };

  let stepIndex = 0;
  let stepTools = 0;
  let stepText = "";
  let stepReasoning = "";
  const toolNameById = new Map<string, string>();
  let totalTools = 0;
  const narration: { index: number; text: string }[] = [];

  try {
    for await (const part of result.fullStream as AsyncIterable<any>) {
      switch (part.type) {
        case "start-step":
          stepIndex += 1;
          stepTools = 0;
          stepText = "";
          stepReasoning = "";
          yield { type: "step_start", index: stepIndex };
          break;
        case "reasoning-delta":
          stepReasoning += part.delta ?? "";
          break;
        case "text-delta":
          stepText += part.delta ?? "";
          break;
        case "tool-call":
          toolNameById.set(part.toolCallId, part.toolName);
          totalTools += 1;
          stepTools += 1;
          // Flush any narration text gathered so far in this step before the tool.
          if (stepText.trim()) {
            yield { type: "reasoning", text: stepText.trim() };
            stepText = "";
          }
          yield { type: "tool_start", id: part.toolCallId, name: part.toolName, input: part.input };
          break;
        case "tool-result": {
          const name = part.toolName ?? toolNameById.get(part.toolCallId) ?? "tool";
          yield { type: "tool_result", id: part.toolCallId, name, output: part.output };
          break;
        }
        case "finish-step": {
          // A step that used tools narrates; a pure-text step is the final answer.
          if (stepTools > 0) {
            const text = (stepReasoning || stepText).trim();
            if (text) yield { type: "reasoning", text };
          }
          yield { type: "step_end", index: stepIndex };
          break;
        }
        case "error": {
          const msg = typeof part.error === "string" ? part.error : part.error?.message ?? JSON.stringify(part.error);
          yield { type: "error", message: msg };
          break;
        }
        default:
          break;
      }
    }
  } catch (e: any) {
    yield { type: "error", message: e?.message ?? String(e) };
    return;
  }

  const finalText = (await result.text).trim();
  if (finalText) yield { type: "assistant", text: finalText };
  yield { type: "done", steps: stepIndex, tools: totalTools };
}
