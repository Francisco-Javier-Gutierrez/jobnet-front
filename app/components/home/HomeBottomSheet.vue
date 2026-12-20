<template>
  <Teleport to="body">
    <Transition
      name="home-bottom-sheet"
      :duration="{ enter: 360, leave: 280 }"
      @after-leave="handleAfterLeave"
    >
      <div
        v-if="isOpen && activePost"
        ref="backdropRef"
        class="home-bottom-sheet-backdrop fixed inset-0 z-[120] flex items-end justify-center bg-black/60 backdrop-blur-sm select-none overflow-hidden"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        aria-labelledby="home-post-modal-title"
        data-modal-active="true"
        @click="emit('close')"
        @keydown.esc.stop="emit('close')"
      >
        <!-- Bottom Sheet Panel -->
        <div
          class="home-bottom-sheet-panel bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 w-full max-w-lg rounded-t-3xl shadow-lift flex flex-col overflow-hidden"
          :class="isDragging ? '' : 'transition-transform duration-300'"
          :style="panelDragStyle"
          @click.stop
        >
          <!-- Drag Handle Indicator -->
          <div
            class="py-3 flex justify-center cursor-ns-resize touch-none select-none flex-shrink-0"
            @touchstart="$emit('touchstart', $event)"
            @touchmove="$emit('touchmove', $event)"
            @touchend="$emit('touchend')"
            @mousedown="$emit('mousedown', $event)"
            @click="$emit('close')"
          >
            <div
              class="w-12 h-1.5 rounded-full bg-outline/20 hover:bg-outline/40 transition"
            ></div>
          </div>

          <!-- Header -->
          <div
            class="px-4 pb-3 border-b border-outline-variant/20 flex items-center justify-between cursor-ns-resize touch-none select-none flex-shrink-0"
            @touchstart="$emit('touchstart', $event)"
            @touchmove="$emit('touchmove', $event)"
            @touchend="$emit('touchend')"
            @mousedown="$emit('mousedown', $event)"
          >
            <h3
              id="home-post-modal-title"
              class="text-sm font-bold text-on-background flex items-center gap-1 pointer-events-none"
            >
              <span class="material-symbols-outlined text-primary text-lg"
                >forum</span
              >
              Publicación y Comentarios
            </h3>
            <button
              type="button"
              @click.stop="$emit('close')"
              @mousedown.stop
              @touchstart.stop
              class="text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-high p-1.5 rounded-full transition cursor-pointer"
              title="Cerrar"
              aria-label="Cerrar publicación y comentarios"
            >
              <span class="material-symbols-outlined text-lg">close</span>
            </button>
          </div>

          <!-- Content Area (Scrollable) -->
          <div
            class="overflow-y-auto overscroll-contain flex-grow p-4 space-y-6"
          >
            <!-- The Post Card -->
            <PostCard
              :post="activePost"
              :current-user-id="currentUserId"
              :is-bookmarked="isBookmarked(activePost)"
              :is-liked="isLiked ? isLiked(activePost) : undefined"
              :is-detail="true"
              @like="$emit('toggle-like', activePost)"
              @bookmark="$emit('toggle-bookmark', activePost)"
              @share="$emit('share-post', activePost)"
            />

            <!-- Comments List -->
            <div
              class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 rounded-2xl p-4 border border-outline-variant/30 space-y-4"
            >
              <h4
                class="text-xs font-bold text-on-background flex items-center gap-1 pb-2 border-b border-outline-variant/20"
              >
                Comentarios y Respuestas ({{ activeCommentsCount }})
              </h4>

              <!-- Input Form -->
              <form
                @submit.prevent="$emit('submit-comment')"
                class="flex flex-col gap-2"
              >
                <textarea
                  :value="newCommentText"
                  @input="
                    $emit(
                      'update:newCommentText',
                      ($event.target as HTMLTextAreaElement).value,
                    )
                  "
                  placeholder="Escribe un comentario público..."
                  rows="2"
                  class="w-full bg-surface border border-outline-variant/60 focus:border-primary rounded-xl p-3 text-xs text-on-background outline-none transition placeholder-on-surface-variant/50 resize-none font-sans"
                ></textarea>
                <div class="flex justify-end">
                  <button
                    type="submit"
                    :disabled="!newCommentText.trim() || isSubmittingComment"
                    class="bg-primary hover:bg-primary-container text-white disabled:bg-primary/40 font-bold text-[10px] px-4 py-2 rounded-lg transition flex items-center gap-1.5"
                  >
                    <span
                      v-if="isSubmittingComment"
                      class="w-4 h-4 border-2 border-current/20 border-t-current rounded-full animate-spin"
                      aria-hidden="true"
                    ></span>
                    <span>{{
                      isSubmittingComment ? "Enviando..." : "Comentar"
                    }}</span>
                  </button>
                </div>
              </form>

              <!-- Threaded tree list -->
              <div
                v-if="activeCommentTree.length === 0"
                class="text-center py-6 text-on-surface-variant dark:text-slate-300/60 text-xs"
              >
                <span
                  class="material-symbols-outlined text-[28px] text-outline mb-1"
                  >comments_disabled</span
                >
                <p>No hay comentarios todavía.</p>
              </div>
              <div v-else class="space-y-4 pt-2">
                <div
                  v-for="node in activeCommentTree"
                  :key="node.id"
                  class="p-3 bg-surface-container-low/20 border border-outline-variant/30 rounded-xl space-y-2 relative group text-left transition-all duration-200"
                  :class="{ 'opacity-60 bg-slate-50/50': node.isDeleted }"
                >
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-1.5 flex-grow">
                      <div
                        class="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px] shadow-sm shrink-0"
                      >
                        {{
                          node.user ? node.user.charAt(0).toUpperCase() : "U"
                        }}
                      </div>
                      <div
                        class="flex items-center justify-between w-full pr-2"
                      >
                        <h5 class="text-[11px] font-bold text-on-background">
                          {{ node.user || "Usuario" }}
                        </h5>
                        <span
                          class="text-[9px] text-on-surface-variant dark:text-slate-300/75 whitespace-nowrap"
                          >{{ node.timeAgo || "Hace un momento" }}</span
                        >
                      </div>
                    </div>
                    <button
                      v-if="!node.isDeleted && canDeleteComment(node)"
                      type="button"
                      :disabled="isDeletingComment?.(node.id)"
                      @click="$emit('delete-comment', node.id)"
                      :class="[
                        'text-rose-600 hover:bg-rose-50 p-1 rounded-md transition inline-flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed',
                        isDeletingComment?.(node.id)
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100',
                      ]"
                    >
                      <span
                        v-if="isDeletingComment?.(node.id)"
                        class="w-3 h-3 border-2 border-current/20 border-t-current rounded-full animate-spin"
                        aria-hidden="true"
                      ></span>
                      <span v-else class="material-symbols-outlined text-xs"
                        >delete</span
                      >
                    </button>
                  </div>
                  <p
                    class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed"
                    :class="{
                      'italic text-on-surface-variant dark:text-slate-300/60':
                        node.isDeleted,
                    }"
                  >
                    {{ node.text }}
                  </p>

                  <!-- Actions -->
                  <div v-if="!node.isDeleted" class="flex items-center gap-3">
                    <button
                      @click="$emit('toggle-reply-form', node.id)"
                      class="text-[10px] font-bold text-primary hover:underline flex items-center gap-0.5"
                    >
                      <span class="material-symbols-outlined text-xs"
                        >reply</span
                      >
                      Responder
                    </button>
                  </div>

                  <!-- Reply Form -->
                  <form
                    v-if="replyingToId === node.id"
                    @submit.prevent="$emit('submit-reply', node.id)"
                    class="mt-2 flex gap-1.5 animate-fade-in"
                  >
                    <input
                      :value="replyText"
                      @input="
                        $emit(
                          'update:replyText',
                          ($event.target as HTMLInputElement).value,
                        )
                      "
                      type="text"
                      placeholder="Respuesta..."
                      class="flex-grow bg-surface border border-outline-variant/60 focus:border-primary rounded-lg px-3 py-1.5 text-xs text-on-background outline-none transition"
                    />
                    <button
                      type="submit"
                      :disabled="!replyText.trim() || isSubmittingReply"
                      class="bg-secondary text-white disabled:bg-secondary/40 font-bold text-[10px] px-3 py-1.5 rounded-lg hover:bg-[#005236] transition flex items-center gap-1"
                    >
                      <span
                        v-if="isSubmittingReply"
                        class="w-3 h-3 border-2 border-current/20 border-t-current rounded-full animate-spin"
                        aria-hidden="true"
                      ></span>
                      <span>{{
                        isSubmittingReply ? "Enviando..." : "Responder"
                      }}</span>
                    </button>
                  </form>

                  <!-- Nested (Replies Level 2) -->
                  <div
                    v-if="node.children && node.children.length > 0"
                    class="ml-6 mt-3 border-l-2 border-outline-variant/20 pl-3 space-y-3"
                  >
                    <div
                      v-for="reply in node.children"
                      :key="reply.id"
                      class="p-2.5 bg-surface-container-low/40 border border-outline-variant/10 rounded-xl space-y-1 relative group transition-all duration-200"
                      :class="{ 'opacity-60 bg-slate-50/50': reply.isDeleted }"
                    >
                      <div class="flex items-center justify-between">
                        <div class="flex items-center gap-1.5 flex-grow">
                          <div
                            class="w-5 h-5 rounded-full bg-secondary/10 text-secondary flex items-center justify-center font-bold text-[9px] shrink-0"
                          >
                            {{
                              reply.user
                                ? reply.user.charAt(0).toUpperCase()
                                : "U"
                            }}
                          </div>
                          <div
                            class="flex items-center justify-between w-full pr-2"
                          >
                            <h6
                              class="text-[10px] font-bold text-on-background"
                            >
                              {{ reply.user || "Usuario" }}
                            </h6>
                            <span
                              class="text-[8px] text-on-surface-variant dark:text-slate-300/75 whitespace-nowrap"
                              >{{ reply.timeAgo || "Hace un momento" }}</span
                            >
                          </div>
                        </div>
                        <button
                          v-if="!reply.isDeleted && canDeleteComment(reply)"
                          type="button"
                          :disabled="isDeletingComment?.(reply.id)"
                          @click="$emit('delete-comment', reply.id)"
                          :class="[
                            'text-rose-600 hover:bg-rose-50 p-0.5 rounded transition inline-flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed',
                            isDeletingComment?.(reply.id)
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100',
                          ]"
                        >
                          <span
                            v-if="isDeletingComment?.(reply.id)"
                            class="w-2.5 h-2.5 border-2 border-current/20 border-t-current rounded-full animate-spin"
                            aria-hidden="true"
                          ></span>
                          <span
                            v-else
                            class="material-symbols-outlined text-[10px]"
                            >delete</span
                          >
                        </button>
                      </div>
                      <p
                        class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed"
                        :class="{
                          'italic text-on-surface-variant dark:text-slate-300/60':
                            reply.isDeleted,
                        }"
                      >
                        {{ reply.text }}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import type { Post } from "~/types";
