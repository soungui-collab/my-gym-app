// =========================================================================
// PROGRESS, GOALS, BADGES, ALERTS, REMINDERS, QUESTIONNAIRE, SUGGESTION BOX AND PLANS
// Goals and badges are kept on the phone and copied to the member sheet,
// so they follow the member to a new phone.
// =========================================================================
const POINTS = { booking: 10, foodDay: 5, goalUpdate: 5, goalReached: 50 };
const POINTS_PER_LEVEL = 100;
const ALERT_REFRESH_MS = 60000;
const REMINDER_WINDOW_MS = 48 * 60 * 60 * 1000;

const BADGES = [
  { id: "first-booking", icon: "🎟️", name: "First booking", need: 1, stat: "bookings" },
  { id: "ten-bookings", icon: "🔥", name: "10 bookings", need: 10, stat: "bookings" },
  { id: "fifty-bookings", icon: "🏆", name: "50 bookings", need: 50, stat: "bookings" },
  { id: "goal-setter", icon: "🎯", name: "Goal set", need: 1, stat: "goalsSet" },
  { id: "goal-reached", icon: "⭐", name: "Goal reached", need: 1, stat: "goalsReached" },
  { id: "food-week", icon: "🍏", name: "7 days of food logged", need: 7, stat: "foodDays" }
];

function memberKey(kind) {
  const user = localStorage.getItem("iron_pulse_username") || "anon";
  return `iron_pulse_${kind}_${user.replace(/[^a-zA-Z0-9]/g, '')}`;
}

function readList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch (err) {
    return [];
  }
}

function saveList(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
}

function isLoggedIn() {
  return Boolean(localStorage.getItem("iron_pulse_username"));
}

function clearMemberProgressData() {
  ["goals", "badges", "upcoming", "fooddays", "workout", "photo", "noboard"].forEach(kind => localStorage.removeItem(memberKey(kind)));
}

// Small helper so member text is always added as text, never as page code
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function openUpgradeModal(id) {
  document.getElementById(id).style.display = "flex";
}

function closeUpgradeModal(id) {
  document.getElementById(id).style.display = "none";
}

// ---------- Saving to the member sheet ----------
let progressSaveTimer = null;
let questionnaireState = "none";

// Deleted goals stay in the list, marked deleted, so another phone doesn't bring them back
function activeGoals() {
  return readList(memberKey("goals")).filter(goal => !goal.deleted);
}

function saveGoals(goals) {
  saveList(memberKey("goals"), goals);
  scheduleProgressSave();
}

function saveBadges(badges) {
  if (JSON.stringify(badges) === JSON.stringify(readList(memberKey("badges")))) return;
  saveList(memberKey("badges"), badges);
  scheduleProgressSave();
}

function scheduleProgressSave() {
  clearTimeout(progressSaveTimer);
  progressSaveTimer = setTimeout(pushProgress, 1500);
}

function pushProgress() {
  if (!isLoggedIn()) return;
  callScript({
    action: "saveProgress",
    goals: readList(memberKey("goals")),
    badges: readList(memberKey("badges"))
  }).then(updateBoardPoints).catch(err => console.warn("Progress will be saved next time the app opens:", err));
}

// Keeps the newest version of each goal, and every badge from either place
function mergeGoals(mine, saved) {
  const byId = new Map();
  [...saved, ...mine].forEach(goal => {
    const other = byId.get(goal.id);
    if (!other || (goal.changed || 0) > (other.changed || 0)) byId.set(goal.id, goal);
  });
  return [...byId.values()].sort((a, b) => b.id - a.id);
}

function mergeBadges(mine, saved) {
  const byId = new Map();
  [...saved, ...mine].forEach(badge => {
    const other = byId.get(badge.id);
    byId.set(badge.id, { id: badge.id, seen: Boolean(badge.seen || other?.seen) });
  });
  return [...byId.values()];
}

