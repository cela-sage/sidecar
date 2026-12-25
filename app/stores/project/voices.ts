import { Voices, type VoiceLine, type VoiceName, type VoicePick } from "~~/shared/utils/project";
import type { DraftDomain, DraftTexts } from "~/utils/project";

const isUnwritten = (texts?: DraftTexts): boolean => !texts || !!texts.isDue;

/** What each lead texts the user on the way in, and how it goes on texting once it starts. */
export const $projectVoices = defineStore(() => {
  const np = $newProject();
  const open = ref<string>();
  const writing = ref<string[]>([]);
  let stopper = new AbortController();

  const domains = computed(() => np.draft.domains);
  const opened = computed(() => domains.value.find(({ id }) => id === open.value));
  const isWriting = (id: string): boolean => writing.value.includes(id);
  const missing = computed(() => domains.value.filter(({ id, texts }) => isUnwritten(texts) && !isWriting(id)));
  const isDue = computed(() => missing.value.length > 0);
  const isBusy = computed(() => writing.value.length > 0);

  const show = (id: string): void => {
    open.value = id;
  };
  const close = (): void => {
    open.value = undefined;
  };

  const land = (line: VoiceLine, { leads, said = "" }: { leads: DraftDomain[]; said?: string }): void => {
    if (line.kind === "failed") return failWith(line.failure);
    if (line.kind === "done") return;
    const lead = leads.find(({ name }) => ProjectDrafts.isSame(name, line.name));
    const now = lead && domains.value.find(({ id }) => id === lead.id);
    if (!now) return;
    if (line.kind === "texts") np.amend(now.id, { texts: DraftVoices.landed(line, now.texts) });
    else if (now.texts)
      np.amend(now.id, { texts: DraftVoices.told(now.texts, { label: line.label, line: line.text, said }) });
    writing.value = writing.value.filter((id) => id !== now.id);
  };

  const streamed = async (leads: DraftDomain[], told?: string): Promise<void> => {
    const { draft } = np;
    const { signal } = stopper;
    const now = Object.fromEntries(
      leads.flatMap(({ name, texts }) =>
        texts ? [[name, { label: DraftVoices.labelOf(texts), text: DraftVoices.lineOf(texts) }]] : [],
      ),
    );
    const body = {
      current: ProjectDrafts.namesOf(draft.domains),
      gone: np.gone,
      leads: leads.map(({ lead, name, note }) => ({ lead, name, note })),
      summary: draft.summary,
      ...(draft.proposalId ? { proposal: draft.proposalId } : {}),
      ...(told ? { change: { now, told } } : {}),
    };
    const stream = await $fetch<ReadableStream<Uint8Array>, string>("/api/projects/voices", {
      body,
      method: "POST",
      responseType: "stream",
      signal,
    });
    await jsonLines(stream, { onLine: (line) => land(line, { leads, said: told }), shape: Voices.Line, signal });
  };

  const during = async (leads: DraftDomain[], run: () => Promise<void>): Promise<void> => {
    const ids = leads.map(({ id }) => id);
    const { signal } = stopper;
    writing.value = [...writing.value, ...ids];
    await run().finally(() => {
      if (!signal.aborted) writing.value = writing.value.filter((id) => !ids.includes(id));
    });
  };

  /** Writes the texts of the leads who have none. One that Claude did not write has a plain one, so nobody is left silent. */
  const writeMissing = async (): Promise<void> => {
    const leads = missing.value;
    const { signal } = stopper;
    await during(leads, () => streamed(leads)).catch(() => undefined);
    if (signal.aborted) return;
    for (const [at, { id, texts }] of domains.value.entries())
      if (isUnwritten(texts) && leads.some((one) => one.id === id))
        np.amend(id, { texts: DraftVoices.landed(DraftVoices.anyway(at), texts) });
  };

  /** Has one lead text the way the user says, or all of them. */
  const change = async (told: string, id?: string): Promise<void> => {
    const leads = domains.value.filter((one) => one.texts && (!id || one.id === id));
    if (leads.length) await during(leads, () => streamed(leads, told));
  };

  const pick = (id: string, voice: VoicePick["name"]): void => {
    const texts = domains.value.find((one) => one.id === id)?.texts;
    if (texts) np.amend(id, { texts: DraftVoices.picked(texts, voice) });
  };

  /** Gives one lead a voice, or all of them. */
  const give = (voice: VoicePick["name"], id?: string): void => {
    for (const one of domains.value) if (!id || one.id === id) pick(one.id, voice);
  };

  /** The one of the five that words name, for the lead they name, the open one, or everyone. */
  const read = (said: string): { voice: VoiceName; lead?: DraftDomain } | undefined => {
    const voice = DraftVoices.named(said);
    if (!voice) return undefined;
    if (DraftVoices.isForAll(said)) return { voice };
    const words = said.toLowerCase().split(/[^\p{L}\p{N}]+/u);
    const lead = domains.value.find((one) => words.includes(one.lead.toLowerCase())) ?? opened.value;
    return lead && { lead, voice };
  };

  // A cut stops it too, because what is being written was told of the chart as it was.
  const stop = (): void => {
    stopper.abort();
    stopper = new AbortController();
    writing.value = [];
  };
  watch(() => np.gone.join(), stop, { flush: "sync" });

  const clear = (): void => {
    stop();
    close();
  };

  return { change, clear, close, give, isBusy, isDue, isWriting, open, opened, pick, read, show, writeMissing };
});