import type { CommentNode } from "~/components/jobs/JobComments.vue";

export interface SheetCommentNode extends Omit<CommentNode, "children"> {
  timeAgo?: string;
  isDeleted?: boolean;
  children?: SheetCommentNode[];
}

const props = defineProps<{
  selectedPost: Post | null;
  currentUserId: string;
  isBookmarked: (item: Post) => boolean;
  isLiked?: (item: Post) => boolean;
  commentsCount: (postItem: Post) => number;
  commentTree: SheetCommentNode[];
  canDeleteComment: (node: SheetCommentNode) => boolean;
  isDragging?: boolean;
  sheetOffset?: number;
  newCommentText: string;
  isSubmittingComment: boolean;
  replyingToId: string | null;
  replyText: string;
  isSubmittingReply: boolean;
  isDeletingComment?: (id: string) => boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "touchstart", event: TouchEvent): void;
  (e: "touchmove", event: TouchEvent): void;
  (e: "touchend"): void;
  (e: "mousedown", event: MouseEvent): void;
  (e: "toggle-like", item: Post): void;
  (e: "toggle-bookmark", item: Post): void;
  (e: "share-post", item: Post): void;
  (e: "update:newCommentText", value: string): void;
  (e: "submit-comment"): void;
  (e: "delete-comment", id: string): void;
  (e: "toggle-reply-form", id: string): void;
  (e: "update:replyText", value: string): void;
  (e: "submit-reply", id: string): void;
}>();

