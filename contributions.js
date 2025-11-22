// contributions.js
// Pulls contributions for a group, shows totals, allows members to add.
// Put this file next to contributions.html (same folder).
document.getElementById("exportBtn").addEventListener("click", exportCSV);

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  deleteDoc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

/* ---------- Firebase config (use your project's config) ---------- */
const firebaseConfig = {
  apiKey: "AIzaSyAUIOcaIXcVRPBCG_95-TttwYD32yoJSG8",
  authDomain: "stokvelpro.firebaseapp.com",
  projectId: "stokvelpro",
  storageBucket: "stokvelpro.firebasestorage.app",
  messagingSenderId: "655524343942",
  appId: "1:655524343942:web:03d5ca1374a794e3ee6107"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ---------- Helpers ---------- */
const $ = id => document.getElementById(id);
const fmt = v => {
  const n = Number(v || 0);
  return "R " + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

function getParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}

/* ---------- State ---------- */
let currentUser = null;
let groupId = getParam("group") || null;
let groupDoc = null;
let unsub = null;
let membersMap = {}; // uid -> {displayName, role}

/* ---------- UI wiring ---------- */
$("backBtn").addEventListener("click", () => {
  // return to group overview (if present) or dashboard
  window.location = `group_overview.html?id=${groupId}`;
});
$("openAdd").addEventListener("click", () => $("modal").style.display = "flex");
$("cancelAdd").addEventListener("click", () => $("modal").style.display = "none");
$("saveAdd").addEventListener("click", saveContribution);
$("filterMember").addEventListener("change", renderList);
$("filterFrom").addEventListener("change", renderList);
$("filterTo").addEventListener("change", renderList);

/* ---------- Auth & init ---------- */
onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location = "index.html";
    return;
  }
  currentUser = user;

  if (!groupId) {
    alert("Missing group id. Open from Group Overview.");
    window.location = "dashboard.html";
    return;
  }

  // load group meta and members
  const gRef = doc(db, "groups", groupId);
  const gSnap = await getDoc(gRef);
  if (!gSnap.exists()) {
    alert("Group not found");
    window.location = "dashboard.html";
    return;
  }
  groupDoc = { id: gSnap.id, ...gSnap.data() };
  document.getElementById("subtitle").textContent = `Group: ${groupDoc.groupName || groupDoc.name || gSnap.id}`;
  document.getElementById("title").textContent = `Contributions — ${groupDoc.groupName || ''}`;

  // build members map & filter dropdown
  if (groupDoc.memberIds) {
    // memberIds is array of uid; try to pull simple display names from users collection (optional)
    // If you store members as objects, adapt accordingly.
    groupDoc.memberIds.forEach(uid => membersMap[uid] = { displayName: uid, role: (groupDoc.members && groupDoc.members[uid]) ? groupDoc.members[uid].role : 'member' });
  }
  // If members details exist in groupDoc.members object, use those names
  if (groupDoc.members) {
    Object.keys(groupDoc.members).forEach(uid => {
      membersMap[uid] = membersMap[uid] || {};
      membersMap[uid].displayName = groupDoc.members[uid].name || groupDoc.members[uid].displayName || uid;
      membersMap[uid].role = groupDoc.members[uid].role || membersMap[uid].role || "member";
    });
  }

  populateMemberFilter();

  // subscribe to contributions
  const cRef = collection(db, "groups", groupId, "contributions");
  const q = query(cRef, orderBy("createdAt", "desc"));

  unsub = onSnapshot(q, snap => {
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));
    renderList(items);
  }, err => {
    console.error("snapshot err", err);
    $("list").innerHTML = `<div class="empty">Failed to load: ${err.message}</div>`;
  });
});

/* ---------- UI render ---------- */
function populateMemberFilter() {
  const sel = $("filterMember");
  sel.innerHTML = `<option value="">All members</option>`;
  Object.entries(membersMap).forEach(([uid, info]) => {
    const o = document.createElement("option");
    o.value = uid;
    o.innerText = info.displayName || uid;
    sel.appendChild(o);
  });
}

