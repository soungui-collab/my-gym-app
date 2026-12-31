// =========================================================================
// GYM DOOR: an Unlock button for members who were given door access
// The Google script decides who can open the door and when. This only asks.
// If the script doesn't know the door yet, or says no, nothing is shown.
// =========================================================================
const DOOR_STALE_MS = 5 * 60 * 1000;
const DOOR_NOTE_MS = 15 * 1000;

let door = null;
let doorOwner = "";
let doorLoadedAt = 0;
let doorBusy = false;
let doorNote = "";
let doorNoteTimer = null;

async function syncDoor() {
  const owner = localStorage.getItem("iron_pulse_username");
  try {
    const result = await callScript({ action: "getDoor" });
    // Someone else may have logged in on this phone while we waited
    if (localStorage.getItem("iron_pulse_username") !== owner) return;
    door = result.status === "success" && result.allowed ? result : null;
    doorOwner = owner;
    doorLoadedAt = Date.now();
    renderDoor();
  } catch (err) {
    console.warn("Door access not loaded:", err);
  }
}

function renderDoor() {
  const ready = Boolean(door) && isLoggedIn() && doorOwner === localStorage.getItem("iron_pulse_username");
  document.getElementById("door-card").style.display = ready ? "" : "none";
  if (!ready) return;
  const button = document.getElementById("door-btn");
  button.disabled = doorBusy;
  button.textContent = doorBusy ? "Opening the door..." : "Unlock the gym door";
  document.getElementById("door-note").textContent = doorBusy ? "Listen for the lock, then pull the door."
    : doorNote || door.hours || "Only tap this when you're at the door.";
}

function showDoorNote(text) {
  doorNote = text;
  clearTimeout(doorNoteTimer);
  doorNoteTimer = setTimeout(() => { doorNote = ""; renderDoor(); }, DOOR_NOTE_MS);
}

// The script checks that the phone is at the gym. The place is read only on a tap, and never kept.
function readPlace() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject({ code: 2 });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      reject,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 20000 }
    );
  });
}

async function openGymDoor() {
  if (doorBusy || !confirm(door.anywhere
    ? "Unlock the gym door now, even if you're not there? Anyone outside can walk in while it's unlocked. It locks again after a few seconds."
    : "Are you at the gym door? It will unlock for a few seconds.")) return;
  doorBusy = true;
  doorNote = "";
  renderDoor();
  let place = null;
  if (door.nearby) {
    try {
      place = await readPlace();
    } catch (err) {
      showDoorNote(err.code === 1
        ? "The door only opens at the gym, so the app needs your location. Allow it for this app in your phone's settings, then tap again."
        : "Your phone couldn't find where you are. Check that location is on, then tap again.");
      doorBusy = false;
      renderDoor();
      return;
    }
  }
  try {
    const result = await callScript({ action: "unlockDoor", place });
    if (result.status !== "success") {
      showDoorNote(result.message);
      syncDoor(); // Door access may have been turned off
    } else {
      showDoorNote(result.door === "already_open" ? "The door is already open. Come on in."
        : result.locked ? "The door was opened and has locked again." : "The door was opened. Please make sure it's closed behind you.");
    }
  } catch (err) {
    console.error("Door not confirmed:", err);
    showDoorNote("We couldn't confirm that. Try the door, then tap again if it's still locked.");
  }
  doorBusy = false;
  renderDoor();
}

document.getElementById("door-btn").addEventListener("click", openGymDoor);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && isLoggedIn() && !doorBusy && Date.now() - doorLoadedAt > DOOR_STALE_MS) syncDoor();
});
