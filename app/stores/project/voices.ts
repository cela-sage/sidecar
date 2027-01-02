import { Voices, type VoiceLine, type VoiceName, type VoicePick } from "~~/shared/utils/project";
import type { DraftTexter, DraftTexts } from "~/utils/project";
import { $editor } from "./editor.ts";
import { $flow } from "./flow.ts";

const isUnwritten = (texts?: DraftTexts): boolean => !texts || !!texts.isDue;

export const $voices = defineStore(() => {
  const editor = $editor();
  const flow = $flow();
  const open = ref<string>();
  const writing = ref<string[]>([]);
  const { run: writeVoices } = useAction(api.project.voices);
  let stopper = new AbortController();

  const all = computed(() => DraftVoices.textersOf(editor.draft));
  const find = (id?: string): DraftTexter | undefined => all.value.find((one) => one.id === id);
  const here = computed(() =>
    all.value.filter(({ id }) => (id === ProjectDrafts.PROJECT) === (flow.step === "running")),
  );
  const opened = computed(() => find(open.value));
  const isWriting = (id: string): boolean => writing.value.includes(id);
  const missing = computed(() => all.value.filter(({ id, texts }) => isUnwritten(texts) && !isWriting(id)));
  const isDue = computed(() => missing.value.length > 0);
  const isBusy = computed(() => here.value.some(({ id }) => isWriting(id)));

  const show = (id: string): void => {
    open.value = id;
  };
  const close = (): void => {
    open.value = undefined;
  };

  const land = (line: VoiceLine, { leads, said = "" }: { leads: DraftTexter[]; said?: string }): void => {
    if (line.kind === "failed") return failWith(line.failure);
    if (line.kind === "done") return;
    const now = find(leads.find(({ name }) => ProjectDrafts.isSame(name, line.name))?.id);
    if (!now) return;
    if (line.kind === "texts") editor.setTexts(now.id, DraftVoices.landed(line, now.texts));
    else if (now.texts)
      editor.setTexts(now.id, DraftVoices.told(now.texts, { label: line.label, line: line.text, said }));
    writing.value = writing.value.filter((id) => id !== now.id);
  };

  const streamed = async (leads: DraftTexter[], told?: string): Promise<void> => {
    const { draft } = editor;
    const { signal } = stopper;
    const now = Object.fromEntries(
      leads.flatMap(({ name, texts }) =>
        texts ? [[name, { label: DraftVoices.labelOf(texts), text: DraftVoices.lineOf(texts) }]] : [],
      ),
    );
    const asked = {
      current: ProjectDrafts.namesOf(draft.domains),
      gone: editor.gone,
      leads: leads.map(({ lead, name, note }) => ({ lead, name, note })),
      summary: draft.summary,
      ...filled({ proposal: draft.proposalId }),
      ...(told ? { change: { now, told } } : {}),
    };
    const stream = await writeVoices({ asked, signal });
    await jsonLines(stream, { onLine: (line) => land(line, { leads, said: told }), shape: Voices.Line, signal });
  };

  const during = async (leads: DraftTexter[], run: () => Promise<void>): Promise<void> => {
    const ids = leads.map(({ id }) => id);
    const { signal } = stopper;
    writing.value = [...writing.value, ...ids];
    await run().finally(() => {
      if (!signal.aborted) writing.value = writing.value.filter((id) => !ids.includes(id));
    });
  };

  const writeMissing = async (): Promise<void> => {
    const leads = missing.value;
    const { signal } = stopper;
    await during(leads, () => streamed(leads)).catch(() => undefined);
    if (signal.aborted) return;
    for (const [at, { id, texts }] of all.value.entries())
      if (isUnwritten(texts) && leads.some((one) => one.id === id))
        editor.setTexts(id, DraftVoices.landed(DraftVoices.anyway(at), texts));
  };

  const change = async (told: string, id?: string): Promise<void> => {
    const leads = here.value.filter((one) => one.texts && (!id || one.id === id));
    if (leads.length) await during(leads, () => streamed(leads, told));
  };

  const pick = (id: string, voice: VoicePick["name"]): void => {
    const texts = find(id)?.texts;
    if (texts) editor.setTexts(id, DraftVoices.picked(texts, voice));
  };

  const give = (voice: VoicePick["name"], id?: string): void => {
    for (const one of here.value) if (!id || one.id === id) pick(one.id, voice);
  };

  const read = (said: string): { voice: VoiceName; lead?: DraftTexter } | undefined => {
    const voice = DraftVoices.named(said);
    if (!voice) return undefined;
    if (DraftVoices.isForAll(said)) return { voice };
    const words = said.toLowerCase().split(/[^\p{L}\p{N}]+/u);
    const lead = here.value.find((one) => words.includes(one.lead.toLowerCase())) ?? opened.value;
    return lead && { lead, voice };
  };

  // A cut or another way stops it too, because what is being written was told of the chart as it was.
  const stop = (): void => {
    stopper.abort();
    stopper = new AbortController();
    writing.value = [];
  };
  watch([() => editor.gone.join(), () => editor.draft.way?.split], stop, { flush: "sync" });

  const clear = (): void => {
    stop();
    close();
  };

  return { change, clear, close, give, isBusy, isDue, isWriting, open, opened, pick, read, show, writeMissing };
});
