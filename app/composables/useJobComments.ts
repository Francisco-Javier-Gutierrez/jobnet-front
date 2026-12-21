import { useRuntimeConfig } from "#imports";
import { useAuth } from "#imports";
import { useAppFeedback } from "#imports";
import { useActionLoading } from "~/composables/useActionLoading";
import { getAuthHeaders } from "~/composables/useApiClient";
import { useConfirmDialog } from "~/composables/useConfirmDialog";
import { extractApiErrorMessage } from "~/utils/apiError";

interface CommentData {
  id: string;
  parentId?: string | null;
  text: string;
  createdAt: string;
  user: string;
}

type CommentNode = CommentData & { children: CommentNode[] };

export interface JobRefLike {
  value?: Record<string, unknown> | null;
}

export function useJobComments(jobId: string, jobRef: JobRefLike) {
  const config = useRuntimeConfig();
  const { data: session, status } = useAuth();

  const commentsList = ref<CommentData[]>([]);
  const totalComments = ref(0);
  const newCommentText = ref("");
  const replyContentText = ref("");
  const replyingToCommentId = ref<string | null>(null);
  const isCreatingComment = ref(false);
  const { isPending: isDeletePending, runWithLoading: runDeleteWithLoading } =
    useActionLoading();
  const {
    isOpen: confirmOpen,
    isConfirming,
    title: confirmTitle,
    message: confirmMessage,
    confirmText,
    cancelText,
    variant: confirmVariant,
    openConfirm,
    closeConfirm,
    handleConfirm,
  } = useConfirmDialog();
  const isDeletingComment = (commentId: string) =>
    isDeletePending(`job-comment-${commentId}`);

  const canDeleteComment = (c: CommentData): boolean => {
    if (status.value !== "authenticated") return false;
    if (
      c.user === session.value?.user?.name ||
      c.user === session.value?.user?.email
    )
      return true;
    const role = session.value?.user?.tipoUsuario?.toUpperCase();
    return role === "ADMIN" || role === "MODERATOR" || role === "MODERADOR";
  };

  const commentTree = computed<CommentNode[]>(() => {
    const nodes = new Map<string, CommentNode>();
    const roots: CommentNode[] = [];

    commentsList.value.forEach((c) => {
      nodes.set(c.id, { ...c, children: [] });
    });

    nodes.forEach((node) => {
      const parentId = node.parentId;
      const parent = parentId ? nodes.get(parentId) : undefined;

      if (parent && parent.id !== node.id) {
        parent.children.push(node);
      } else {
        roots.push(node);
      }
    });

    roots.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const sortChildren = (nodeList: CommentNode[]) => {
      nodeList.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
      nodeList.forEach((child) => sortChildren(child.children));
    };

    roots.forEach((root) => sortChildren(root.children));
    return roots;
  });

  const loadComments = async () => {
    try {
      const fetchedJob = await $fetch<Record<string, unknown>>(
        `${config.public.apiUrl}/jobs/${jobId}`,
      );
      const rawComments = fetchedJob?.comments;
      commentsList.value = Array.isArray(rawComments)
        ? (rawComments as CommentData[])
        : [];
      totalComments.value = commentsList.value.length;
    } catch (e) {
      console.error("Error loading comments:", e);
    }
  };

  const saveCommentsToLocalStorage = () => {
    if (jobRef.value) {
      jobRef.value.comments = commentsList.value;
    }
  };

  const submitComment = async () => {
    if (!newCommentText.value.trim()) return;
    isCreatingComment.value = true;
    const username = session.value?.user?.name || "Usuario Anónimo";

    try {
      const created = await $fetch<CommentData>(`/api/jobs/${jobId}/comment`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: {
          author: username,
          content: newCommentText.value.trim(),
          parentId: null,
        },
      });

      commentsList.value.push(created);
      saveCommentsToLocalStorage();
      newCommentText.value = "";
      totalComments.value = commentsList.value.length;
    } catch (e) {
      console.error("Error submitting comment:", e);
      const { showError } = useAppFeedback();
      showError(
        "Comentario rechazado",
        extractApiErrorMessage(e, "Error al guardar el comentario."),
      );
    } finally {
      isCreatingComment.value = false;
    }
  };

  const toggleReplyForm = (commentId: string) => {
    if (replyingToCommentId.value === commentId) {
      replyingToCommentId.value = null;
    } else {
      replyingToCommentId.value = commentId;
      replyContentText.value = "";
    }
  };

  const submitReply = async (parentCommentId: string) => {
    if (!replyContentText.value.trim()) return;
    isCreatingComment.value = true;
    const username = session.value?.user?.name || "Usuario Anónimo";

    try {
      const created = await $fetch<CommentData>(`/api/jobs/${jobId}/comment`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: {
          author: username,
          content: replyContentText.value.trim(),
          parentId: parentCommentId,
        },
      });

      commentsList.value.push(created);
      saveCommentsToLocalStorage();
      replyContentText.value = "";
      replyingToCommentId.value = null;
      totalComments.value = commentsList.value.length;
    } catch (e) {
      console.error("Error submitting reply:", e);
      const { showError } = useAppFeedback();
      showError(
        "Respuesta rechazada",
        extractApiErrorMessage(e, "Error al guardar la respuesta."),
      );
    } finally {
      isCreatingComment.value = false;
    }
  };

  const deleteComment = (commentId: string) => {
    openConfirm({
      title: "Eliminar comentario",
      message: "¿Estás seguro de que deseas eliminar este comentario?",
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "danger",
      onConfirm: async () => {
        await runDeleteWithLoading(`job-comment-${commentId}`, async () => {
          try {
            await $fetch(
              `/api/jobs/${jobId}/comment/${encodeURIComponent(commentId)}`,
              {
                method: "DELETE",
                headers: getAuthHeaders(),
              },
            );

            const idsToRemove = new Set<string>();
            const queue = [commentId];

            while (queue.length > 0) {
              const currentId = queue.shift();
              if (!currentId) continue;
              idsToRemove.add(currentId);
              commentsList.value
                .filter((c) => c.parentId === currentId)
                .forEach((child) => queue.push(child.id));
            }

            commentsList.value = commentsList.value.filter(
              (c) => !idsToRemove.has(c.id),
            );
            saveCommentsToLocalStorage();
            totalComments.value = commentsList.value.length;
          } catch (e) {
            console.error("Error deleting comment:", e);
            const { showError } = useAppFeedback();
            showError("Error", "No se pudo eliminar el comentario.");
          }
        });
      },
    });
  };

  const formatDate = (isoString: string): string => {
    if (!isoString) return "N/A";
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return "N/A";
      return d.toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (e) {
      return "N/A";
    }
  };

  return {
    commentsList,
    totalComments,
    newCommentText,
    replyContentText,
    replyingToCommentId,
    isCreatingComment,
    commentTree,
    loadComments,
    submitComment,
    toggleReplyForm,
    submitReply,
    deleteComment,
    isDeletingComment,
    canDeleteComment,
    formatDate,
    confirmOpen,
    isConfirming,
    confirmTitle,
    confirmMessage,
    confirmText,
    cancelText,
    confirmVariant,
    closeConfirm,
    handleConfirm,
  };
}
