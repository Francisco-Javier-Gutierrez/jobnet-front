<template>
  <div
    class="max-w-2xl mx-auto px-4 py-8 w-full bg-background dark:bg-slate-950 dark:text-slate-100 min-h-screen transition-colors duration-200"
  >
    <!-- Breadcrumb / Back button -->
    <div class="mb-6">
      <NuxtLink
        to="/"
        class="inline-flex items-center gap-1 text-primary hover:text-primary-container text-xs font-bold transition animate-fade-in"
      >
        <span class="material-symbols-outlined text-sm">arrow_back</span>
        Volver al muro
      </NuxtLink>
    </div>

    <!-- Skeleton State -->
    <AppSkeletonLoader
      v-if="loading"
      type="detail"
      label="Cargando publicación..."
    />

    <!-- Post Card Details -->
    <PostCard
      v-else-if="post"
      :post="post"
      :current-user-id="currentUserId"
      :is-bookmarked="isBookmarked"
      :is-liked="isLiked"
      :is-detail="true"
      @like="toggleLike"
      @bookmark="toggleBookmark"
      @share="sharePost"
    />

    <!-- COMMENTS SECTION -->
    <div
      v-if="post"
      class="mt-6 bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 rounded-2xl p-6 shadow-sm space-y-6 text-left"
    >
      <h2
        class="text-base font-bold text-on-background flex items-center gap-1.5 border-b border-outline-variant/30 pb-4"
      >
        <span class="material-symbols-outlined text-primary text-lg"
          >forum</span
        >
        Comentarios y Respuestas ({{ commentsCount }})
      </h2>

      <!-- Main Comment Input -->
      <form @submit.prevent="submitComment" class="flex flex-col gap-3">
        <textarea
          v-model="newCommentText"
          placeholder="Escribe un comentario público..."
          rows="3"
          class="w-full bg-surface border border-outline-variant/60 focus:border-primary rounded-xl p-4 text-xs text-on-background outline-none transition placeholder-on-surface-variant/50 resize-none font-sans"
        ></textarea>
        <div class="flex justify-end">
          <AppActionButton
            type="submit"
            :loading="isSubmittingComment"
            :disabled="!newCommentText.trim()"
            icon="send"
            loading-text="Enviando..."
            label="Comentar"
            class="bg-primary hover:bg-primary-container text-white disabled:bg-primary/40 font-bold text-xs px-5 py-2.5 rounded-xl shadow-sm"
          />
        </div>
      </form>

      <!-- Threaded Comments Tree -->
      <div
        v-if="commentTree.length === 0"
        class="text-center py-8 text-on-surface-variant dark:text-slate-300/60 text-xs"
      >
        <span class="material-symbols-outlined text-[32px] text-outline mb-2"
          >comments_disabled</span
        >
        <p>
          No hay comentarios todavía. Sé el primero en iniciar la conversación.
        </p>
      </div>

      <div v-else class="space-y-6">
        <!-- Render Comments Tree Recursively -->
        <div
          v-for="node in commentTree"
          :key="node.id"
          class="p-4 bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/40 rounded-xl space-y-3 relative group"
        >
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div
                class="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shadow-inner"
              >
                {{ node.user.charAt(0).toUpperCase() }}
              </div>
              <div>
                <h4 class="text-xs font-bold text-on-background">
                  {{ node.user }}
                </h4>
                <span
                  class="text-[10px] text-on-surface-variant dark:text-slate-300/80"
                  >{{ node.timeAgo || "Hace un momento" }}</span
                >
              </div>
            </div>
            <AppActionButton
              v-if="canDeleteComment(node)"
              type="button"
              @click="deleteComment(node.id)"
              :loading="isDeletingComment(node.id)"
              icon="delete"
              spinner-size="xs"
              icon-class="text-sm"
              class="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1.5 rounded-lg opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
              :class="{ 'opacity-100': isDeletingComment(node.id) }"
              title="Eliminar comentario"
            />
          </div>

          <p
            class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed"
          >
            {{ node.text }}
          </p>

          <!-- Action bar (Reply trigger) -->
          <div class="flex items-center gap-3 pt-1">
            <button
              @click="toggleReplyForm(node.id)"
              class="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
            >
              <span class="material-symbols-outlined text-sm">reply</span>
              Responder
            </button>
          </div>

          <!-- Reply input form -->
          <form
            v-if="replyingToId === node.id"
            @submit.prevent="submitReply(node.id)"
            class="mt-3 flex gap-2 animate-fade-in"
          >
            <input
              v-model="replyText"
              type="text"
              placeholder="Escribe una respuesta..."
              class="flex-grow bg-surface border border-outline-variant/60 focus:border-primary rounded-xl px-4 py-2 text-xs text-on-background outline-none transition"
            />
            <AppActionButton
              type="submit"
              :loading="isSubmittingReply"
              :disabled="!replyText.trim()"
              loading-text="Enviando..."
              label="Responder"
              spinner-size="xs"
              class="bg-secondary text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-[#005236] shadow-sm"
            />
          </form>

          <!-- Nested Replies (Level 2) -->
          <div
            v-if="node.children && node.children.length > 0"
            class="ml-6 md:ml-8 mt-4 border-l-2 border-outline-variant/30 pl-4 space-y-4"
          >
            <div
              v-for="reply in node.children"
              :key="reply.id"
              class="p-3 bg-surface-container-low/40 border border-outline-variant/20 rounded-xl space-y-2 relative group"
            >
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <div
                    class="w-6 h-6 rounded-full bg-secondary/10 text-secondary flex items-center justify-center font-bold text-[10px] shadow-sm"
                  >
                    {{ reply.user.charAt(0).toUpperCase() }}
                  </div>
                  <div>
                    <h5 class="text-[11px] font-bold text-on-background">
                      {{ reply.user }}
                    </h5>
                    <span
                      class="text-[9px] text-on-surface-variant dark:text-slate-300/80"
                      >{{ reply.timeAgo || "Hace un momento" }}</span
                    >
                  </div>
                </div>
                <AppActionButton
                  v-if="canDeleteComment(reply)"
                  type="button"
                  @click="deleteComment(reply.id)"
                  :loading="isDeletingComment(reply.id)"
                  icon="delete"
                  spinner-size="xs"
                  icon-class="text-xs"
                  class="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1 rounded-md opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
                  :class="{ 'opacity-100': isDeletingComment(reply.id) }"
                  title="Eliminar respuesta"
                />
              </div>
              <p
                class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed"
              >
                {{ reply.text }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Auth Intercept Modal -->
    <div
      v-if="showAuthModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm transition-all duration-300 p-4"
    >
      <div
        class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 w-full max-w-md mx-4 max-h-[90dvh] overflow-y-auto p-6 rounded-2xl shadow-2xl text-center space-y-5 transform transition-all scale-100"
      >
        <div
          class="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto shadow-inner"
        >
          <span class="material-symbols-outlined text-3xl">lock</span>
        </div>
        <div class="space-y-2">
          <h3 class="text-lg font-bold text-on-background">Acción Protegida</h3>
          <p
            class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed"
          >
            Para dar me gusta, guardar en marcadores o participar en la
            conversación respondiendo y comentando publicaciones, necesitas
            contar con una cuenta profesional en JobNet.
          </p>
        </div>
        <div class="grid grid-cols-2 gap-3 pt-2">
          <button
            @click="showAuthModal = false"
            class="bg-slate-100 hover:bg-slate-200 text-on-surface-variant dark:text-slate-300 font-bold text-xs py-2.5 px-4 rounded-xl transition"
          >
            Cancelar
          </button>
          <button
            @click="router.push('/login')"
            class="bg-primary hover:bg-primary-container text-white font-bold text-xs py-2.5 px-4 rounded-xl transition shadow-sm"
          >
            Iniciar Sesión
          </button>
        </div>
        <p class="text-[10px] text-on-surface-variant dark:text-slate-300/70">
          ¿Aún no tienes cuenta?
          <NuxtLink
            to="/register"
            class="text-primary font-bold hover:underline"
            >Registrarse</NuxtLink
          >
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAppFeedback } from "~/composables/useAppFeedback";
import { getAuthHeaders } from "~/composables/useApiClient";
import { extractApiErrorMessage } from "~/utils/apiError";
import type { Post, PostComment } from "~/types";
const { showError } = useAppFeedback();
useSeoMeta({
  title: "Publicación - JobNet",
  description: "Detalle de publicación en la comunidad profesional.",
});

