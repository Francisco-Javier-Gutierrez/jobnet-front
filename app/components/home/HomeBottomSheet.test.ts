import { describe, it, expect, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import HomeBottomSheet from "./HomeBottomSheet.vue";
import type { Post } from "~/types";
import type { SheetCommentNode } from "./HomeBottomSheet.vue";

const samplePost: Post = {
  id: "post-1",
  uniqueId: "post-1",
  author: "Ana García",
  content: "Publicación de prueba",
  comments: [],
};

const sampleCommentTree: SheetCommentNode[] = [
  {
    id: "c1",
    user: "Luis Pérez",
    text: "Gran aporte",
    createdAt: "2026-11-28T12:00:00Z",
    timeAgo: "Hace 5 min",
    isDeleted: false,
    children: [],
  },
];

function mountModal(selectedPost: Post | null = samplePost) {
  return mount(HomeBottomSheet, {
    props: {
      selectedPost,
      currentUserId: "user-1",
      isBookmarked: () => false,
      isLiked: () => false,
      commentsCount: () => 1,
      commentTree: sampleCommentTree,
      canDeleteComment: () => false,
      isDragging: false,
      sheetOffset: 0,
      newCommentText: "",
      isSubmittingComment: false,
      replyingToId: null,
      replyText: "",
      isSubmittingReply: false,
    },
    global: {
      stubs: {
        PostCard: {
          props: ["post"],
          template:
            '<div data-testid="post-card-stub">{{ post.content }}</div>',
        },
        Teleport: true,
        Transition: false,
      },
    },
  });
}

describe("HomeBottomSheet.vue", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("renders bottom sheet anchored at bottom inside full-viewport backdrop", () => {
    const wrapper = mountModal(samplePost);

    const backdrop = wrapper.find('[role="dialog"]');
    expect(backdrop.exists()).toBe(true);
    expect(backdrop.attributes("aria-modal")).toBe("true");
    expect(backdrop.attributes("data-modal-active")).toBe("true");
    expect(backdrop.classes()).toContain("fixed");
    expect(backdrop.classes()).toContain("inset-0");
    expect(backdrop.classes()).toContain("items-end");
    expect(backdrop.classes()).toContain("justify-center");
    expect(backdrop.classes()).not.toContain("animate-fade-in");

    const panel = wrapper.find(".home-bottom-sheet-panel");
    expect(panel.exists()).toBe(true);
    expect(panel.classes()).toContain("rounded-t-3xl");
    expect(wrapper.find('[data-testid="post-card-stub"]').text()).toBe(
      "Publicación de prueba",
    );
  });

  it("uses Teleport to body and Vue Transition for progressive bottom-to-top open/close animations", () => {
    const wrapper = mount(HomeBottomSheet, {
      props: {
        selectedPost: samplePost,
        currentUserId: "user-1",
        isBookmarked: () => false,
        commentsCount: () => 1,
        commentTree: sampleCommentTree,
        canDeleteComment: () => false,
        newCommentText: "",
        isSubmittingComment: false,
        replyingToId: null,
        replyText: "",
        isSubmittingReply: false,
      },
      global: {
        stubs: {
          PostCard: true,
        },
      },
    });

    const teleportedDialog = document.body.querySelector('[role="dialog"]');
    expect(teleportedDialog).not.toBeNull();
    expect(wrapper.findComponent({ name: "Transition" }).exists()).toBe(true);
    wrapper.unmount();
  });

  it("emits close on backdrop click, close button click, and Escape key", async () => {
    const wrapper = mountModal(samplePost);

    await wrapper
      .find('button[aria-label="Cerrar publicación y comentarios"]')
      .trigger("click");
    await wrapper.find('[role="dialog"]').trigger("click");
    await wrapper.find('[role="dialog"]').trigger("keydown.esc");

    expect(wrapper.emitted("close")?.length).toBe(3);
  });

  it("forwards drag events and applies sheetOffset translateY while dragging", async () => {
    const wrapper = mountModal(samplePost);
    await wrapper.setProps({ isDragging: true, sheetOffset: 75 });

    const panel = wrapper.find(".home-bottom-sheet-panel");
    expect((panel.element as HTMLElement).style.transform).toBe(
      "translateY(75px)",
    );
  });

  it("does not crash when selectedPost transitions to null while closing", async () => {
    const wrapper = mountModal(samplePost);
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true);

    await wrapper.setProps({ selectedPost: null });
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
  });
});