let lastLoaded = []; // cache of last items received (if using onSnapshot, we pass items to renderList)
function renderList(itemsArg) {
  // itemsArg can be array passed from snapshot; if not, use cached
  const items = Array.isArray(itemsArg) ? (lastLoaded = itemsArg) : lastLoaded;
  const memberFilter = $("filterMember").value;
  const from = $("filterFrom").value;
  const to = $("filterTo").value;

  const container = $("list");
  if (!items || items.length === 0) {
    container.innerHTML = `<div class="empty">No contributions yet.</div>`;
    $("total").textContent = fmt(0);
    $("count").textContent = "0";
    return;
  }

  // apply filters
  const filtered = items.filter(it => {
    if (memberFilter && it.uid !== memberFilter) return false;
    if (from) {
      const d = it.createdAt ? (it.createdAt.toDate ? it.createdAt.toDate() : new Date(it.createdAt)) : null;
      if (!d || d < new Date(from + "T00:00:00")) return false;
    }
    if (to) {
      const d = it.createdAt ? (it.createdAt.toDate ? it.createdAt.toDate() : new Date(it.createdAt)) : null;
      if (!d || d > new Date(to + "T23:59:59")) return false;
    }
    return true;
  });

  // compute totals
  const total = filtered.reduce((s, it) => s + (Number(it.amount) || 0), 0);
  $("total").textContent = fmt(total);
  $("count").textContent = String(filtered.length);

  // render list
  container.innerHTML = "";
  filtered.forEach(it => {
    const item = document.createElement("div");
    item.className = "item";

    const left = document.createElement("div");
    left.className = "left";

    const ava = document.createElement("div");
    ava.className = "avatar";
    const display = (membersMap[it.uid] && membersMap[it.uid].displayName) || (it.displayName) || (it.uid && it.uid.substring(0,4)) || "U";
    ava.textContent = display.charAt(0).toUpperCase();

    const meta = document.createElement("div");
    meta.innerHTML = `<div style="font-weight:600">${display}</div>
                      <div class="meta-small">${(it.note || "")} · ${new Date((it.createdAt && it.createdAt.toDate) ? it.createdAt.toDate() : (it.createdAt || Date.now())).toLocaleString()}</div>`;

    left.appendChild(ava);
    left.appendChild(meta);

    const right = document.createElement("div");
    right.style.textAlign = "right";
    right.innerHTML = `<div class="amount">${fmt(it.amount)}</div>`;

    // action buttons (delete) - only if owner or admin
    const actions = document.createElement("div");
    actions.style.marginTop = "8px";

    if (currentUser && (currentUser.uid === it.uid || isCurrentUserAdmin())) {
      const del = document.createElement("button");
      del.className = "btn btn-ghost";
      del.style.fontSize="13px";
      del.textContent = "Delete";
      del.onclick = () => {
        if (confirm("Delete this contribution?")) deleteContribution(it.id);
      };
      actions.appendChild(del);
    }

    right.appendChild(actions);

    item.appendChild(left);
    item.appendChild(right);
    container.appendChild(item);
  });
}

/* ---------- Permissions helpers ---------- */
function isCurrentUserAdmin() {
  if (!groupDoc) return false;
  if (groupDoc.members && groupDoc.members[currentUser.uid]) {
    return groupDoc.members[currentUser.uid].role === "admin";
  }
  // fallback: check role in membersMap
  return membersMap[currentUser.uid] && membersMap[currentUser.uid].role === "admin";
}

/* ---------- CRUD actions ---------- */
async function saveContribution() {
  const amount = Number($("amt").value);
  const note = $("note").value.trim();

  if (!amount || amount <= 0) return alert("Enter a valid amount");

  try {
    const cRef = collection(db, "groups", groupId, "contributions");
    await addDoc(cRef, {
      uid: currentUser.uid,
      amount: Number(amount),
      note: note,
      createdAt: new Date()
    });

    $("modal").style.display = "none";
    $("amt").value = "";
    $("note").value = "";
  } catch (err) {
    console.error(err);
    alert("Failed to save: " + err.message);
  }
}

async function deleteContribution(id) {
  try {
    const dRef = doc(db, "groups", groupId, "contributions", id);
    await deleteDoc(dRef);
  } catch (err) {
    console.error(err);
    alert("Delete failed: " + err.message);
  }
}
function exportCSV() {
  if (!lastLoaded || lastLoaded.length === 0) {
    alert("No contributions to export.");
    return;
  }

  let rows = [
    ["Member", "Amount", "Note", "Date", "UID"]
  ];

  lastLoaded.forEach(item => {
    const display =
      (membersMap[item.uid] && membersMap[item.uid].displayName)
      || item.uid;

    const date = item.createdAt?.toDate
      ? item.createdAt.toDate()
      : new Date(item.createdAt);

    rows.push([
      display,
      item.amount,
      item.note || "",
      date.toLocaleString(),
      item.uid
    ]);
  });

  let csv = rows.map(r => r.join(",")).join("\n");
  let blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  let link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `stokvel_contributions_${groupId}.csv`;
  link.click();
}