const route = useRoute();
const router = useRouter();
const { data: session, status } = useAuth();

const postId = route.params.id as string;
const post = ref<Post | null>(null);
const loading = ref(true);
const showAuthModal = ref(false);

const newCommentText = ref("");
const replyingToId = ref<string | null>(null);
const replyText = ref("");
const isSubmittingComment = ref(false);
const isSubmittingReply = ref(false);
const { isPending: isDeletePending, runWithLoading: runDeleteWithLoading } =
  useActionLoading();
const isDeletingComment = (id: string) => isDeletePending(`post-comment-${id}`);

// Load post details from localStorage
const loadPost = async () => {
  loading.value = true;
  try {
    const config = useRuntimeConfig();
    const baseUrl = config.public.apiUrl || "";
    const targetUrl = baseUrl ? `${baseUrl}/posts` : "/api/posts";
    const list = await $fetch<Post[]>(targetUrl);
    post.value = list.find((p) => p.uniqueId === postId) || null;
  } catch (error) {
    console.error("Error loading post:", error);
    post.value = null;
  } finally {
    loading.value = false;
  }
};

const savePosts = (updatedList: Post[]) => {
  if (process.client) {
    localStorage.setItem("jobnet-community-posts", JSON.stringify(updatedList));
  }
};

const currentUserId = computed(() => {
  return (
    session.value?.user?.id || session.value?.user?.email || "anonymous-user"
  );
});

