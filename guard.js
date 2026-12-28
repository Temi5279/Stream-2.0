// Removes the initial auth-wait state and exposes local user info to Stream.whenUser().
import { auth, onAuthStateChanged, signOut } from "./firebase.js";

document.documentElement.classList.remove("auth-wait");

onAuthStateChanged(auth, (user) => {
  window.StreamUser = user || null;
  window.dispatchEvent(new Event("stream:user"));
});

window.addEventListener("stream:signout", async (e) => {
  await signOut(auth);
  if (e && e.detail && e.detail.forgot && e.detail.uid) {
    try { localStorage.removeItem("stream-pin:" + e.detail.uid); } catch {}
  }
  location.href = "/";
});
