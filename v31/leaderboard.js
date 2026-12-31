// =========================================================================
// LEADERBOARD: points earned this month by members who chose to join
// The Google script adds up the points, so everyone sees the same board.
// If the script doesn't know the leaderboard yet, nothing is shown.
// =========================================================================
const BOARD_SHOWN = 10;
const BOARD_STALE_MS = 5 * 60 * 1000;

let board = null;
let boardOwner = "";
let boardLoadedAt = 0;
let boardBusy = false;

function boardPart(id) {
  return document.getElementById(`board-${id}`);
}

function ordinal(place) {
  const lastTwo = place % 100;
  const ending = lastTwo > 10 && lastTwo < 14 ? "th" : ["th", "st", "nd", "rd"][place % 10] || "th";
  return `${place}${ending}`;
}

function countPoints(points) {
  return `${points} ${points === 1 ? "point" : "points"}`;
}

async function askLeaderboard(payload) {
  const owner = localStorage.getItem("iron_pulse_username");
  const result = await callScript(payload);
  if (result.status !== "success") throw new Error(result.message);
  // Someone else may have logged in on this phone while we waited
  if (localStorage.getItem("iron_pulse_username") !== owner) return;
  board = result;
  boardOwner = owner;
  boardLoadedAt = Date.now();
  renderLeaderboard();
}

async function syncLeaderboard() {
  try {
    await askLeaderboard({ action: "getLeaderboard" });
  } catch (err) {
    console.warn("Leaderboard not loaded:", err);
  }
}

// After something that can earn points was saved, so the new points show right away
function updateBoardPoints() {
  if (board?.joined) syncLeaderboard();
}

function refreshLeaderboard() {
  if (isLoggedIn() && !boardBusy && Date.now() - boardLoadedAt > BOARD_STALE_MS) syncLeaderboard();
}

function renderBoardRows() {
  const list = boardPart("rows");
  list.innerHTML = "";
  const addRow = row => {
    const item = el("li", row.me ? "me" : "");
    item.append(el("b", "", row.place), el("span", "", row.me ? `${row.name} (you)` : row.name), el("small", "", countPoints(row.points)));
    list.appendChild(item);
  };
  board.rows.slice(0, BOARD_SHOWN).forEach(addRow);
  const mine = board.rows.findIndex(row => row.me);
  if (mine >= BOARD_SHOWN) {
    if (mine > BOARD_SHOWN) list.appendChild(el("li", "gap", "..."));
    addRow(board.rows[mine]);
  }
}

function renderLeaderboard() {
  const ready = Boolean(board) && isLoggedIn() && boardOwner === localStorage.getItem("iron_pulse_username");
  const row = document.getElementById("today-board");
  boardPart("card").style.display = ready ? "" : "none";
  row.style.display = "none";
  if (!ready) return;

  const canSee = board.joined || board.isCoach;
  boardPart("title").textContent = canSee ? `${board.month} leaderboard` : "Join the leaderboard?";
  boardPart("join").style.display = canSee ? "none" : "";
  boardPart("view").style.display = canSee ? "" : "none";
  boardPart("leave").style.display = board.joined ? "" : "none";
  boardPart("suggested").textContent = board.suggestedName;
  document.querySelectorAll("#board-card button").forEach(button => { button.disabled = boardBusy; });

  if (!canSee) {
    if (localStorage.getItem(memberKey("noboard"))) return;
    row.style.display = "";
    setRow("today-board", "Leaderboard", "Tap to join", 0, () => showTab("progress"));
    return;
  }

  boardPart("note").textContent = board.rows.length
    ? `Points earned this month. Everyone starts at zero on ${board.nextMonth} 1.`
    : "Nobody has joined yet.";
  boardPart("rules").textContent = "10 points for each day you come to a booked session, 5 for each day you log food, " +
    `and up to ${board.maxGoalPoints} a month for your goals. Only members who joined are shown.`;
  renderBoardRows();

  row.style.display = "";
  const mine = board.rows.find(item => item.me);
  const top = board.rows.length ? board.rows[0].points : 0;
  const tied = mine && board.rows.filter(item => item.place === mine.place).length > 1;
  setRow("today-board", "Leaderboard",
    !mine ? "See the board" : mine.points === 0 ? "No points yet" : `${tied ? "Tied for" : "You're"} ${ordinal(mine.place)}`,
    mine && top ? mine.points / top * 100 : 0, () => showTab("progress"));
}

async function changeLeaderboard(payload, done) {
  if (boardBusy) return;
  const status = boardPart("status");
  boardBusy = true;
  status.textContent = "Saving...";
  renderLeaderboard();
  try {
    await askLeaderboard(payload);
    status.textContent = "";
    showToast(done);
  } catch (err) {
    console.error("Leaderboard not changed:", err);
    // Messages from our script are written for members. Anything else is a connection problem.
    status.textContent = /nickname/.test(err.message) ? err.message : "We couldn't save that. Please check your connection and try again.";
  }
  boardBusy = false;
  renderLeaderboard();
}

document.querySelectorAll('[name="board-name"]').forEach(choice => choice.addEventListener("change", () => {
  const nickname = boardPart("nickname");
  nickname.hidden = choice.value !== "nickname";
  if (!nickname.hidden) nickname.focus();
}));

boardPart("join").addEventListener("submit", event => {
  event.preventDefault();
  const wantsNickname = document.querySelector('[name="board-name"]:checked').value === "nickname";
  const nickname = wantsNickname ? boardPart("nickname").value.trim() : "";
  if (wantsNickname && !nickname) {
    boardPart("status").textContent = "Please type a nickname.";
    return;
  }
  changeLeaderboard({ action: "joinLeaderboard", nickname }, "You're on the leaderboard");
});

// Takes the invitation off Today. It stays under Progress.
boardPart("later").addEventListener("click", () => {
  localStorage.setItem(memberKey("noboard"), "1");
  showTab("today");
});

boardPart("leave").addEventListener("click", () => {
  if (confirm("Leave the leaderboard? Other members won't see you on it. You can join again any time.")) {
    localStorage.setItem(memberKey("noboard"), "1");
    changeLeaderboard({ action: "leaveLeaderboard" }, "You left the leaderboard");
  }
});
