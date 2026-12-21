import { useUploadStore } from "~/stores/upload";
import { useAppFeedback } from "~/composables/useAppFeedback";
import { useAuth } from "#imports";
import { useShare } from "#imports";
import { useActionLoading } from "~/composables/useActionLoading";
import { getAuthHeaders } from "~/composables/useApiClient";
import { extractApiErrorMessage } from "~/utils/apiError";

import type { Post, Job, PostComment } from "~/types";
import {
  getItemLikesCount,
  type ContentItem,
} from "~/composables/useContentInteractions";

export function useJobFeeds() {
  const { showError, showInfo } = useAppFeedback();
  const { data: session, status } = useAuth();
  const { sharePost, shareJob } = useShare();

  const postsLoading = ref(true);
  const isPublishing = ref(false);
  const isSubmittingComment = ref(false);
  const isSubmittingReply = ref(false);
  const showAuthModal = ref(false);
  const { isPending: isDeletePending, runWithLoading: runDeleteWithLoading } =
    useActionLoading();
  const isDeletingComment = (id: string) =>
    isDeletePending(`feed-comment-${id}`);

  // State for post creation files
  const selectedImageFile = ref<File | null>(null);
  const selectedPdfFile = ref<File | null>(null);
  const newPostContent = ref("");
  const previewImage = ref<string | null>(null);
  const previewPdf = ref<string | null>(null);
  const previewPdfName = ref("");
  const imageInput = ref<HTMLInputElement | null>(null);
  const pdfInput = ref<HTMLInputElement | null>(null);

  // Unified reactive feed items
  const feedItems = ref<ContentItem[]>([]);
  const postsList = ref<Post[]>([]);

  const currentUserId = computed(() => {
    return (
      session.value?.user?.id || session.value?.user?.email || "anonymous-user"
    );
  });

  const isLiked = (item: ContentItem) => {
    if (!item.likesList) return false;
    return item.likesList.includes(currentUserId.value);
  };

  const isBookmarked = (item: ContentItem) => {
    if (!item.bookmarksList) return false;
    return item.bookmarksList.includes(currentUserId.value);
  };

  const likesCount = (item: ContentItem) => {
    return item.likesList ? item.likesList.length : getItemLikesCount(item);
  };

  // Select image
  const triggerImageSelect = () => {
    imageInput.value?.click();
  };
  const revokePreviewImage = () => {
    if (previewImage.value?.startsWith("blob:")) {
      URL.revokeObjectURL(previewImage.value);
    }
    previewImage.value = null;
  };

  const handleImageSelect = (e: Event) => {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      const file = target.files[0];
      if (!file) return;
      const isAllowedImage =
        /^image\/(png|jpeg|webp|gif)$/i.test(file.type) ||
        /\.(png|jpe?g|webp|gif)$/i.test(file.name);
      if (!isAllowedImage) {
        showInfo(
          "Formato no admitido",
          "Solo se permiten imágenes JPG, PNG, WebP o GIF (SVG no permitido).",
        );
        target.value = "";
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showError(
          "Límite de Tamaño Excedido",
          "La imagen supera el límite máximo permitido de 5MB.",
        );
        target.value = "";
        return;
      }
      revokePreviewImage();
      selectedImageFile.value = file;
      previewImage.value = URL.createObjectURL(file); // Instant browser local URL!

      // Clear PDF
      selectedPdfFile.value = null;
      previewPdf.value = null;
      previewPdfName.value = "";
    }
  };

  // Select PDF
  const triggerPdfSelect = () => {
    pdfInput.value?.click();
  };
  const handlePdfSelect = (e: Event) => {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      const file = target.files[0];
      if (!file) return;
      if (file.type !== "application/pdf") {
        showInfo("Notificación", "Por favor selecciona un archivo PDF.");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showError(
          "Límite de Tamaño Excedido",
          "El archivo PDF supera el límite máximo permitido de 5MB.",
        );
        target.value = "";
        return;
      }
      selectedPdfFile.value = file;
      previewPdf.value = "pdf-selected";
      previewPdfName.value = file.name;

      // Clear Image
      selectedImageFile.value = null;
      revokePreviewImage();
    }
  };

  // Clear attachment
  const clearAttachment = () => {
    selectedImageFile.value = null;
    selectedPdfFile.value = null;
    revokePreviewImage();
    previewPdf.value = null;
    previewPdfName.value = "";
    if (imageInput.value) imageInput.value.value = "";
    if (pdfInput.value) pdfInput.value.value = "";
  };

  // Load Posts through the authenticated same-origin Nitro proxy
  const loadPosts = async () => {
    try {
      const data = await $fetch<unknown>("/api/posts", {
        headers: getAuthHeaders(),
      });
      const record =
        data && typeof data === "object"
          ? (data as { data?: unknown })
          : undefined;
      postsList.value = Array.isArray(data)
        ? (data as Post[])
        : Array.isArray(record?.data)
          ? (record.data as Post[])
          : [];
    } catch (error) {
      console.error("Error loading posts:", error);
      postsList.value = [];
    }
  };

  const savePostsToLocalStorage = () => {
    if (process.client) {
      localStorage.setItem(
        "jobnet-community-posts",
        JSON.stringify(postsList.value),
      );
    }
  };

  const buildFeed = () => {
    feedItems.value = postsList.value.map((post) => ({
      ...post,
      newCommentText: "",
      showPreview: false,
    }));
    if (selectedPost.value) {
      const updatedPost = feedItems.value.find(
        (p) => p.uniqueId === selectedPost.value?.uniqueId,
      );
      if (updatedPost) {
        selectedPost.value = updatedPost;
      }
    }

    feedItems.value.sort((a, b) => {
      return (
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime()
      );
    });
  };

  // Publish Post with S3 uploads and API POST
  const publishPost = async () => {
    if (
      !newPostContent.value.trim() &&
      !selectedImageFile.value &&
      !selectedPdfFile.value
    )
      return;
    isPublishing.value = true;

    let mediaUrl = "";
    let pdfUrl = "";

    const uploadStore = useUploadStore();

    if (selectedImageFile.value) {
      const res = await uploadStore.uploadFile(
        selectedImageFile.value,
        "posts",
      );
      if (res.success) {
        mediaUrl = res.url;
      } else {
        showError("Error", "Error al subir la imagen a S3: " + res.error);
        isPublishing.value = false;
        return;
      }
    }

    if (selectedPdfFile.value) {
      const res = await uploadStore.uploadFile(selectedPdfFile.value, "posts");
      if (res.success) {
        pdfUrl = res.url;
      } else {
        showError("Error", "Error al subir el archivo PDF a S3: " + res.error);
        isPublishing.value = false;
        return;
      }
    }

    const author = session.value?.user?.name || "Usuario JobNet";
    let role = "Candidato";
    const userRole = session.value?.user?.tipoUsuario;
    if (userRole === "ORGANIZACION") {
      role = "Organización";
    } else if (userRole === "ADMIN") {
      role = "Admin";
    } else if (userRole === "MODERATOR" || userRole === "MODERADOR") {
      role = "Moderador";
    }

    const newPostPayload = {
      author,
      role,
      authorUuid: currentUserId.value,
      content: newPostContent.value.trim(),
      media: mediaUrl || undefined,
      pdfUrl: pdfUrl || undefined,
      pdfName: previewPdfName.value || undefined,
    };

    try {
      const createdPost = await $fetch<Post>("/api/posts", {
        method: "POST",
        headers: getAuthHeaders(),
        body: newPostPayload,
      });
      postsList.value.unshift(createdPost);
      buildFeed();
      newPostContent.value = "";
      clearAttachment();
    } catch (e) {
      console.error("Error publishing post:", e);
      showError(
        "Publicación rechazada",
        extractApiErrorMessage(
          e,
          "Error al publicar la publicación en el servidor.",
        ),
      );
    } finally {
      isPublishing.value = false;
    }
  };

  const { toggleLike: toggleSharedLike, toggleBookmark: toggleSharedBookmark } =
    useContentInteractions();

  const toggleLike = async (item: ContentItem) => {
    if (status.value !== "authenticated") {
      showAuthModal.value = true;
      return;
    }
    await toggleSharedLike(item, undefined, { userId: currentUserId.value });
  };

  const toggleBookmark = async (item: ContentItem) => {
    if (status.value !== "authenticated") {
      showAuthModal.value = true;
      return;
    }
    await toggleSharedBookmark(item, undefined, {
      userId: currentUserId.value,
    });
  };

  // Bottom Sheet state
  const selectedPost = ref<ContentItem | null>(null);
  const newCommentText = ref("");
  const replyingToId = ref<string | null>(null);
  const replyText = ref("");

  const startY = ref(0);
  const isDragging = ref(false);
  const sheetOffset = ref(0);

  const onDragStart = (clientY: number) => {
    startY.value = clientY;
    isDragging.value = true;
  };

  const onDragMove = (clientY: number) => {
    if (!isDragging.value) return;
    const diff = clientY - startY.value;
    if (diff > 0) {
      sheetOffset.value = diff;
    }
  };

  const onDragEnd = () => {
    if (!isDragging.value) return;
    isDragging.value = false;
    if (sheetOffset.value > 150) {
      closeBottomSheet();
    }
    sheetOffset.value = 0;
  };

  const onTouchStart = (event: TouchEvent) =>
    onDragStart(event.touches[0]?.clientY ?? 0);
  const onTouchMove = (event: TouchEvent) =>
    onDragMove(event.touches[0]?.clientY ?? 0);
  const onTouchEnd = () => onDragEnd();

  const onMouseDown = (event: MouseEvent) => {
    event.preventDefault();
    onDragStart(event.clientY);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  };

  const onMouseMove = (event: MouseEvent) => onDragMove(event.clientY);
  const onMouseUp = () => {
    onDragEnd();
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
  };

  const commentsCount = (postItem: ContentItem | null | undefined) =>
    postItem?.comments?.length || 0;

  const closeBottomSheet = () => {
    selectedPost.value = null;
    newCommentText.value = "";
    replyingToId.value = null;
    replyText.value = "";
    sheetOffset.value = 0;
  };

  const navigateToPost = (postId: string) => {
    selectedPost.value =
      feedItems.value.find((p) => p.uniqueId === postId) || null;
  };

  const handleSharePost = async (post: Post) => {
    await sharePost(post);
  };

  const handleShareJob = async (job: Job) => {
    await shareJob(job);
  };

  interface CommentNode extends PostComment {
    id: string;
    children: CommentNode[];
  }

  const commentTree = computed<CommentNode[]>(() => {
    if (!selectedPost.value?.comments) return [];

    const nodes = new Map<string, CommentNode>();
    const roots: CommentNode[] = [];

    selectedPost.value.comments.forEach((c) => {
      nodes.set(String(c.id), {
        ...c,
        id: String(c.id),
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

    roots.sort((a, b) => b.id.localeCompare(a.id));

    const sortChildren = (nodesList: CommentNode[]) => {
      nodesList.sort((a, b) => a.id.localeCompare(b.id));
      nodesList.forEach((child) => sortChildren(child.children));
    };
    roots.forEach((root) => sortChildren(root.children));

    return roots;
  });

  const submitComment = async () => {
    if (status.value !== "authenticated") {
      showAuthModal.value = true;
      return;
    }
    if (
      !newCommentText.value.trim() ||
      !selectedPost.value ||
      isSubmittingComment.value
    )
      return;
    const username = session.value?.user?.name || "Usuario Anónimo";

    isSubmittingComment.value = true;
    try {
      const isJob =
        selectedPost.value.isVacancy ||
        selectedPost.value.tipo === "VACANTE" ||
        selectedPost.value.type === "VACANCY";
      const endpoint = isJob
        ? `/api/jobs/${selectedPost.value.id || selectedPost.value.uniqueId}/comment`
        : `/api/posts/${selectedPost.value.uniqueId || selectedPost.value.id}/comment`;

      const created = await $fetch<PostComment>(endpoint, {
        method: "POST",
        headers: getAuthHeaders(),
        body: {
          author: username,
          content: newCommentText.value.trim(),
          parentId: null,
        },
      });

      const updatedComments: PostComment[] = [
        ...(selectedPost.value.comments || []),
        created,
      ];
      selectedPost.value = {
        ...selectedPost.value,
        comments: updatedComments,
      };
      newCommentText.value = "";

      const selectedId = selectedPost.value.uniqueId || selectedPost.value.id;
      const postInList = postsList.value.find(
        (p) => (p.uniqueId || p.id) === selectedId,
      );
      if (postInList) {
        postInList.comments = updatedComments;
      }
      buildFeed();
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

  const submitReply = async (parentId: string) => {
    if (status.value !== "authenticated") {
      showAuthModal.value = true;
      return;
    }
    if (
      !replyText.value.trim() ||
      !selectedPost.value ||
      isSubmittingReply.value
    )
      return;
    const username = session.value?.user?.name || "Usuario Anónimo";

    isSubmittingReply.value = true;
    try {
      const isJob =
        selectedPost.value.isVacancy ||
        selectedPost.value.tipo === "VACANTE" ||
        selectedPost.value.type === "VACANCY";
      const endpoint = isJob
        ? `/api/jobs/${selectedPost.value.id || selectedPost.value.uniqueId}/comment`
        : `/api/posts/${selectedPost.value.uniqueId || selectedPost.value.id}/comment`;

      const created = await $fetch<PostComment>(endpoint, {
        method: "POST",
        headers: getAuthHeaders(),
        body: {
          author: username,
          content: replyText.value.trim(),
          parentId: parentId,
        },
      });

      const updatedComments: PostComment[] = [
        ...(selectedPost.value.comments || []),
        created,
      ];
      selectedPost.value = {
        ...selectedPost.value,
        comments: updatedComments,
      };
      replyText.value = "";
      replyingToId.value = null;

      const selectedId = selectedPost.value.uniqueId || selectedPost.value.id;
      const postInList = postsList.value.find(
        (p) => (p.uniqueId || p.id) === selectedId,
      );
      if (postInList) {
        postInList.comments = updatedComments;
      }
      buildFeed();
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

  const canDeleteComment = (node: CommentNode | PostComment) => {
    if (status.value !== "authenticated") return false;
    if (node.user === session.value?.user?.name) return true;
    const role = session.value?.user?.tipoUsuario?.toUpperCase();
    return role === "ADMIN" || role === "MODERATOR" || role === "MODERADOR";
  };

  const deleteComment = async (id: string) => {
    if (!selectedPost.value?.comments) return;
    await runDeleteWithLoading(`feed-comment-${id}`, async () => {
      if (!selectedPost.value?.comments) return;
      try {
        const isJob =
          selectedPost.value.isVacancy ||
          selectedPost.value.tipo === "VACANTE" ||
          selectedPost.value.type === "VACANCY";
        const endpoint = isJob
          ? `/api/jobs/${selectedPost.value.id || selectedPost.value.uniqueId}/comment/${encodeURIComponent(id)}`
          : `/api/posts/${selectedPost.value.uniqueId || selectedPost.value.id}/comment/${encodeURIComponent(id)}`;

        const res = await $fetch<{ action?: string; isDeleted?: boolean }>(
          endpoint,
          {
            method: "DELETE",
            headers: getAuthHeaders(),
          },
        );

        const targetIndex = selectedPost.value.comments.findIndex(
          (c) => String(c.id) === String(id),
        );

        let nextComments: PostComment[] = [...selectedPost.value.comments];

        if (targetIndex !== -1) {
          const target = nextComments[targetIndex];
          if (!target) return;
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
            const parentComment = nextComments[parentIndex];
            if (
              parentIndex !== -1 &&
              parentComment &&
              parentComment.isDeleted
            ) {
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
          nextComments = nextComments.filter(
            (c) => String(c.id) !== String(id),
          );
        }

        selectedPost.value = {
          ...selectedPost.value,
          comments: nextComments,
        };

        const selectedId = selectedPost.value.uniqueId || selectedPost.value.id;
        const postInList = postsList.value.find(
          (p) => (p.uniqueId || p.id) === selectedId,
        );
        if (postInList) {
          postInList.comments = nextComments;
        }
        buildFeed();
      } catch (e) {
        console.error("Error deleting comment:", e);
        showError("Error", "Error al eliminar el comentario del servidor.");
      }
    });
  };

  onMounted(async () => {
    postsLoading.value = true;
    try {
      await loadPosts();
      buildFeed();
    } finally {
      postsLoading.value = false;
    }
  });

  onUnmounted(() => {
    revokePreviewImage();
  });

  return {
    postsLoading,
    isPublishing,
    isSubmittingComment,
    isSubmittingReply,
    showAuthModal,
    selectedImageFile,
    selectedPdfFile,
    newPostContent,
    previewImage,
    previewPdf,
    previewPdfName,
    imageInput,
    pdfInput,
    feedItems,
    postsList,
    currentUserId,
    selectedPost,
    newCommentText,
    replyingToId,
    replyText,
    startY,
    isDragging,
    sheetOffset,
    commentTree,
    isLiked,
    isBookmarked,
    likesCount,
    triggerImageSelect,
    handleImageSelect,
    triggerPdfSelect,
    handlePdfSelect,
    clearAttachment,
    loadPosts,
    savePostsToLocalStorage,
    buildFeed,
    publishPost,
    toggleLike,
    toggleBookmark,
    onDragStart,
    onDragMove,
    onDragEnd,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onMouseDown,
    onMouseMove,
    onMouseUp,
    commentsCount,
    closeBottomSheet,
    navigateToPost,
    handleSharePost,
    handleShareJob,
    submitComment,
    toggleReplyForm,
    submitReply,
    canDeleteComment,
    deleteComment,
    isDeletingComment,
  };
}
