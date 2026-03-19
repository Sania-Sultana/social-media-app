import { register } from "../services/authService.js";
import { showMessage } from "../utils/ui.js";
import { redirectIfAuthenticated } from "./common.js";

redirectIfAuthenticated();

const form = document.getElementById("register-form");
const message = document.getElementById("message");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const username = document.getElementById("username")?.value?.trim();
  const email = document.getElementById("email")?.value?.trim();
  const password = document.getElementById("password")?.value;

  try {
    await register({ username, email, password });
    showMessage(message, "Registration successful. Please login.");
    form.reset();
    setTimeout(() => {
      window.location.href = "./login.html";
    }, 600);
  } catch (error) {
    showMessage(message, error.message, true);
  }
});
