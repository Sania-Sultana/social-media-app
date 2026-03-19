import { clearSession, getSession } from "../utils/session.js";

export function requireAuth() {
  const session = getSession();
  if (!session?.token) {
    window.location.href = "./login.html";
    return null;
  }
  return session;
}

export function redirectIfAuthenticated() {
  const session = getSession();
  if (session?.token) {
    window.location.href = "./feed.html";
  }
}

export function wireLogoutButton(buttonId = "logout-btn") {
  const logoutBtn = document.getElementById(buttonId);
  if (!logoutBtn) {
    return;
  }
  logoutBtn.addEventListener("click", () => {
    clearSession();
    window.location.href = "./login.html";
  });
}
