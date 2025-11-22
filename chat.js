import { initializeApp }
  from "https://www.gstatic.com/firebasejs/10.12.3/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  orderBy,
  query,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

import {
  getAuth,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyAUIOcaIXcVRPBCG_95-TttwYD32yoJSG8",
  authDomain: "stokvelpro.firebaseapp.com",
  projectId: "stokvelpro",
  storageBucket: "stokvelpro.firebasestorage.app",
  messagingSenderId: "655524343942",
  appId: "1:655524343942:web:03d5ca1374a794e3ee6107"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth();

// Read group ID from URL
const url = new URL(window.location.href);
const groupId = url.searchParams.get("gid");

const messagesRef = collection(db, `groups/${groupId}/messages`);

let currentUser = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  currentUser = user;
  loadMessages();
});

// Load chat messages in realtime
function loadMessages() {
  const q = query(messagesRef, orderBy("timestamp", "asc"));

  onSnapshot(q, (snapshot) => {
    const msgDiv = document.getElementById("messages");
    msgDiv.innerHTML = "";

    snapshot.forEach((doc) => {
      const msg = doc.data();

      const bubble = document.createElement("div");
      bubble.className = "msg " + (msg.uid === currentUser.uid ? "mine" : "theirs");

      bubble.innerHTML = `
        <div class="sender">${msg.userName}</div>
        <div>${msg.text}</div>
      `;

      msgDiv.appendChild(bubble);
    });

    // Auto scroll to bottom
    msgDiv.scrollTop = msgDiv.scrollHeight;
  });
}
bubble.onclick = () => openProfile(msg.uid);
import { doc, getDoc } 
  from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

async function openProfile(uid) {
  const drawer = document.getElementById("profileDrawer");
  const name = document.getElementById("drawerName");
  const phone = document.getElementById("drawerPhone");
  const role = document.getElementById("drawerRole");
  const contrib = document.getElementById("drawerContribution");

  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) return;

  const data = snap.data();

  name.innerHTML = `<strong>${data.name}</strong>`;
  phone.innerHTML = data.phone;
  role.innerHTML = `Role: ${data.role}`;
  contrib.innerHTML = `Contributed: R${data.totalContributed || 0}`;

  drawer.classList.add("active");
}
document.getElementById("viewProfileBtn").onclick = () => {
  window.location.href = "profile.html?uid=" + uid;
};




// Sending a message
document.getElementById("sendBtn").onclick = sendMessage;

document.getElementById("msgInput").addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendMessage();
});

async function sendMessage() {
  const text = document.getElementById("msgInput").value.trim();
  if (!text) return;

  await addDoc(messagesRef, {
    text,
    uid: currentUser.uid,
    userName: currentUser.phoneNumber,
    timestamp: serverTimestamp()
  });

  document.getElementById("msgInput").value = "";
}