const isLiked = computed(() => {
  if (!post.value?.likesList) return false;
  return post.value.likesList.includes(currentUserId.value);
});

const isBookmarked = computed(() => {
  if (!post.value?.bookmarksList) return false;
  return post.value.bookmarksList.includes(currentUserId.value);
});

const { toggleLike: toggleSharedLike, toggleBookmark: toggleSharedBookmark } =
  useContentInteractions();

const toggleLike = async () => {
  if (status.value !== "authenticated") {
    showAuthModal.value = true;
    return;
  }
  if (!post.value) return;
  await toggleSharedLike(post.value, "post", { userId: currentUserId.value });
};

const toggleBookmark = async () => {
  if (status.value !== "authenticated") {
    showAuthModal.value = true;
    return;
  }
  if (!post.value) return;
  await toggleSharedBookmark(post.value, "post", {
    userId: currentUserId.value,
    onSuccess: () => updateGlobalPost(),
  });
  updateGlobalPost();
};

const updateGlobalPost = () => {
  if (!process.client) return;
  try {
    const saved = localStorage.getItem("jobnet-community-posts");
    if (!saved) return;
    const list = JSON.parse(saved);
    if (!Array.isArray(list)) return;
    const idx = list.findIndex((p: Post) => p.uniqueId === postId);
    if (idx !== -1) {
      list[idx] = post.value;
      savePosts(list);
    }
  } catch (e) {
    console.warn("No se pudo actualizar la caché local de publicaciones:", e);
  }
};

const { sharePost: sharePostUtil, shareUrl } = useShare();
const sharePost = async () => {
  if (post.value) {
    await sharePostUtil(post.value);
    updateGlobalPost();
  } else if (process.client) {
    shareUrl(window.location.href);
  }
};

// Comments counts
const commentsCount = computed(() => {
  return post.value?.comments?.length || 0;
});

// Tree assembly (Supports inline replies tree like Comuni-red)
interface CommentItem {
  id: string;
  parentId?: string | null;
  user: string;
  text: string;
  timeAgo?: string;
}

type CommentNode = CommentItem & { children: CommentNode[] };

const commentTree = computed<CommentNode[]>(() => {
  if (!post.value?.comments) return [];

  const nodes = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];

  post.value.comments.forEach((c) => {
    // Treat legacy comments without parentId as root comments
    nodes.set(String(c.id), {
      ...c,
      id: String(c.id),
      user: c.user || c.author || "Usuario",
      text: c.text || c.content || "",
      parentId: c.parentId || null,
      children: [],
    });
  });

  nodes.forEach((node) => {
    const parentId = node.parentId;
    const parent = parentId ? nodes.get(String(parentId)) : undefined;

    if (parent && parent.id !== node.id) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });

  // Sort roots: newest first
  roots.sort((a, b) => b.id.localeCompare(a.id));

  // Sort replies: oldest first
  const sortChildren = (nodesList: CommentNode[]) => {
    nodesList.sort((a, b) => a.id.localeCompare(b.id));
    nodesList.forEach((child) => sortChildren(child.children));
  };
  roots.forEach((root) => sortChildren(root.children));

  return roots;
});

// Submit a main comment
const submitComment = async () => {
  if (status.value !== "authenticated") {
    showAuthModal.value = true;
    return;
  }
  if (!newCommentText.value.trim() || !post.value || isSubmittingComment.value)
    return;
  const username = session.value?.user?.name || "Usuario Anónimo";

  isSubmittingComment.value = true;
  try {
    const created = await $fetch<PostComment>(
      `/api/posts/${post.value.uniqueId}/comment`,
      {
        method: "POST",
        headers: getAuthHeaders(),
        body: {
          author: username,
          content: newCommentText.value.trim(),
          parentId: null,
        },
      },
    );

    const updatedComments: PostComment[] = [
      ...(post.value.comments || []),
      created,
    ];
    post.value = {
      ...post.value,
      comments: updatedComments,
    };
    newCommentText.value = "";
  } catch (e) {
    console.error("Error submitting comment:", e);
    showError(
      "Comentario rechazado",
      extractApiErrorMessage(e, "Error al guardar el comentario."),
    );
  } finally {
    isSubmittingComment.value = false;
  }
};

