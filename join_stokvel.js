// join_stokvel.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js";
import {
  getFirestore,
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  arrayUnion,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

/* ---------- Firebase config (same as your project) ---------- */
const firebaseConfig = {
  apiKey: "AIzaSyAUIOcaIXcVRPBCG_95-TttwYD32yoJSG8",
  authDomain: "stokvelpro.firebaseapp.com",
  projectId: "stokvelpro",
  storageBucket: "stokvelpro.firebasestorage.app",
  messagingSenderId: "655524343942",
  appId: "1:655524343942:web:03d5ca1374a794e3ee6107",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ---------- UI refs ---------- */
const groupCodeInput = document.getElementById("groupCode");
const joinBtn = document.getElementById("joinBtn");
const backBtn = document.getElementById("backBtn");
const feedback = document.getElementById("feedback");
const errorBox = document.getElementById("error");

function showFeedback(txt){ feedback.textContent = txt; errorBox.style.display='none'; }
function showError(txt){ errorBox.style.display='block'; errorBox.textContent = txt; feedback.textContent=''; }

/* ---------- require auth ---------- */
let currentUser = null;
onAuthStateChanged(auth, (user) => {
  if (!user) {
    // if not logged in, send straight to login
    window.location.href = "index.html";
    return;
  }
  currentUser = user;
});

/* ---------- join logic ---------- */
joinBtn.addEventListener("click", async () => {
  errorBox.style.display = "none";
  const raw = (groupCodeInput.value || "").trim().toUpperCase();
  if (!raw || raw.length < 4) { showError("Enter a valid group code."); return; }
  if (!currentUser) { showError("Not signed in."); return; }

  showFeedback("Looking up group…");

  try {
    // find group by groupCode field
    const q = query(collection(db, "groups"), where("groupCode", "==", raw));
    const snap = await getDocs(q);

    if (snap.empty) {
      showError("No group found with that code.");
      return;
    }

    // assume first match (codes should be unique)
    const groupDoc = snap.docs[0];
    const groupId = groupDoc.id;
    const groupData = groupDoc.data();

    showFeedback(`Found group: ${groupData.groupName} — checking membership...`);

    // check if user already exists in subcollection groups/{groupId}/members/{uid}
    const memberRef = doc(db, "groups", groupId, "members", currentUser.uid);
    const memberSnap = await getDoc(memberRef);

    if (memberSnap.exists()) {
      showFeedback("You're already a member of this group. Redirecting...");
      setTimeout(()=> window.location.href = "dashboard.html", 1000);
      return;
    }

    // Add member doc in subcollection (preferred structure)
    await setDoc(memberRef, {
      uid: currentUser.uid,
      name: currentUser.displayName || currentUser.phoneNumber || "",
      phone: currentUser.phoneNumber || "",
      role: "member",
      joinedAt: serverTimestamp(),
      profileImage: ""
    });

    // Also update top-level group doc members array and membersCount (if used)
    try {
      await updateDoc(doc(db, "groups", groupId), {
        members: arrayUnion(currentUser.uid),
        membersCount: (groupData.membersCount || 0) + 1
      });
    } catch (e) {
      // silently ignore if update fails (older schema). Not critical.
      console.warn("Could not update group top-level members array/count:", e);
    }

    // Update user's profile with this group
    try {
      await updateDoc(doc(db, "users", currentUser.uid), {
        groups: arrayUnion(groupId)
      });
    } catch (e) {
      // if user doc missing, create minimal doc
      await setDoc(doc(db, "users", currentUser.uid), {
        phone: currentUser.phoneNumber || "",
        name: currentUser.displayName || currentUser.phoneNumber || "",
        groups: [groupId],
        createdAt: serverTimestamp()
      }, { merge: true });
    }

    showFeedback("Joined successfully — redirecting to dashboard...");
    setTimeout(()=> window.location.href = "dashboard.html", 900);

  } catch (err) {
    console.error(err);
    showError(err.message || "Failed to join group. Try again.");
  }
});

/* back button */
backBtn.addEventListener("click", ()=> window.location.href = "dashboard.html");

/* allow Enter key */
groupCodeInput.addEventListener("keypress", (e)=>{
  if (e.key === "Enter") joinBtn.click();
});
