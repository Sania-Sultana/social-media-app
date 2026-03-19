import { getMe } from "../services/authService.js";
import { addComment, createPost, likePost, listPosts, unlikePost } from "../services/postService.js";
import { followUser, unfollowUser } from "../services/userService.js";
import { renderPostCard } from "../utils/ui.js";
import { requireAuth, wireLogoutButton } from "./common.js";

const session = requireAuth();

if (!session) {
  throw new Error("Unauthorized");
}

wireLogoutButton();

const postForm = document.getElementById("post-form");
const contentInput = document.getElementById("post-content");
const postsList = document.getElementById("posts-list");

let currentUser = session.user;
let posts = [];

async function refreshCurrentUser() {
  const data = await getMe();
  currentUser = data.user;
}

function renderPosts() {
  const followingSet = new Set(currentUser.following || []);
  postsList.innerHTML = posts
    .map((post) => renderPostCard(post, currentUser.id, { followingSet }))
    .join("");
}

async function loadPosts() {
  const data = await listPosts();
  posts = data.posts;
  renderPosts();
}

postForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const content = contentInput.value.trim();
  if (!content) {
    return;
  }
  await createPost(content);
  contentInput.value = "";
  await loadPosts();
});

postsList?.addEventListener("click", async (event) => {
  const likeBtn = event.target.closest(".js-like");
  const followBtn = event.target.closest(".js-follow");

  if (likeBtn) {
    const postId = likeBtn.dataset.postId;
    const post = posts.find((item) => item.id === postId);
    const liked = post?.likes.includes(currentUser.id);
    if (liked) {
      await unlikePost(postId);
    } else {
      await likePost(postId);
    }
    await loadPosts();
  }

  if (followBtn) {
    const userId = followBtn.dataset.userId;
    const isFollowing = (currentUser.following || []).includes(userId);
    if (isFollowing) {
      await unfollowUser(userId);
    } else {
      await followUser(userId);
    }
    await refreshCurrentUser();
    await loadPosts();
  }
});

postsList?.addEventListener("submit", async (event) => {
  const commentForm = event.target.closest(".comment-form");
  if (!commentForm) {
    return;
  }

  event.preventDefault();
  const postId = commentForm.dataset.postId;
  const input = commentForm.querySelector("input[name='comment']");
  const text = input.value.trim();
  if (!text) {
    return;
  }
  await addComment(postId, text);
  await loadPosts();
});

await refreshCurrentUser();
await loadPosts();
