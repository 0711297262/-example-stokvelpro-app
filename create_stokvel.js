import {
  doc,
  setDoc,
  collection,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

onAuthStateChanged(window.auth, async (user) => {
  if (!user) {
    alert("Not logged in.");
    window.location.href = "index.html";
    return;
  }

  const createBtn = document.getElementById("createBtn");

  createBtn.addEventListener("click", async () => {
    const name = document.getElementById("groupName").value.trim();
    const amount = document.getElementById("contribution").value.trim();
    const description = document.getElementById("description").value.trim();

    if (!name || !amount) {
      alert("Please fill in all fields.");
      return;
    }

    try {
      // Create main group document
      const groupRef = await addDoc(collection(window.db, "groups"), {
        name,
        contributionAmount: Number(amount),
        description,
        createdAt: serverTimestamp(),
        createdBy: user.uid,
        adminId: user.uid,
        membersCount: 1,
        status: "active"
      });

      // Add user to members subcollection
      await setDoc(doc(window.db, "groups", groupRef.id, "members", user.uid), {
        uid: user.uid,
        name: user.phoneNumber,
        role: "admin",
        joinedAt: serverTimestamp(),
        contributionsTotal: 0,
        payoutsReceived: 0
      });

      // Add group ID to user's profile
      await setDoc(
        doc(window.db, "users", user.uid),
        {
          groups: [groupRef.id]
        },
        { merge: true }
      );

      alert("Stokvel created successfully!");
      window.location.href = "dashboard.html";

    } catch (error) {
      console.error(error);
      alert("Error creating stokvel.");
    }
  });
});
monthlyAmount: Number(document.getElementById("monthlyAmountInput").value),
monthlyDueDay: Number(document.getElementById("monthlyDueInput").value)
