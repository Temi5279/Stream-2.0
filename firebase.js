// Local stub for Firebase auth/firestore used when running without external Firebase config.
const STORE_KEY = "stream-local-user";
const listeners = new Set();

function readUser() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeUser(u) {
  try {
    if (u) localStorage.setItem(STORE_KEY, JSON.stringify(u));
    else localStorage.removeItem(STORE_KEY);
  } catch {}
}

function notify() {
  listeners.forEach((cb) => {
    try { cb(auth.currentUser); } catch {}
  });
}

export const auth = {
  get currentUser() {
    return readUser();
  },
};

export function onAuthStateChanged(_auth, callback) {
  listeners.add(callback);
  setTimeout(() => callback(auth.currentUser), 0);
  return () => listeners.delete(callback);
}

export async function signOut() {
  writeUser(null);
  try { localStorage.removeItem("stream-uid"); } catch {}
  notify();
}

export async function signInLocal({ name, email }) {
  const user = {
    uid: "local-" + (email || "guest").toLowerCase().replace(/[^a-z0-9]/g, ""),
    displayName: name || (email || "Viewer").split("@")[0],
    email: email || "",
    providerData: [{ providerId: "password" }],
    metadata: { creationTime: new Date().toISOString() },
  };
  writeUser(user);
  try { localStorage.setItem("stream-uid", user.uid); } catch {}
  notify();
  return user;
}

export async function updateProfile(user, data) {
  const cur = readUser() || user || {};
  const next = Object.assign({}, cur, data);
  writeUser(next);
  notify();
}

export async function sendPasswordResetEmail() {
  return true;
}

export async function deleteUser() {
  await signOut();
}

export async function reauthenticateWithPopup() {
  return true;
}

export async function reauthenticateWithCredential() {
  return true;
}

export const EmailAuthProvider = {
  credential(email, password) {
    return { providerId: "password", email, password };
  },
};

export class GoogleAuthProvider {
  constructor() {
    this.providerId = "google.com";
  }
}

export const db = { __mock: true };

export function doc(_db, col, id) {
  return { col, id };
}

export async function setDoc(ref, data) {
  try {
    localStorage.setItem(`stream-doc:${ref.col}:${ref.id}`, JSON.stringify(data));
  } catch {}
}

export async function deleteDoc(ref) {
  try {
    localStorage.removeItem(`stream-doc:${ref.col}:${ref.id}`);
  } catch {}
}

export function friendlyError(err) {
  return (err && err.message) || "Something went wrong. Please try again.";
}
