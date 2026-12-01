// Put on pages used by members and/or guests. Allows guest viewing when REQUIRE_LOGIN is false,
// loads member data when signed in, and provides StreamRequireSignIn() for account-only actions.
import { auth, onAuthStateChanged, signOut, REQUIRE_LOGIN } from "./firebase.js";
import { pull } from "./sync.js";

var root = new URL("./", import.meta.url);
var welcome = new URL("welcome/", root).href;
var GUEST_KEY = "stream-guest-id";

function reveal() {
  document.documentElement.classList.remove("auth-wait");
}

function hasProfile(uid) {
  try {
    return JSON.parse(localStorage.getItem("stream-profiles:" + uid) || "[]").length > 0;
  } catch (e) {
    return true;
  }
}

function onProfilesPage() {
  return /\/profiles\/?$/.test(location.pathname);
}

function getOrCreateGuestId() {
  try {
    var existing = localStorage.getItem(GUEST_KEY);
    if (existing) return existing;
    var created = "guest_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(GUEST_KEY, created);
    return created;
  } catch (e) {
    return "guest";
  }
}

// Call this when a guest taps an account-only feature (My List, Profiles, Cross-device sync, etc.)
window.StreamRequireSignIn = function (returnTo) {
  try {
    if (returnTo) sessionStorage.setItem("stream-return-to", returnTo);
    else sessionStorage.setItem("stream-return-to", location.href);
  } catch (e) {}
  location.href = welcome;
};

onAuthStateChanged(auth, async function (user) {
  if (!user && REQUIRE_LOGIN) {
    location.replace(welcome);
    return;
  }

  var isGuest = !user;
  window.StreamUser = user || null;
  window.StreamIsGuest = isGuest;
  window.StreamGuestId = isGuest ? getOrCreateGuestId() : null;

  if (user) {
    try {
      localStorage.setItem("stream-uid", user.uid);
    } catch (e) {}
  }

  var name = user
    ? (user.displayName || (user.email || "").split("@")[0] || "Member")
    : "Guest";

  document.querySelectorAll("[data-user-name]").forEach(function (el) {
    el.textContent = name;
  });
  document.querySelectorAll("[data-user-email]").forEach(function (el) {
    el.textContent = user ? (user.email || "") : "Watching as Guest (local save only)";
  });
  document.querySelectorAll("[data-user-initial]").forEach(function (el) {
    el.textContent = name.charAt(0).toUpperCase();
  });

  // Toggle any elements marked with data-guest-only or data-auth-only
  document.querySelectorAll("[data-guest-only]").forEach(function (el) {
    el.hidden = !isGuest;
  });
  document.querySelectorAll("[data-auth-only]").forEach(function (el) {
    el.hidden = isGuest;
  });

  if (user) {
    // Bring this account's data onto the device (waits up to 3.5 seconds on slow data)
    var p = pull(user.uid);
    var changed = await Promise.race([
      p,
      new Promise(function (r) {
        setTimeout(function () {
          r(null);
        }, 3500);
      })
    ]);
    if (changed === null) {
      p.then(function (c) {
        var done = false;
        try {
          done = sessionStorage.getItem("stream-resync");
        } catch (e) {}
        if (c && !done) {
          try {
            sessionStorage.setItem("stream-resync", "1");
          } catch (e) {}
          location.reload();
        }
      });
    }
  }

  reveal();
  window.dispatchEvent(new CustomEvent("stream:user", { detail: { user: user || null, isGuest: isGuest } }));

  if (user && !hasProfile(user.uid) && !onProfilesPage() && window.Stream && Stream.profileSetup) {
    Stream.profileSetup();
  }
  if (typeof window.StreamIntro === "function") {
    window.StreamIntro(user);
  }
});

// Gate elements marked with [data-requires-auth] when clicked by a guest
document.addEventListener("click", function (e) {
  if (e.target.closest("[data-signout]")) {
    signOut(auth).then(function () {
      location.replace(welcome);
    });
    return;
  }

  var gated = e.target.closest("[data-requires-auth]");
  if (gated && window.StreamIsGuest) {
    e.preventDefault();
    e.stopPropagation();
    window.StreamRequireSignIn();
  }
});
