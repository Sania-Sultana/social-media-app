export function showMessage(element, text, isError = false) {
  if (!element) {
    return;
  }
  element.textContent = text;
  element.style.color = isError ? "#b91c1c" : "#065f46";
}

function formatDate(value) {
  const date = new Date(value);
  return date.toLocaleString();
}

export function renderPostCard(post, currentUserId, options = {}) {
  const isLiked = post.likes.includes(currentUserId);
  const canFollow = post.author && post.author.id !== currentUserId;
  const amFollowing = options.followingSet?.has(post.author?.id);
  const followButton = canFollow
    ? `<button class="btn small js-follow" data-user-id="${post.author.id}">${amFollowing ? "Unfollow" : "Follow"}</button>`
    : "";

  const commentsHtml = post.comments
    .map(
      (comment) =>
        `<div class="comment"><strong>${comment.author?.username || "Unknown"}</strong>: ${comment.text}</div>`
    )
    .join("");

  return `
    <article class="post" data-post-id="${post.id}">
      <div class="post-meta">
        <span><strong>${post.author?.username || "Unknown"}</strong></span>
        <span>${formatDate(post.createdAt)}</span>
      </div>
      <div>${post.content}</div>
      <div class="post-actions">
        <button class="btn small js-like" data-post-id="${post.id}">${isLiked ? "Unlike" : "Like"} (${post.likes.length})</button>
        ${followButton}
      </div>
      <div class="comments">
        <div class="muted">Comments (${post.comments.length})</div>
        <div>${commentsHtml || "<div class='muted'>No comments yet.</div>"}</div>
        <form class="comment-form" data-post-id="${post.id}">
          <input type="text" name="comment" placeholder="Write a comment" required />
          <button class="btn small" type="submit">Comment</button>
        </form>
      </div>
    </article>
  `;
}