async function syncProgressFromCloud() {
  if (!isLoggedIn()) return;
  syncLeaderboard();
  syncDoor();
  try {
    const result = await callScript({ action: "getProgress" });
    if (result.status !== "success" || !isLoggedIn()) return;

    const goals = mergeGoals(readList(memberKey("goals")), result.goals);
    const badges = mergeBadges(readList(memberKey("badges")), result.badges);
    saveList(memberKey("goals"), goals);
    saveList(memberKey("badges"), badges);
    localStorage.setItem(memberKey("fooddays"), result.foodDays);
    if (JSON.stringify([goals, badges]) !== JSON.stringify([result.goals, result.badges])) scheduleProgressSave();

    if (typeof result.photo === "string") showSavedPhoto(result.photo);
    questionnaireState = result.questionnaire;
    document.getElementById("open-questionnaire-btn").style.display = questionnaireState === "none" ? "none" : "";
    showReminderChoice(result.reminders, result.hasEmail);
    renderProgress();
  } catch (err) {
    console.warn("Using the progress saved on this phone:", err);
  }
}

// ---------- Email reminders ----------
function showReminderChoice(choice, hasEmail) {
  const button = document.getElementById("email-reminders-btn");
  button.style.display = "block";
  button.dataset.choice = choice;
  button.disabled = !hasEmail;
  button.textContent = hasEmail
    ? `Email reminders: ${choice === "off" ? "Off" : "On"}`
    : "No email on file for reminders. Ask your coach to add it.";
}

async function toggleEmailReminders() {
  const button = document.getElementById("email-reminders-btn");
  const wanted = button.dataset.choice === "off" ? "on" : "off";
  button.disabled = true;
  try {
    const result = await callScript({ action: "setReminders", reminders: wanted });
    if (result.status !== "success") throw new Error(result.message);
    button.dataset.choice = result.reminders;
  } catch (err) {
    console.error("Reminder choice not saved:", err);
    alert("We couldn't save that. Please try again in a moment.");
  }
  showReminderChoice(button.dataset.choice, true);
}

// ---------- Profile picture ----------
const PHOTO_SIZE = 192;

function showPhoto(photo) {
  document.querySelectorAll(".member-photo").forEach(image => { image.src = photo || "logo-192.png"; });
  document.getElementById("photo-remove").style.display = photo ? "" : "none";
}

function showSavedPhoto(photo) {
  localStorage.setItem(memberKey("photo"), photo);
  document.querySelectorAll(".photo-btn").forEach(button => { button.disabled = false; });
  showPhoto(photo);
}

// Cuts the middle square out of a picture and makes it small
async function makeSquarePhoto(file) {
  const image = new Image();
  image.src = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  await image.decode();
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_SIZE;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  pen.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  return canvas.toDataURL("image/jpeg", 0.8);
}

