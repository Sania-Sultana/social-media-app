import { getMe } from "../services/authService.js";
import { getPostsByUser } from "../services/userService.js";
import { renderPostCard } from "../utils/ui.js";
import { requireAuth, wireLogoutButton } from "./common.js";

const session = requireAuth();

if (!session) {
  throw new Error("Unauthorized");
}

wireLogoutButton();

const profileCard = document.getElementById("profile-card");
const userPosts = document.getElementById("user-posts");

function renderProfile(user) {
  profileCard.innerHTML = `
    <h2>${user.username}</h2>
    <div class="muted">${user.email}</div>
    <p>${user.bio || "No bio yet."}</p>
    <div class="profile-stats">
      <span>Followers: ${user.followers.length}</span>
      <span>Following: ${user.following.length}</span>
    </div>
  `;
}

function renderUserPosts(posts, currentUserId, followingSet) {
  userPosts.innerHTML = posts.length
    ? posts.map((post) => renderPostCard(post, currentUserId, { followingSet })).join("")
    : "<div class='muted'>No posts yet.</div>";
}

const meData = await getMe();
const me = meData.user;
renderProfile(me);

const postsData = await getPostsByUser(me.id);
renderUserPosts(postsData.posts, me.id, new Set(me.following || []));
