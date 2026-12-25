<script lang="ts" setup>
import { AgentAvatar, Button, ErrorLine, RuleEditor, Tooltip } from "@cela/design";
import type { RuleAddress } from "~~/lib/rule/store";
import { RuleTaker, RuleText } from "~~/shared/utils/rule";
import type { RulePlace } from "~/utils/rule";

const { address, place } = defineProps<{ address: RuleAddress; place: RulePlace }>();

const cover = $cover();
const links = useLinks();
const rules = useRules({ address, place: computed(() => place) });
const { beside, doc, failure, isDrafting, isRead, isSaved } = rules;
const isAsking = ref(false);

const lead = computed(() => place.lead?.agent);
const face = computed(() => lead.value && faceOf({ ...lead.value, role: place.lead?.role }));
const parts = computed(() =>
  RuleParts.of({
    hasTakers: !!place.takers.length,
    sections: doc.value.sections,
    voice: lead.value ? "i" : "we",
  }),
);
const shape = computed(() => doc.value.sections.map(({ id }) => id).join());
const isProject = computed(() => !address.domain && !address.team);

const lines = computed({ get: () => rules.lines.value, set: rules.edit });
const guess = (text: string): string | undefined => RuleTaker.of(text, doc.value.names);

const read = (path: string): void => {
  cover.close();
  void links.open(path);
};

const writeAgain = (): void => {
  isAsking.value = false;
  void rules.writeAgain();
};
</script>

<template>
  <div class="stage">
    <div class="column">
      <RuleEditor
        v-if="isRead"
        :key="shape"
        v-model="lines"
        :agent="face"
        class="editor"
        :guess="guess"
        :parts="parts"
        :readonly="isDrafting"
        :takers="place.takers"
      >
        <template #head>
          <span class="owner">
            <AgentAvatar
              v-if="face"
              :asleep="isShut(place.lead?.role, place.lead?.presence)"
              :size="24"
              v-bind="face"
            />
            {{ lead?.name ?? `Everyone in ${place.name}` }}
            <span v-if="isDrafting" class="note ink-breathe" role="status">Reading the folders to write these</span>
            <span v-else-if="isSaved" class="note" role="status">Saved</span>
          </span>
        </template>
      </RuleEditor>
      <ErrorLine v-if="failure" class="failure" :text="failure" />
      <p v-if="RuleText.hasMore(doc)" class="note more">The code and tables in this file stay as they are.</p>
      <footer v-if="isRead" class="foot">
        <div v-if="beside.length" class="group">
          <span class="note">Also loaded</span>
          <Button v-for="one in beside" :key="one.path" size="sm" variant="ghost" @click="read(one.path)">
            {{ one.name }}
          </Button>
        </div>
        <div v-if="isAsking" class="group">
          <span class="note">New ones from the folders replace these</span>
          <Button size="sm" @click="writeAgain">Replace</Button>
          <Button size="sm" variant="ghost" @click="isAsking = false">Cancel</Button>
        </div>
        <Tooltip v-else-if="isProject && !isDrafting" label="Reads the folders again and writes these anew">
          <Button size="sm" variant="ghost" @click="isAsking = true">Write again</Button>
        </Tooltip>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.stage {
  @apply flex min-h-0 justify-center px-6 py-6;
}

.column {
  @apply flex min-h-0 w-full max-w-200 flex-col gap-3;
}

.owner {
  @apply flex items-center gap-2 ink-text-body-strong;
}

.note {
  @apply flex-none ink-text-small font-normal text-ink-tertiary;
}

.failure,
.more {
  @apply m-0 px-3;
}

.foot {
  @apply flex flex-none flex-wrap items-center justify-between gap-1 pr-1 pl-3;
}

.group {
  @apply flex min-w-0 flex-wrap items-center gap-1;
}
</style>
