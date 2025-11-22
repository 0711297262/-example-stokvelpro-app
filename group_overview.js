/* ----------------------------
   Record Contribution (Updated)
   ---------------------------- */

window.openAddContribution = function() {
  const sel = document.getElementById('contribMember');
  sel.innerHTML = '';

  if (!groupData || !groupData.members) {
    sel.innerHTML = '<option>No members</option>';
  } else {
    groupData.members.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.uid;
      opt.textContent = `${m.name || m.phone} ${m.role === 'admin' ? '· Admin' : ''}`;
      sel.appendChild(opt);
    });
  }

  document.getElementById('contribAmount').value = '';
  document.getElementById('contribNote').value = '';
  document.getElementById('addContributionModal').style.display = 'flex';
};

window.closeAddContribution = function() {
  document.getElementById('addContributionModal').style.display = 'none';
};

async function submitContribution() {
  try {
    const memberUid = document.getElementById('contribMember').value;
    const amount = Number(document.getElementById('contribAmount').value);
    const note = document.getElementById('contribNote').value;

    if (!memberUid) return alert('Select a member');
    if (!amount || amount <= 0) return alert('Enter a valid amount');

    showTempToast('Recording contribution…');

    const groupRef = doc(db, 'groups', groupId);

    const contribObj = {
      uid: memberUid,
      amount: amount,
      note: note || '',
      date: serverTimestamp()
    };

    // Add to contributions array
    await updateDoc(groupRef, {
      contributions: arrayUnion(contribObj)
    });

    // Add to transactions subcollection
    await addDoc(collection(groupRef, 'transactions'), {
      uid: memberUid,
      amount: amount,
      type: 'recorded_contribution',
      note: note,
      date: serverTimestamp(),
      recordedBy: auth.currentUser.uid
    });

    closeAddContribution();
    showTempToast('Contribution recorded', 'success');

    // refresh UI
    loadGroup(groupId, auth.currentUser.uid);

  } catch (err) {
    console.error(err);
    alert('Failed to record contribution');
  }
}
// Add this to group_overview.js

import { getFirestore, collection, query, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";
const db = getFirestore(); // reuse or ensure consistent with your app

// Call this during init (after you have groupId)
window.loadContributions = function(groupId){
  const contribContainer = document.getElementById('contributionsList') || document.getElementById('recentActivity') || null;
  if(!contribContainer) return;

  // unsubscribe previous if exists
  if(window.__contrib_unsub) {
    try { window.__contrib_unsub(); } catch(e){}
    window.__contrib_unsub = null;
  }

  const q = query(collection(db, 'groups', groupId, 'contributions'), orderBy('createdAt','desc'));
  window.__contrib_unsub = onSnapshot(q, snap => {
    const items = [];
    let total = 0;
    snap.forEach(doc => {
      const d = doc.data();
      items.push(d);
      total += Number(d.amount || 0);
    });

    // Render top 5 in group overview (customize selector)
    if(contribContainer) {
      contribContainer.innerHTML = '';
      const listToShow = items.slice(0, 8);
      listToShow.forEach(i=>{
        const el = document.createElement('div');
        el.style.padding = '8px 0';
        el.style.borderBottom = '1px dashed rgba(15,23,42,0.04)';
        el.innerHTML = `<div style="font-weight:600">${i.memberName || i.uid}</div><div style="color:var(--muted);font-size:12px">${i.note || ''} • ${i.createdAt?.toDate ? i.createdAt.toDate().toLocaleString() : ''}</div><div style="margin-top:6px;font-weight:700">R ${Number(i.amount).toLocaleString()}</div>`;
        contribContainer.appendChild(el);
      });
    }

    // update total display if present
    const totalEl = document.getElementById('totalContrib');
    if(totalEl) totalEl.textContent = total.toLocaleString();
  }, err=>{
    console.error('Contrib listener error', err);
  });
};
