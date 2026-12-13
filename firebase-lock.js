// Google login + one device per buyer (Firebase Auth + Firestore)

// Your config, from Firebase console > Project settings > Your apps
const firebaseConfig = {
  apiKey: "AIzaSyDqC8jpOi45CqWCKyU8oR3k8nqSYSXdy1o",
  authDomain: "testing-32fc0.firebaseapp.com",
  projectId: "testing-32fc0",
  appId: "1:456760994976:web:a2fba3f64f562a48d2edc5"
};

const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";
const $ = (id) => document.getElementById(id);
const loginButton = $("lk-login");
const otherButton = $("lk-other");

function show(text, { login = false, other = false } = {}) {
  $("lk-msg").textContent = text;
  loginButton.hidden = !login;
  otherButton.hidden = !other;
}

function getDeviceId() {
  let id = localStorage.getItem("smartcl-device");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("smartcl-device", id);
  }
  return id;
}

function lock() {
  document.documentElement.classList.add("locked");
}

function unlock() {
  document.documentElement.classList.remove("locked");
  window.dispatchEvent(new Event("smartcl-unlocked")); // starts tutorial / care popup
}

async function start() {
  if (firebaseConfig.apiKey === "PASTE") {
    show("Setup needed: paste your Firebase config in firebase-lock.js");
    return;
  }
  const { initializeApp } = await import(SDK + "firebase-app.js");
  const { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } =
    await import(SDK + "firebase-auth.js");
  const { getFirestore, doc, getDocFromServer, setDoc, updateDoc } =
    await import(SDK + "firebase-firestore.js");

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" });

  loginButton.onclick = () =>
    signInWithPopup(auth, google).catch((e) =>
      show("Login failed: " + e.code, { login: true })
    );
  otherButton.onclick = () => signOut(auth);

  onAuthStateChanged(auth, async (user) => {
    lock();
    if (!user) {
      show("Sign in to continue.", { login: true });
      return;
    }
    try {
      show("Checking your purchase...");
      const ref = doc(db, "users", user.uid);
      let snap = await getDocFromServer(ref);

      // First login: create an unpaid record
      if (!snap.exists()) {
        await setDoc(ref, { email: user.email, paid: false, deviceId: "" });
        snap = await getDocFromServer(ref);
      }

      const data = snap.data();
      if (data.paid !== true) {
        show(`You need to purchase this app. Your account: ${user.email}`, { other: true });
        return;
      }

      const myDevice = getDeviceId();
      if (!data.deviceId) {
        await updateDoc(ref, { deviceId: myDevice }); // link the first device
      } else if (data.deviceId !== myDevice) {
        show("This account is already linked to another device.", { other: true });
        return;
      }
      unlock();
    } catch (e) {
      console.error(e);
      show("Could not check your purchase. Turn on internet and reopen the app.", { other: true });
    }
  });
}

start().catch((e) => {
  console.error(e);
  show("Could not load. Turn on internet and reopen the app.");
});