// Reply form toggles
const toggleReplyForm = (id: string) => {
  if (status.value !== "authenticated") {
    showAuthModal.value = true;
    return;
  }
  if (replyingToId.value === id) {
    replyingToId.value = null;
  } else {
    replyingToId.value = id;
    replyText.value = "";
  }
};

// Submit inline reply
const submitReply = async (parentId: string) => {
  if (status.value !== "authenticated") {
    showAuthModal.value = true;
    return;
  }
  if (!replyText.value.trim() || !post.value || isSubmittingReply.value) return;
  const username = session.value?.user?.name || "Usuario Anónimo";

  isSubmittingReply.value = true;
  try {
    const created = await $fetch<PostComment>(
      `/api/posts/${post.value.uniqueId}/comment`,
      {
        method: "POST",
        headers: getAuthHeaders(),
        body: {
          author: username,
          content: replyText.value.trim(),
          parentId: parentId,
        },
      },
    );

    const updatedComments: PostComment[] = [
      ...(post.value.comments || []),
      created,
    ];
    post.value = {
      ...post.value,
      comments: updatedComments,
    };
    replyText.value = "";
    replyingToId.value = null;
  } catch (e) {
    console.error("Error submitting reply:", e);
    showError(
      "Respuesta rechazada",
      extractApiErrorMessage(e, "Error al guardar la respuesta."),
    );
  } finally {
    isSubmittingReply.value = false;
  }
};

// Deletion authority check
const canDeleteComment = (node: CommentNode) => {
  if (status.value !== "authenticated") return false;
  if (node.user === session.value?.user?.name) return true;
  const role = session.value?.user?.tipoUsuario?.toUpperCase();
  return role === "ADMIN" || role === "MODERATOR" || role === "MODERADOR";
};

// Delete comment (prunes entirely if alone/reply, or placeholder if it has children)
const deleteComment = async (id: string) => {
  if (!post.value?.comments) return;

  await runDeleteWithLoading(`post-comment-${id}`, async () => {
    if (!post.value?.comments) return;
    try {
      const res = await $fetch<Record<string, unknown>>(
        `/api/posts/${post.value.uniqueId}/comment/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        },
      );

      const targetIndex = post.value.comments.findIndex(
        (c) => String(c.id) === String(id),
      );

      let nextComments: PostComment[] = [...post.value.comments];

      if (targetIndex !== -1) {
        const target = nextComments[targetIndex]!;
        const isLevel2 = !!target.parentId;

        if (res?.action === "SOFT_DELETED_PARENT" || res?.isDeleted) {
          nextComments[targetIndex] = {
            ...target,
            text: "Comentario no disponible",
            user: "Eliminado",
            isDeleted: true,
          };
        } else if (isLevel2) {
          nextComments.splice(targetIndex, 1);
          const parentId = target.parentId;
          const parentIndex = nextComments.findIndex(
            (c) => String(c.id) === String(parentId),
          );
          if (parentIndex !== -1 && nextComments[parentIndex]?.isDeleted) {
            const parentHasOtherChildren = nextComments.some(
              (c) =>
                String(c.parentId) === String(parentId) && c.id !== target.id,
            );
            if (!parentHasOtherChildren) {
              nextComments.splice(parentIndex, 1);
            }
          }
        } else {
          const hasChildren = nextComments.some(
            (c) => String(c.parentId) === String(id),
          );
          if (hasChildren) {
            nextComments[targetIndex] = {
              ...target,
              text: "Comentario no disponible",
              user: "Eliminado",
              isDeleted: true,
            };
          } else {
            nextComments.splice(targetIndex, 1);
          }
        }
      } else {
        nextComments = nextComments.filter((c) => String(c.id) !== String(id));
      }

      // Re-assign object reference to trigger Vue 3 reactivity immediately
      post.value = {
        ...post.value,
        comments: nextComments,
      };
    } catch (e) {
      console.error("Error deleting comment:", e);
      showError("Error", "Error al eliminar el comentario del servidor.");
    }
  });
};

onMounted(async () => {
  await loadPost();
});
</script>

<style scoped>
.font-fill-1 {
  font-variation-settings: "FILL" 1;
}
</style>
