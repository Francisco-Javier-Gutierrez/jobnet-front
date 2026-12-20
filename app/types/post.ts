export interface PostComment {
  id?: string;
  uniqueId?: string;
  commentId?: string;
  parentId?: string | null;
  author?: string;
  user?: string;
  authorId?: string;
  authorUuid?: string;
  authorAvatar?: string;
  fotoPerfil?: string;
  content?: string;
  text?: string;
  createdAt?: string;
  timeAgo?: string;
  isDeleted?: boolean;
  replies?: PostComment[];
}

export interface Post {
  id?: string;
  uniqueId?: string;
  author?: string;
  authorId?: string;
  authorUuid?: string;
  userId?: string;
  authorAvatar?: string;
  fotoPerfil?: string;
  role?: string;
  tipoUsuario?: string;
  tipo?: string;
  type?: string;
  isCompany?: boolean;
  isVacancy?: boolean;
  content?: string;
  media?: string;
  pdfUrl?: string;
  pdfName?: string;
  createdAt?: string;
  liked?: boolean;
  isLiked?: boolean;
  likes?: number;
  likesList?: string[];
  likedBy?: string[];
  likes_list?: string[];
  comments?: PostComment[];
  commentsCount?: number;
  sharesCount?: number;
  bookmarked?: boolean;
  bookmarks?: string[];
  bookmarksList?: string[];
  bookmarkedBy?: string[];
  savedBy?: string[];
  bookmarksCount?: number;
  isBookmarked?: boolean;
}
