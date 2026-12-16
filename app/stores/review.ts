// A review action's failure, a line in the review list's head that goes when the next action starts.
export const $review = defineStore(() => {
  const failure = ref<string>();
  return { failure };
});