const backdropRef = ref<HTMLElement | null>(null);

// Keep the closing snapshot alive during the slide-down leave animation
// so child components do not receive null props mid-transition.
const cachedPost = ref<Post | null>(props.selectedPost);
const cachedCommentTree = ref<SheetCommentNode[]>(props.commentTree);
const cachedCommentsCount = ref<number>(
  props.selectedPost ? props.commentsCount(props.selectedPost) : 0,
);

const isOpen = computed(() => Boolean(props.selectedPost));
const activePost = computed(() => props.selectedPost ?? cachedPost.value);
const activeCommentTree = computed(() =>
  props.selectedPost ? props.commentTree : cachedCommentTree.value,
);
const activeCommentsCount = computed(() =>
  props.selectedPost
    ? props.commentsCount(props.selectedPost)
    : cachedCommentsCount.value,
);

// Only apply inline translateY when actively dragging so CSS slide-up/down transitions can animate transform cleanly.
const panelDragStyle = computed(() => {
  if (props.selectedPost && props.sheetOffset && props.sheetOffset > 0) {
    return { transform: `translateY(${props.sheetOffset}px)` };
  }
  return undefined;
});

watch(
  () => props.selectedPost,
  async (nextPost) => {
    if (nextPost) {
      cachedPost.value = nextPost;
      cachedCommentTree.value = props.commentTree;
      cachedCommentsCount.value = props.commentsCount(nextPost);
      await nextTick();
      backdropRef.value?.focus({ preventScroll: true });
    }
  },
  { immediate: true },
);

