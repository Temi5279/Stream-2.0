// Counts visits in aggregate (no names, no ids) and records when a member joined and last visited.
// Used by the admin page. One tiny write per visit session.
import { auth, onAuthStateChanged, db, doc, setDoc } from "./firebase.js";
import { increment } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

var day = new Date().toISOString().slice(0, 10);   // UTC date, like 2026-12-01
function once(key) { try { if (sessionStorage.getItem(key)) return false; sessionStorage.setItem(key, "1"); return true; } catch (e) { return true; } }
var done = false;

function run(user) {
  if (done) return; done = true;
  if (once("stream-count")) {
    setDoc(doc(db, "stats", day), { sessions: increment(1), signedIn: increment(user ? 1 : 0) }, { merge: true }).catch(function () {});
  }
  if (user && once("stream-seen")) {
    var data = { lastSeen: day };
    if (user.metadata && user.metadata.creationTime) data.joined = new Date(user.metadata.creationTime).toISOString();
    setDoc(doc(db, "users", user.uid), data, { merge: true }).catch(function () {});
  }
}
onAuthStateChanged(auth, function (u) { run(u); });
setTimeout(function () { run(null); }, 5000);
