<script lang="ts" setup>
const np = $newProject();

const editName = (name: string): void => {
  np.draft.name = name;
  np.draft.isNamed = true;
  np.nameDraft();
};

const editToken = (token: string): void => {
  np.draft.token = token;
  np.draft.isTokened = true;
};
</script>

<template>
  <ProjectFaceForm
    :icon="np.draft.icon"
    :image="np.draft.image"
    :is-name-proposed="!np.draft.isNamed"
    :name="np.draft.name"
    :token="np.draft.token"
    :token-clash="np.tokenClash?.name"
    @face="np.setFace"
    @name="editName"
    @token="editToken"
  />
</template>
