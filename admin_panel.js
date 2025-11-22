/* ------------------------------------------
   ADMIN PANEL — STOKVEL PRO
   Firestore schema (new):

   groups/{groupId} {
      groupName: string,
      createdBy: string,
      memberIds: [uid, uid, ...],
      members: [
        { uid: "...", role: "admin" | "member" }
      ]
   }
------------------------------------------- */

import {
  getFirestore,
  doc,
  getDoc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js";

// Firebase
const db = getFirestore();
const auth = getAuth();

// Helpers
function el(id) {
  return document.getElementById(id);
}

// Get groupId from URL
const params = new URLSearchParams(window.location.search);
const groupId = params.get("id");

if (!groupId) {
  alert("Missing group ID");
  window.location = "dashboard.html";
}

// ---------------------------
// Load Group + Members
// ---------------------------
async function loadAdminPanel() {
  const user = auth.currentUser;
  if (!user) return (window.location = "index.html");

  const docRef = doc(db, "groups", groupId);
  const snap = await getDoc(docRef);

  if (!snap.exists()) {
    alert("Group not found");
    window.location = "dashboard.html";
    return;
  }

  const group = snap.data();
  const members = group.members || [];

  // Display list
  const list = el("membersList");
  list.innerHTML = "";

  members.forEach((m) => {
    const isSelf = m.uid === user.uid;
    const isCreator = group.createdBy === m.uid;

    const row = document.createElement("div");
    row.className = "memberItem";

    row.innerHTML = `
      <div class="left">
        <div class="avatar">${m.uid.charAt(0)}</div>
        <div>
          <div class="name">${m.uid}</div>
          <div class="roleTag">${m.role}</div>
        </div>
      </div>

      <div class="actions">
        ${
          isCreator
            ? `<span class="creatorTag">Creator</span>`
            : `
          <button class="btnSmall" onclick="promote('${m.uid}')">Promote</button>
          <button class="btnSmall danger" onclick="removeMember('${m.uid}')">Remove</button>`
        }
      </div>
    `;

    list.appendChild(row);
  });
}

document.addEventListener("DOMContentLoaded", loadAdminPanel);

// ---------------------------
// Show Confirm Sheet
// ---------------------------
function showConfirm(msg, onConfirm) {
  const sheet = el("confirmSheet");
  el("confirmMessage").textContent = msg;

  sheet.style.display = "flex";

  el("confirmYes").onclick = () => {
    sheet.style.display = "none";
    onConfirm();
  };
  el("confirmCancel").onclick = () => {
    sheet.style.display = "none";
  };
}

// ---------------------------
// Promote Member (Admin Only)
// ---------------------------
async function promote(uid) {
  showConfirm("Promote this member to admin?", async () => {
    const ref = doc(db, "groups", groupId);
    const snap = await getDoc(ref);
    const group = snap.data();

    const updated = group.members.map((m) =>
      m.uid === uid ? { ...m, role: "admin" } : m
    );

    await updateDoc(ref, { members: updated });

    alert("Member promoted");
    loadAdminPanel();
  });
}

// ---------------------------
// Remove Member
// ---------------------------
async function removeMember(uid) {
  showConfirm("Remove this member from the stokvel?", async () => {
    const ref = doc(db, "groups", groupId);
    const snap = await getDoc(ref);
    const group = snap.data();

    const updatedMembers = group.members.filter((m) => m.uid !== uid);
    const updatedMemberIds = group.memberIds.filter((id) => id !== uid);

    await updateDoc(ref, {
      members: updatedMembers,
      memberIds: updatedMemberIds
    });

    alert("Member removed");
    loadAdminPanel();
  });
}
