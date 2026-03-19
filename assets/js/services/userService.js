import { endpoints } from "../api/endpoints.js";
import { request } from "../api/http.js";
import { authHeader } from "../utils/session.js";

export async function getUserById(userId) {
  return request(endpoints.users.byId(userId), { method: "GET" });
}

export async function getPostsByUser(userId) {
  return request(endpoints.users.posts(userId), { method: "GET" });
}

export async function followUser(userId) {
  return request(endpoints.users.follow(userId), {
    method: "POST",
    headers: authHeader()
  });
}

export async function unfollowUser(userId) {
  return request(endpoints.users.follow(userId), {
    method: "DELETE",
    headers: authHeader()
  });
}