async function savePhoto(getPhoto) {
  const status = document.getElementById("photo-status");
  const buttons = [document.getElementById("photo-input"), document.getElementById("photo-remove")];
  buttons.forEach(button => { button.disabled = true; });
  status.textContent = "Saving...";
  try {
    const photo = await getPhoto();
    const result = await callScript({ action: "savePhoto", photo });
    if (result.status !== "success") throw new Error(result.message);
    showSavedPhoto(result.photo);
    status.textContent = photo ? "Your picture was saved." : "Your picture was removed.";
  } catch (err) {
    console.error("Picture not saved:", err);
    status.textContent = "We couldn't save that. Please try again, or choose another picture.";
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

function openPhotoModal() {
  document.getElementById("photo-status").textContent = "";
  openUpgradeModal("photo-modal");
}

document.getElementById("photo-input").addEventListener("change", event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (file) savePhoto(() => makeSquarePhoto(file));
});
document.getElementById("photo-remove").addEventListener("click", () => savePhoto(async () => ""));

// ---------- Points and badges ----------
function getMemberStats() {
  const goals = activeGoals();
  const foodPrefix = `${memberKey("cals")}_`;
  const foodDaysHere = Object.keys(localStorage)
    .filter(key => key.startsWith(foodPrefix) && readList(key).length > 0).length;
  const foodDays = Math.max(foodDaysHere, Number(localStorage.getItem(memberKey("fooddays"))) || 0);

  return {
    bookings: readList(getHistoryLogKey()).length,
    foodDays,
    goalsSet: goals.length,
    goalsReached: goals.filter(goal => goal.done).length,
    goalUpdates: goals.reduce((sum, goal) => sum + (goal.updates || 0), 0)
  };
}

function getPoints(stats = getMemberStats()) {
  return stats.bookings * POINTS.booking + stats.foodDays * POINTS.foodDay +
    stats.goalUpdates * POINTS.goalUpdate + stats.goalsReached * POINTS.goalReached;
}

function renderProgress() {
  if (!isLoggedIn()) return;
  const stats = getMemberStats();
  const points = getPoints(stats);
  const intoLevel = points % POINTS_PER_LEVEL;

  document.getElementById("progress-points").textContent = points;
  document.getElementById("progress-level").textContent = `Level ${Math.floor(points / POINTS_PER_LEVEL) + 1}`;
  document.getElementById("progress-level-bar").style.width = `${intoLevel / POINTS_PER_LEVEL * 100}%`;
  document.getElementById("progress-next").textContent =
    `${POINTS_PER_LEVEL - intoLevel} points to the next level. Earn them by booking, logging food and working on goals.`;

  const list = document.getElementById("badge-list");
  list.innerHTML = "";
  const earned = readList(memberKey("badges"));
  BADGES.forEach(badge => {
    if (stats[badge.stat] >= badge.need && !earned.some(item => item.id === badge.id)) {
      earned.push({ id: badge.id, seen: false });
    }
    const isEarned = earned.some(item => item.id === badge.id);
    const item = el("div", isEarned ? "badge-item" : "badge-item locked");
    item.append(el("span", "", badge.icon), badge.name);
    item.append(el("small", "", isEarned ? "Earned" : `${Math.min(stats[badge.stat], badge.need)} of ${badge.need}`));
    list.appendChild(item);
  });
  saveBadges(earned);

  renderGoals();
  renderAlerts();
}

// ---------- Goals ----------
function goalPercent(goal) {
  if (goal.done) return 100;
  const share = (goal.current - goal.start) / (goal.target - goal.start);
  return Math.round(Math.max(0, Math.min(1, share)) * 100);
}

function updateGoal(id, change) {
  const goals = readList(memberKey("goals"));
  const goal = goals.find(item => item.id === id);
  if (!goal) return;
  change(goal);
  goal.changed = Date.now();
  saveGoals(goals);
  renderProgress();
}

function renderGoals() {
  const list = document.getElementById("goal-list");
  list.innerHTML = "";
  const goals = activeGoals().sort((a, b) => Number(a.done) - Number(b.done));
  if (goals.length === 0) {
    list.appendChild(el("p", "upgrade-note", "No goals yet. Set one to start tracking it."));
    return;
  }

  goals.forEach(goal => {
    const item = el("div", "goal-item");
    const hasNumbers = goal.target !== null;
    item.appendChild(el("strong", "", `${goal.done ? "✓ " : ""}${goal.title}`));
    if (goal.finishBy) {
      item.appendChild(el("p", "", `Finish by ${formatBookingDay(new Date(`${goal.finishBy}T00:00:00`))}`));
    }

    if (hasNumbers) {
      const unit = goal.unit ? ` ${goal.unit}` : "";
      item.appendChild(el("p", "", `${goal.current}${unit} now, target ${goal.target}${unit} (${goalPercent(goal)}%)`));
      const track = el("div", "progress-track");
      const fill = el("div", "progress-fill");
      fill.style.width = `${goalPercent(goal)}%`;
      track.appendChild(fill);
      item.appendChild(track);
    }

    if (!goal.done && hasNumbers) {
      const form = el("form", "goal-update");
      const input = el("input", "upgrade-input");
      input.type = "number";
      input.step = "any";
      input.required = true;
      input.placeholder = "New number";
      input.setAttribute("aria-label", `New number for ${goal.title}`);
      const save = el("button", "book-btn", "Update");
      save.type = "submit";
      form.append(input, save);
      form.addEventListener("submit", event => {
        event.preventDefault();
        const value = Number(input.value);
        updateGoal(goal.id, saved => {
          if (value === saved.current) return;
          saved.current = value;
          saved.updates = (saved.updates || 0) + 1;
          saved.done = goalPercent(saved) === 100;
        });
      });
      item.appendChild(form);
    }

    const buttons = el("div", "goal-buttons");
    const addButton = (label, action) => {
      const button = el("button", "", label);
      button.type = "button";
      button.addEventListener("click", action);
      buttons.appendChild(button);
    };
    if (!goal.done) addButton("Mark as reached", () => updateGoal(goal.id, saved => { saved.done = true; }));
    if (GOAL_PLANS[goal.type]) addButton("See matching plan", () => openPlansModal(goal.type));
    addButton("Delete", () => {
      if (!confirm("Delete this goal?")) return;
      saveGoals(readList(memberKey("goals")).map(saved =>
        saved.id === goal.id ? { id: goal.id, deleted: true, changed: Date.now() } : saved));
      renderProgress();
    });
    item.appendChild(buttons);
    list.appendChild(item);
  });
}

function openGoalForm() {
  document.getElementById("goal-form").reset();
  document.getElementById("goal-error").textContent = "";
  openUpgradeModal("goal-modal");
}

document.getElementById("goal-form").addEventListener("submit", event => {
  event.preventDefault();
  const value = id => document.getElementById(id).value.trim();
  const error = document.getElementById("goal-error");
  const start = value("goal-start");
  const target = value("goal-target");

  if (!value("goal-title")) {
    error.textContent = "Please describe your goal.";
    return;
  }
  if (Boolean(start) !== Boolean(target) || (start && Number(start) === Number(target))) {
    error.textContent = "For a progress bar, enter both numbers, and make them different.";
    return;
  }

  const goals = readList(memberKey("goals"));
  goals.unshift({
    id: Date.now(),
    title: value("goal-title"),
    type: value("goal-type"),
    start: start ? Number(start) : null,
    current: start ? Number(start) : null,
    target: target ? Number(target) : null,
    unit: value("goal-unit"),
    finishBy: value("goal-date"),
    updates: 0,
    done: false,
    changed: Date.now()
  });
  saveGoals(goals);
  closeUpgradeModal("goal-modal");
  renderProgress();
});

// ---------- Alerts and upcoming bookings ----------
function recordUpcomingBooking(name, startISO, id) {
  const upcoming = readList(memberKey("upcoming")).filter(item => new Date(item.start) > new Date());
  upcoming.push({ name: name.startsWith("Gym Session") ? "Gym session" : name, start: startISO, id });
  saveList(memberKey("upcoming"), upcoming);
}

// Bookings come from the gym calendar, so this phone also shows ones made, moved or cancelled elsewhere
async function syncBookings() {
  if (!isLoggedIn()) return;
  const key = memberKey("upcoming");
  const before = JSON.stringify(readList(key));
  try {
    const result = await callScript({ action: "getBookings" });
    if (result.status !== "success" || !isLoggedIn()) return;
    if (JSON.stringify(readList(key)) !== before) return; // Something was just booked or cancelled here
    const time = value => new Date(value).getTime();
    const known = [...result.bookings.map(item => time(item.start)), ...result.removed.map(time)];
    // Bookings from older versions of the app have no ID. Keep those until they pass.
    const older = readList(key).filter(item => !item.id && time(item.start) > Date.now() && !known.includes(time(item.start)));
    saveList(key, [...result.bookings, ...older]);
    renderProgress();
  } catch (err) {
    console.warn("Using the bookings saved on this phone:", err);
  }
}

async function cancelBooking(booking) {
  try {
    const result = await callScript({ action: "cancelBooking", eventId: booking.id });
    if (result.status !== "success") {
      alert(result.message);
      return false;
    }
    saveList(memberKey("upcoming"), readList(memberKey("upcoming")).filter(item => item.id !== booking.id));
    saveList(getHistoryLogKey(), result.sessions);
    loadHistoryLog();
    return true;
  } catch (err) {
    console.error("Cancellation not confirmed:", err);
    alert("We couldn't confirm that was cancelled. Please check your connection, then open the app again to see your bookings.");
    return false;
  }
}

function describeStart(start) {
  const time = start.toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' });
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (start.toDateString() === new Date().toDateString()) return `today at ${time}`;
  if (start.toDateString() === tomorrow.toDateString()) return `tomorrow at ${time}`;
  return `${formatBookingDay(start)} at ${time}`;
}

function shownCount(badgeId) {
  const badge = document.getElementById(badgeId);
  return badge && badge.style.display !== "none" ? Number(badge.innerText) || 0 : 0;
}

function renderAlerts() {
  const box = document.getElementById("member-alerts");
  if (!box || !isLoggedIn()) return;
  box.innerHTML = "";
  box.classList.remove("open");
  const addAlert = (text, action) => {
    const alertButton = el("button", "member-alert", text);
    alertButton.type = "button";
    alertButton.addEventListener("click", action);
    box.appendChild(alertButton);
  };

  const asks = training.queue.length;
  if (asks) addAlert(`📋 ${asks} session ${asks === 1 ? "request" : "requests"}. Tap to answer.`, openTrainingQueue);

  const messages = shownCount("dm-unread-badge");
  if (messages) addAlert(`📩 ${messages} new ${messages === 1 ? "message" : "messages"}. Tap to read.`, openDMModal);

  const posts = shownCount("comm-unread-badge");
  if (posts) addAlert(`💬 ${posts} new community ${posts === 1 ? "post" : "posts"}. Tap to see.`, openCommunityModal);

  if (questionnaireState === "new" && getActiveRole() !== "Coach") {
    addAlert("📝 Your coach has a few questions for you. Tap to answer.", openQuestionnaire);
  }

  const now = new Date();
  readList(memberKey("upcoming"))
    .map(item => ({ name: item.name, start: new Date(item.start) }))
    .filter(item => item.start > now && item.start - now <= REMINDER_WINDOW_MS)
    .sort((a, b) => a.start - b.start)
    .forEach(item => addAlert(`📅 ${item.name}, ${describeStart(item.start)}`, () =>
      showDay(item.start)));

  readList(memberKey("badges")).filter(item => !item.seen).forEach(item => {
    const badge = BADGES.find(entry => entry.id === item.id);
    if (!badge) return;
    addAlert(`${badge.icon} You earned a badge: ${badge.name}. Tap to see it.`, () => {
      saveBadges(readList(memberKey("badges"))
        .map(saved => saved.id === item.id ? { ...saved, seen: true } : saved));
      renderAlerts();
      showTab("progress");
    });
  });

  // Show the first alert, with a button for the rest
  const hidden = box.children.length - 1;
  if (hidden > 0) {
    const more = el("button", "link-btn", `${hidden} more ${hidden === 1 ? "alert" : "alerts"}`);
    more.type = "button";
    more.addEventListener("click", () => { box.classList.add("open"); });
    box.appendChild(more);
  }
}

function refreshAlerts() {
  if (!isLoggedIn() || document.hidden) return;
  loadDirectMessages();
  loadCommunityPosts(true);
  syncBookings();
  if (training.requests.length || getActiveRole() === "Coach") syncTraining();
  renderAlerts();
}

setInterval(refreshAlerts, ALERT_REFRESH_MS);
document.addEventListener("visibilitychange", refreshAlerts);

// ---------- Questionnaire ----------
let questionnaireQuestions = [];

async function openQuestionnaire() {
  const box = document.getElementById("questionnaire-questions");
  const status = document.getElementById("questionnaire-status");
  const send = document.getElementById("questionnaire-send");
  box.innerHTML = "";
  status.textContent = "Loading...";
  send.disabled = true;
  openUpgradeModal("questionnaire-modal");
  try {
    const result = await callScript({ action: "getQuestionnaire" });
    if (result.status !== "success") throw new Error(result.message);
    questionnaireQuestions = result.questions;
    box.innerHTML = "";
    result.questions.forEach((question, index) =>
      box.appendChild(buildQuestion(question, index, result.answers[question.question] || "")));
    status.textContent = "";
    send.disabled = false;
  } catch (err) {
    console.error("Questionnaire not loaded:", err);
    status.textContent = "We couldn't load the questions. Please close this and try again.";
  }
}

function buildQuestion(question, index, answer) {
  const field = el("fieldset", "question");
  const label = question.question + (question.required ? "" : " (optional)");
  field.appendChild(el("legend", "", label));

  if (question.type === "one" || question.type === "many") {
    const chosen = question.type === "many" ? answer.split("; ") : [answer];
    question.choices.forEach(choice => {
      const row = el("label");
      const input = el("input");
      input.type = question.type === "one" ? "radio" : "checkbox";
      input.name = `question-${index}`;
      input.value = choice;
      input.checked = chosen.includes(choice);
      row.append(input, choice);
      field.appendChild(row);
    });
  } else {
    const input = el(question.type === "long" ? "textarea" : "input", "upgrade-input");
    input.name = `question-${index}`;
    input.maxLength = 1500;
    if (question.type === "long") input.rows = 3;
    input.setAttribute("aria-label", label);
    input.value = answer;
    field.appendChild(input);
  }
  return field;
}

document.getElementById("questionnaire-form").addEventListener("submit", async event => {
  event.preventDefault();
  const status = document.getElementById("questionnaire-status");
  const send = document.getElementById("questionnaire-send");
  const form = new FormData(event.target);
  const answers = {};
  questionnaireQuestions.forEach((question, index) => {
    answers[question.question] = form.getAll(`question-${index}`).join("; ").trim();
  });

  const missing = questionnaireQuestions.find(question => question.required && !answers[question.question]);
  if (missing) {
    status.textContent = `Please answer: ${missing.question}`;
    return;
  }

  send.disabled = true;
  status.textContent = "Saving...";
  try {
    const result = await callScript({ action: "saveQuestionnaire", answers });
    if (result.status !== "success") throw new Error(result.message);
    questionnaireState = "done";
    status.textContent = "Thank you! Your answers were saved.";
    renderAlerts();
  } catch (err) {
    console.error("Questionnaire not saved:", err);
    status.textContent = "We couldn't confirm that was saved. Please try again in a moment.";
  } finally {
    send.disabled = false;
  }
});

// ---------- Suggestion box (arrives as a message in the coach inbox) ----------
document.getElementById("suggestion-form").addEventListener("submit", async event => {
  event.preventDefault();
  const input = document.getElementById("suggestion-text");
  const status = document.getElementById("suggestion-status");
  const button = document.getElementById("suggestion-send");
  const text = input.value.trim();
  if (!text || !agreedToRules()) return;

  button.disabled = true;
  status.textContent = "Sending...";
  try {
    const result = await callScript({
      action: "sendDirectMessage",
      sender: getActiveName(),
      recipient: "Coach",
      message: `💡 Suggestion: ${text}`
    });
    if (result.status !== "success" && result.success !== true) throw new Error(result.message);
    input.value = "";
    status.textContent = "Thank you! Your suggestion was sent.";
  } catch (err) {
    console.error("Suggestion not confirmed:", err);
    status.textContent = "We couldn't confirm that was sent. Please try again in a moment.";
  } finally {
    button.disabled = false;
  }
});

// ---------- Plans by goal ----------
function fillPlanChoices(selectId, extraLabel) {
  const select = document.getElementById(selectId);
  Object.entries(GOAL_PLANS).forEach(([id, plan]) => select.add(new Option(plan.label, id)));
  if (extraLabel) select.add(new Option(extraLabel, "other"));
}

function renderPlan() {
  const plan = GOAL_PLANS[document.getElementById("plan-select").value];
  const box = document.getElementById("plan-display");
  box.innerHTML = "";
  const block = el("div", "plan-block");
  const addList = items => {
    const list = el("ul");
    items.forEach(text => list.appendChild(el("li", "", text)));
    block.appendChild(list);
  };

  block.append(el("p", "upgrade-note", PLAN_NOTE), el("h3", "", "Workouts"), el("p", "upgrade-note", plan.schedule));
  plan.workouts.forEach(workout => {
    block.appendChild(el("h4", "", workout.day));
    addList(workout.exercises);
  });
  block.appendChild(el("h3", "", "Nutrition"));
  addList(plan.nutrition);
  box.appendChild(block);
}

function openPlansModal(goalType) {
  const select = document.getElementById("plan-select");
  if (GOAL_PLANS[goalType]) select.value = goalType;
  renderPlan();
  openUpgradeModal("plans-modal");
}

fillPlanChoices("plan-select");
fillPlanChoices("goal-type", "Something else");
document.getElementById("plan-select").addEventListener("change", renderPlan);

// ---------- Keep progress and alerts current when the rest of the app updates ----------
["loadHistoryLog", "loadNutritionTracker"].forEach(name => {
  const original = window[name];
  window[name] = function(...args) {
    original.apply(this, args);
    renderProgress();
  };
});

const originalUpdateAppIconBadge = window.updateAppIconBadge;
window.updateAppIconBadge = function() {
  originalUpdateAppIconBadge();
  renderAlerts();
};
