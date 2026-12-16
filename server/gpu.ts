import { interpret } from "./model";
import { initial, example, turn } from "../lib/dispatch";
let desk = initial();
for (const speech of [
  example[0],
  example[1],
  "How much extra driving would that mean?",
  example[2],
  example[3],
]) {
  const start = Date.now();
  const { source, intent } = await interpret(
    speech,
    desk,
    new AbortController().signal,
  );
  desk = turn(desk, speech, intent, source);
  console.log(
    source,
    Date.now() - start,
    "ms",
    intent.action,
    desk.lines.at(-1)?.text,
  );
  if (!["GPU", "OpenAI", "Policy"].includes(source)) process.exitCode = 1;
}
if (desk.booking !== "pm") process.exitCode = 1;
