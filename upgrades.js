// =========================================================================
// PROGRESS, GOALS, BADGES, ALERTS, SUGGESTION BOX AND PLANS BY GOAL
// Goals and badges are saved on the member's own device.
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
  ["goals", "badges", "upcoming"].forEach(kind => localStorage.removeItem(memberKey(kind)));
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

// ---------- Points and badges ----------
function getMemberStats() {
  const goals = readList(memberKey("goals"));
  const foodPrefix = `${memberKey("cals")}_`;
  const foodDays = Object.keys(localStorage)
    .filter(key => key.startsWith(foodPrefix) && readList(key).length > 0).length;

  return {
    bookings: readList(getHistoryLogKey()).length,
    foodDays,
    goalsSet: goals.length,
    goalsReached: goals.filter(goal => goal.done).length,
    goalUpdates: goals.reduce((sum, goal) => sum + (goal.updates || 0), 0)
  };
}

function renderProgress() {
  if (!isLoggedIn()) return;
  const stats = getMemberStats();
  const points = stats.bookings * POINTS.booking + stats.foodDays * POINTS.foodDay +
    stats.goalUpdates * POINTS.goalUpdate + stats.goalsReached * POINTS.goalReached;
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
  saveList(memberKey("badges"), earned);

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
  saveList(memberKey("goals"), goals);
  renderProgress();
}

function renderGoals() {
  const list = document.getElementById("goal-list");
  list.innerHTML = "";
  const goals = readList(memberKey("goals")).sort((a, b) => Number(a.done) - Number(b.done));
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
      saveList(memberKey("goals"), readList(memberKey("goals")).filter(saved => saved.id !== goal.id));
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
    done: false
  });
  saveList(memberKey("goals"), goals);
  closeUpgradeModal("goal-modal");
  renderProgress();
});

// ---------- Alerts and upcoming bookings ----------
function recordUpcomingBooking(name, startISO) {
  const upcoming = readList(memberKey("upcoming")).filter(item => new Date(item.start) > new Date());
  upcoming.push({ name: name.startsWith("Gym Session") ? "Gym session" : name, start: startISO });
  saveList(memberKey("upcoming"), upcoming);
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
  const addAlert = (text, action) => {
    const alertButton = el("button", "member-alert", text);
    alertButton.type = "button";
    alertButton.addEventListener("click", action);
    box.appendChild(alertButton);
  };

  const messages = shownCount("dm-unread-badge");
  if (messages) addAlert(`📩 ${messages} new ${messages === 1 ? "message" : "messages"}. Tap to read.`, openDMModal);

  const posts = shownCount("comm-unread-badge");
  if (posts) addAlert(`💬 ${posts} new community ${posts === 1 ? "post" : "posts"}. Tap to see.`, openCommunityModal);

  const now = new Date();
  readList(memberKey("upcoming"))
    .map(item => ({ name: item.name, start: new Date(item.start) }))
    .filter(item => item.start > now && item.start - now <= REMINDER_WINDOW_MS)
    .sort((a, b) => a.start - b.start)
    .forEach(item => addAlert(`📅 ${item.name}, ${describeStart(item.start)}`, () =>
      document.getElementById("booking-history-section").scrollIntoView({ behavior: "smooth" })));

  readList(memberKey("badges")).filter(item => !item.seen).forEach(item => {
    const badge = BADGES.find(entry => entry.id === item.id);
    if (!badge) return;
    addAlert(`${badge.icon} You earned a badge: ${badge.name}. Tap to see it.`, () => {
      saveList(memberKey("badges"), readList(memberKey("badges"))
        .map(saved => saved.id === item.id ? { ...saved, seen: true } : saved));
      renderAlerts();
      document.getElementById("progress-section").scrollIntoView({ behavior: "smooth" });
    });
  });
}

function refreshAlerts() {
  if (!isLoggedIn() || document.hidden) return;
  loadDirectMessages();
  loadCommunityPosts(true);
  renderAlerts();
}

setInterval(refreshAlerts, ALERT_REFRESH_MS);
document.addEventListener("visibilitychange", refreshAlerts);

// ---------- Suggestion box (arrives as a message in the coach inbox) ----------
document.getElementById("suggestion-form").addEventListener("submit", async event => {
  event.preventDefault();
  const input = document.getElementById("suggestion-text");
  const status = document.getElementById("suggestion-status");
  const button = document.getElementById("suggestion-send");
  const text = input.value.trim();
  if (!text) return;

  button.disabled = true;
  status.textContent = "Sending...";
  try {
    const response = await fetch(GOOGLE_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "sendDirectMessage",
        sender: getActiveName(),
        recipient: "Coach",
        message: `💡 Suggestion: ${text}`
      })
    });
    const result = await response.json();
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
