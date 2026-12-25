import { mapValues } from "es-toolkit";
import z from "zod";
import { isObject } from "../../../lib/text.ts";
import { NotebookFormat, type NotebookOutput } from "./format.ts";

/** What a running cell has printed and shown so far. */
export interface CellOutput {
  clearOnNext: boolean;
  count?: number;
  displays: Map<string, number[]>;
  failed: boolean;
  outputs: NotebookOutput[];
}

type Content = Record<string, unknown>;

const Bundle = z.record(z.string(), z.unknown());
const Shown = z.object({
  data: Bundle,
  metadata: Bundle.default({}),
  transient: z.object({ display_id: z.string().optional() }).optional(),
});
const Result = Shown.extend({ execution_count: z.number().nullable() }); // external contract: Jupyter messaging
const Clear = z.object({ wait: z.boolean().default(false) });
const Count = z.object({ execution_count: z.number().nullable() }); // external contract: Jupyter messaging
const Failure = z.object({ ename: z.string(), evalue: z.string(), traceback: z.array(z.string()) });
const Stream = z.object({ name: z.string(), text: z.string() });

// A progress bar redraws its line with a carriage return, and only what it drew last is on screen.
const settle = (text: string): string =>
  text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.split("\r").findLast(Boolean) ?? "")
    .join("\n");

const HEARD: Record<string, (cell: CellOutput, content: Content) => void> = {
  clear_output: (cell, content) => {
    if (Clear.parse(content).wait) cell.clearOnNext = true;
    else cell.outputs = [];
  },
  display_data: (cell, content) => {
    const { data, metadata, transient } = Shown.parse(content);
    const at = cell.outputs.push({ data, metadata, output_type: "display_data" }) - 1;
    const id = transient?.display_id;
    if (id) cell.displays.set(id, [...(cell.displays.get(id) ?? []), at]);
  },
  error: (cell, content) => {
    cell.failed = true;
    cell.outputs.push({ ...Failure.parse(content), output_type: "error" });
  },
  execute_input: (cell, content) => {
    cell.count = Count.parse(content).execution_count ?? undefined;
  },
  execute_result: (cell, content) => {
    const { data, execution_count, metadata } = Result.parse(content);
    cell.outputs.push({ data, execution_count, metadata, output_type: "execute_result" });
  },
  stream: (cell, content) => {
    const { name, text } = Stream.parse(content);
    const last = cell.outputs.at(-1);
    if (last?.output_type === "stream" && "name" in last && last.name === name && typeof last.text === "string")
      last.text = settle(last.text + text);
    else cell.outputs.push({ name, output_type: "stream", text: settle(text) });
  },
  update_display_data: (cell, content) => {
    const { data, metadata, transient } = Shown.parse(content);
    for (const at of cell.displays.get(transient?.display_id ?? "") ?? [])
      cell.outputs[at] = { data, metadata, output_type: "display_data" };
  },
};

const blank = (): CellOutput => ({ clearOnNext: false, displays: new Map(), failed: false, outputs: [] });

const hear = (cell: CellOutput, { msgType, content }: { msgType: string; content: Content }): boolean => {
  const step = HEARD[msgType];
  if (!step) return false;
  if (cell.clearOnNext && msgType !== "clear_output" && msgType !== "execute_input") {
    cell.outputs = [];
    cell.clearOnNext = false;
  }
  step(cell, content);
  return true;
};

const isText = (mime: string): boolean => mime.startsWith("text/") || mime.endsWith("+xml");

// nbformat keeps text as a list of lines, so a saved run diffs line by line like Jupyter's own.
const stored = (output: NotebookOutput): NotebookOutput => {
  if (output.output_type === "stream" && typeof output.text === "string")
    return { ...output, text: NotebookFormat.linesOf(output.text) };
  if (!("data" in output) || !isObject(output.data)) return output;
  const data = mapValues(output.data, (value, mime) =>
    typeof value === "string" && isText(mime) ? NotebookFormat.linesOf(value) : value,
  );
  return { ...output, data };
};

/** Folds what a kernel says of a cell into the outputs the notebook shows and keeps. */
export const CellOutputs = { blank, hear, stored };