watch(
  () => props.commentTree,
  (nextTree) => {
    if (props.selectedPost) {
      cachedCommentTree.value = nextTree;
      cachedCommentsCount.value = props.commentsCount(props.selectedPost);
    }
  },
);

const handleAfterLeave = () => {
  if (!props.selectedPost) {
    cachedPost.value = null;
    cachedCommentTree.value = [];
    cachedCommentsCount.value = 0;
  }
};
</script>

<style scoped>
.home-bottom-sheet-panel {
  height: 95vh;
  height: 95dvh;
  max-height: 95vh;
  max-height: 95dvh;
}

.home-bottom-sheet-enter-active {
  transition: opacity 300ms ease-out;
}

.home-bottom-sheet-leave-active {
  transition: opacity 250ms ease-in;
}

.home-bottom-sheet-enter-from,
.home-bottom-sheet-leave-to {
  opacity: 0;
}

.home-bottom-sheet-enter-active .home-bottom-sheet-panel {
  transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
}

.home-bottom-sheet-leave-active .home-bottom-sheet-panel {
  transition: transform 280ms cubic-bezier(0.4, 0, 1, 1);
}

.home-bottom-sheet-enter-from .home-bottom-sheet-panel,
.home-bottom-sheet-leave-to .home-bottom-sheet-panel {
  transform: translateY(100%);
}

@media (prefers-reduced-motion: reduce) {
  .home-bottom-sheet-enter-active,
  .home-bottom-sheet-leave-active,
  .home-bottom-sheet-enter-active .home-bottom-sheet-panel,
  .home-bottom-sheet-leave-active .home-bottom-sheet-panel {
    transition-duration: 1ms;
  }

  .home-bottom-sheet-enter-from .home-bottom-sheet-panel,
  .home-bottom-sheet-leave-to .home-bottom-sheet-panel {
    transform: none;
  }
}
</style>
