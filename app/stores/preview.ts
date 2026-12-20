import { defineStore } from "pinia";
import type { Post, Job } from "~/types";

export const usePreviewStore = defineStore("preview", () => {
  const previewPost = ref<Post | null>(null);
  const previewVacancy = ref<Job | null>(null);

  const postDraft = ref<Record<string, unknown> | null>(null);
  const vacancyDraft = ref<Record<string, unknown> | null>(null);

  function setPreviewPost(post: Post, draft?: Record<string, unknown>) {
    previewPost.value = post;
    postDraft.value = draft ?? null;
  }

  function setPreviewVacancy(vacancy: Job, draft?: Record<string, unknown>) {
    previewVacancy.value = vacancy;
    vacancyDraft.value = draft ?? null;
  }

  function clearPreview() {
    previewPost.value = null;
    previewVacancy.value = null;
    postDraft.value = null;
    vacancyDraft.value = null;
  }

  return {
    previewPost,
    previewVacancy,
    postDraft,
    vacancyDraft,
    setPreviewPost,
    setPreviewVacancy,
    clearPreview,
  };
});
