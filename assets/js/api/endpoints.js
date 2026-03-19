export const endpoints = {
  auth: {
    register: "/api/auth/register",
    login: "/api/auth/login"
  },
  users: {
    me: "/api/users/me",
    byId: (userId) => `/api/users/${userId}`,
    posts: (userId) => `/api/users/${userId}/posts`,
    follow: (userId) => `/api/users/${userId}/follow`
  },
  posts: {
    list: "/api/posts",
    create: "/api/posts",
    like: (postId) => `/api/posts/${postId}/likes`,
    comments: (postId) => `/api/posts/${postId}/comments`
  }
};
