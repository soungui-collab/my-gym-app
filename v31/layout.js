// =========================================================================
// TODAY LAYOUT: bottom buttons, day strip, booking page, workout checklist
// Saving and Google requests stay in app.js and upgrades.js.
// =========================================================================
const TABS = ["today", "book", "train", "food", "progress", "more"];
const BOOK_DAYS_AHEAD = 14;
const CHECK_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>';
const PLUS_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

let selectedDay = null;
let selectedHour = null;
let bookingBusy = false;
let toastTimer = null;

// ---------- Pages ----------
function showTab(name) {
  if (location.hash.slice(1) === name || (name === "today" && !location.hash)) renderTab();
  else location.hash = name;
}

function renderTab() {
  const hash = location.hash.slice(1);
  const current = TABS.includes(hash) ? hash : "today";
  TABS.forEach(tab => { document.getElementById(`tab-${tab}`).hidden = tab !== current; });
  document.querySelectorAll("#tab-bar button").forEach(button => {
    if (button.dataset.tab === current) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  renderLayout();
  if (current === "progress") refreshLeaderboard();
  window.scrollTo(0, 0);
}

function showToast(text) {
  const toast = document.getElementById("toast");
  toast.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.textContent = ""; }, 2600);
}

// Runs an action, then shows what it did and any points it earned
function withPoints(message, action) {
  const before = getPoints();
  action();
  const earned = getPoints() - before;
  showToast(earned > 0 ? `${message}. +${earned} points` : message);
}

function makeButton(className, text, action, pressed) {
  const button = el("button", className, text);
  button.type = "button";
  if (pressed !== undefined) button.setAttribute("aria-pressed", String(pressed));
  button.addEventListener("click", action);
  return button;
}

// ---------- Days, classes and bookings ----------
function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// The class on a day that hasn't started yet, or null
function classOn(day) {
  const found = CLASSES.find(item => item.day === day.getDay());
  if (!found) return null;
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), found.hour, found.minute);
  return start > new Date() ? { ...found, start } : null;
}

function hoursOn(day) {
  return day.getDay() === 0 || day.getDay() === 6 ? WEEKEND_SESSION_HOURS : WEEKDAY_SESSION_HOURS;
}

// Bookings on one day, or all of them when day is null
function bookingsOn(day) {
  return readList(memberKey("upcoming"))
    .map(item => ({ id: item.id, name: item.name, start: new Date(item.start), cancelHours: item.cancelHours || 0 }))
    .filter(item => item.start > new Date() && (!day || item.start.toDateString() === day.toDateString()))
    .sort((a, b) => a.start - b.start);
}

function isBooked(start) {
  return bookingsOn(start).some(item => item.start.getTime() === start.getTime());
}

function formatHour(hour) {
  return `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;
}

function formatTime(date) {
  const minutes = date.getMinutes() ? `:${String(date.getMinutes()).padStart(2, "0")}` : "";
  return formatHour(date.getHours()).replace(" ", `${minutes} `);
}

function dayLabel(day) {
  const today = startOfDay(new Date());
  if (day.getTime() === today.getTime()) return "Today";
  if (day.getTime() === addDays(today, 1).getTime()) return "Tomorrow";
  return day.toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric" });
}

function chooseDay(day) {
  selectedDay = startOfDay(day);
  selectedHour = null;
  clearRequestHours();
  renderLayout();
}

function showDay(date) {
  chooseDay(date);
  showTab("book");
}

// Start on today if there is something to show, otherwise on the next class
function defaultDay() {
  const today = startOfDay(new Date());
  for (let i = 0; i < 7; i++) {
    const day = addDays(today, i);
    if (classOn(day) || bookingsOn(day).length) return day;
  }
  return today;
}

function renderDays(id, count) {
  const box = document.getElementById(id);
  const scrolled = box.scrollLeft;
  box.innerHTML = "";
  for (let i = 0; i < count; i++) {
    const day = addDays(new Date(), i);
    const booked = bookingsOn(day).length > 0;
    const button = makeButton(booked ? "has-booking" : classOn(day) ? "has-class" : "", "",
      () => chooseDay(day), day.getTime() === selectedDay.getTime());
    button.setAttribute("aria-label", dayLabel(day) + (booked ? ", you have a booking" : classOn(day) ? ", class day" : ""));
    button.append(el("span", "", day.toLocaleDateString("en-CA", { weekday: "short" }).replace(".", "")), el("strong", "", day.getDate()), el("i"));
    box.appendChild(button);
  }
  box.scrollLeft = scrolled;
}

async function book(className, start) {
  if (bookingBusy) return;
  bookingBusy = true;
  renderLayout();
  const before = getPoints();
  const saved = await requestBooking(className, start);
  bookingBusy = false;
  if (saved) {
    selectedHour = null;
    const day = dayLabel(startOfDay(start)).replace("Today", "today").replace("Tomorrow", "tomorrow");
    showToast(`Booked for ${day}, ${formatTime(start)}. +${getPoints() - before} points`);
  }
  renderLayout();
}

async function cancel(booking) {
  const when = `${dayLabel(startOfDay(booking.start))}, ${formatTime(booking.start)}`;
  if (bookingBusy || !confirm(`Cancel ${booking.name}, ${when}?`)) return;
  bookingBusy = true;
  renderLayout();
  const done = await cancelBooking(booking);
  bookingBusy = false;
  if (done) showToast(`Cancelled: ${booking.name}`);
  renderLayout();
}

// Bookings from older versions of the app have no ID, and training can't be cancelled at the last minute.
// For those, members message the coach.
function cancelLink(booking) {
  const inTime = booking.start - new Date() > booking.cancelHours * 60 * 60 * 1000;
  const button = booking.id && inTime
    ? makeButton("link-btn", bookingBusy ? "One moment..." : "Cancel booking", () => cancel(booking))
    : makeButton("link-btn", "Message your coach to cancel", openDMModal);
  button.disabled = bookingBusy;
  return button;
}

function renderMyBookings() {
  const box = document.getElementById("my-bookings");
  const bookings = bookingsOn(null);
  box.innerHTML = "";
  const requests = trainingRequestRows();
  box.style.display = bookings.length || requests.length ? "" : "none";
  box.appendChild(el("h3", "", "My bookings"));
  bookings.forEach(booking => {
    const row = el("div", "booking-row");
    const label = el("strong", "", booking.name);
    label.appendChild(el("small", "", `${dayLabel(startOfDay(booking.start))}, ${formatTime(booking.start)}`));
    row.append(label, cancelLink(booking));
    box.appendChild(row);
  });
  box.append(...requests);
}

function classButton(item) {
  const booked = isBooked(item.start);
  const button = makeButton(booked ? "action-btn booked" : "action-btn",
    booked ? "You're booked" : bookingBusy ? "Booking..." : "Book my spot", () => book(item.name, item.start));
  button.disabled = booked || bookingBusy;
  return button;
}

function renderHero() {
  const hero = document.getElementById("today-hero");
  const item = classOn(selectedDay);
  const booking = bookingsOn(selectedDay)[0];
  hero.innerHTML = "";
  hero.className = `hero ${item ? "class-photo" : "gym-photo"}`;

  if (item) {
    hero.append(el("p", "", `${dayLabel(selectedDay)}, ${formatTime(item.start)}`), el("h3", "", item.name), classButton(item));
    const mine = bookingsOn(selectedDay).find(entry => entry.start.getTime() === item.start.getTime());
    if (mine) hero.appendChild(cancelLink(mine));
    return;
  }
  const hours = hoursOn(selectedDay);
  if (booking) {
    hero.append(el("p", "", `${dayLabel(selectedDay)}, ${formatTime(booking.start)}`), el("h3", "", booking.name));
    const button = makeButton("action-btn booked", "You're booked");
    button.disabled = true;
    hero.append(button, cancelLink(booking));
    return;
  }
  hero.append(el("p", "", `${dayLabel(selectedDay)}, ${formatHour(hours.first)} to ${formatHour(hours.last + 1)}`),
    el("h3", "", "Open gym"), makeButton("action-btn", "Pick a time", () => showTab("book")));
}

function renderBooking() {
  const item = classOn(selectedDay);
  const card = document.getElementById("book-class");
  card.innerHTML = "";
  card.style.display = item ? "" : "none";
  if (item) {
    card.append(el("span", "muted", `${dayLabel(selectedDay)}, ${formatTime(item.start)}`),
      el("h3", "", item.name), el("p", "muted", item.kind), classButton(item));
  }

  document.getElementById("book-own-title").textContent = `Train on your own: ${dayLabel(selectedDay)}`;
  const grid = document.getElementById("book-times");
  const hours = hoursOn(selectedDay);
  grid.innerHTML = "";
  for (let hour = hours.first; hour <= hours.last; hour++) {
    const start = new Date(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate(), hour);
    if (start <= new Date()) continue;
    const booked = isBooked(start);
    const button = makeButton("", booked ? `${formatHour(hour)} ✓` : formatHour(hour), () => {
      selectedHour = hour;
      renderBooking();
    }, hour === selectedHour);
    button.disabled = booked;
    if (booked) button.setAttribute("aria-label", `${formatHour(hour)}, booked`);
    grid.appendChild(button);
  }
  if (!grid.children.length) grid.appendChild(el("p", "muted", "No times left on this day."));

  const confirmButton = document.getElementById("book-session-btn");
  confirmButton.disabled = selectedHour === null || bookingBusy;
  confirmButton.textContent = bookingBusy ? "Booking..." : selectedHour === null ? "Pick a time" : `Book ${formatHour(selectedHour)}`;
}

document.getElementById("book-session-btn").addEventListener("click", () => {
  if (selectedHour === null) return;
  book(null, new Date(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate(), selectedHour));
});

// ---------- Workout checklist (kept on this phone, starts fresh each day) ----------
function readWorkout() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(memberKey("workout"))) || {};
  } catch (err) {
    console.warn("Workout checklist reset:", err);
  }
  const goalType = activeGoals().find(goal => !goal.done && GOAL_PLANS[goal.type])?.type;
  const goal = GOAL_PLANS[saved.goal] ? saved.goal : goalType || "";
  const day = goal && GOAL_PLANS[goal].workouts[saved.day] ? saved.day : 0;
  const isToday = saved.date === new Date().toDateString();
  return { goal, day, done: isToday && saved.goal === goal && Array.isArray(saved.done) ? saved.done : [] };
}

function saveWorkout(workout) {
  localStorage.setItem(memberKey("workout"), JSON.stringify({ ...workout, date: new Date().toDateString() }));
  renderLayout();
}

function renderTrain() {
  const workout = readWorkout();
  const box = document.getElementById("train-plan");
  document.getElementById("train-goal").value = workout.goal;
  box.innerHTML = "";
  if (!workout.goal) return;

  const plan = GOAL_PLANS[workout.goal];
  const exercises = plan.workouts[workout.day].exercises;
  const days = el("div", "workout-days");
  plan.workouts.forEach((item, index) => days.appendChild(
    makeButton("", item.day, () => saveWorkout({ goal: workout.goal, day: index, done: [] }), index === workout.day)));
  box.append(el("p", "upgrade-note", plan.schedule), days);
  box.appendChild(el("p", "upgrade-note", `${workout.done.length} of ${exercises.length} done. Tap each one as you finish it.`));

  exercises.forEach((text, index) => {
    const done = workout.done.includes(index);
    const split = text.indexOf(": ");
    const button = makeButton("exercise", "", () => {
      const list = done ? workout.done.filter(item => item !== index) : [...workout.done, index];
      saveWorkout({ ...workout, done: list });
      if (list.length === exercises.length) showToast("Workout done. Nice work!");
    }, done);
    const tick = el("span", "tick");
    tick.innerHTML = CHECK_ICON;
    const label = el("span", "", text.slice(0, split));
    label.appendChild(el("small", "", text.slice(split + 2)));
    button.append(tick, label);
    box.appendChild(button);
  });
  box.append(el("p", "upgrade-note", PLAN_NOTE),
    makeButton("link-btn", "See the full plan and food tips", () => openPlansModal(workout.goal)));
}

const trainGoal = document.getElementById("train-goal");
trainGoal.add(new Option("Choose a goal...", ""));
fillPlanChoices("train-goal");
trainGoal.addEventListener("change", () => saveWorkout({ goal: trainGoal.value, day: 0, done: [] }));

// ---------- Food ----------
// Foods this member logged before on this phone, newest first
function recentMeals() {
  const prefix = `${memberKey("cals")}_`;
  const found = new Map();
  Object.keys(localStorage).filter(key => key.startsWith(prefix)).sort().reverse()
    .forEach(key => readList(key).reverse().forEach(meal => {
      const name = String(meal.description).trim().toLowerCase();
      if (!found.has(name)) found.set(name, meal);
    }));
  return [...found.values()].slice(0, 4);
}

function renderRecentMeals() {
  const box = document.getElementById("recent-meals");
  const meals = recentMeals();
  box.innerHTML = "";
  if (!meals.length) return;
  const grid = el("div", "recent-grid");
  meals.forEach(meal => {
    const button = makeButton("", "", () => withPoints(`${meal.description} added`, () =>
      logMeal({ ...meal, type: document.getElementById("meal-type").value })));
    const label = el("span", "", meal.description);
    label.appendChild(el("small", "", `${meal.calories} calories`));
    button.appendChild(label);
    button.insertAdjacentHTML("beforeend", PLUS_ICON);
    grid.appendChild(button);
  });
  box.append(el("h3", "", "Tap to add again"), grid);
}

const hourNow = new Date().getHours();
document.getElementById("meal-type").value = hourNow < 11 ? "Breakfast" : hourNow < 16 ? "Lunch" : "Dinner";

// ---------- Today ----------
function setRow(id, title, note, percent, action) {
  document.getElementById(`${id}-title`).textContent = title;
  document.getElementById(`${id}-note`).textContent = note;
  document.getElementById(`${id}-bar`).style.width = `${percent}%`;
  document.getElementById(id).onclick = action;
}

function renderToday() {
  document.getElementById("greeting").textContent = `Hi ${getActiveName().split(" ")[0]}`;

  const workout = readWorkout();
  const total = workout.goal ? GOAL_PLANS[workout.goal].workouts[workout.day].exercises.length : 0;
  setRow("today-workout", "Workout", total ? `${workout.done.length} of ${total} done` : "See my routine",
    total ? workout.done.length / total * 100 : 0, () => showTab("train"));

  const meals = readList(getTrackerDateKey());
  const main = ["Breakfast", "Lunch", "Dinner"].filter(type => meals.some(meal => meal.type === type)).length;
  const calories = meals.reduce((sum, meal) => sum + (Number(meal.calories) || 0), 0);
  setRow("today-food", "Food", meals.length ? `${main} of 3 meals, ${calories} cal` : "Log your first meal",
    main / 3 * 100, () => showTab("food"));

  const goal = activeGoals().find(item => !item.done && item.target !== null) || activeGoals().find(item => !item.done);
  if (goal) {
    const left = goal.target === null ? "" : `${Math.round(Math.abs(goal.target - goal.current) * 10) / 10} ${goal.unit || ""} to go`.replace(/ +/g, " ");
    setRow("today-goal", goal.title, left, goal.target === null ? 0 : goalPercent(goal), () => showTab("progress"));
  } else {
    setRow("today-goal", "Goal", "Set a goal", 0, () => { showTab("progress"); openGoalForm(); });
  }
}

function renderLayout() {
  if (!isLoggedIn()) return;
  if (!selectedDay || selectedDay < startOfDay(new Date())) selectedDay = defaultDay();
  renderDays("today-days", 7);
  renderDays("book-days", BOOK_DAYS_AHEAD);
  renderHero();
  renderBooking();
  renderTraining();
  renderTrain();
  renderRecentMeals();
  renderToday();
  renderLeaderboard();
  renderDoor();
}

// ---------- Keep the pages current when the rest of the app updates ----------
const progressBeforeLayout = window.renderProgress;
window.renderProgress = function() {
  progressBeforeLayout();
  renderLayout();
};

const alertsBeforeLayout = window.renderAlerts;
window.renderAlerts = function() {
  alertsBeforeLayout();
  document.getElementById("menu-dot").style.display = shownCount("comm-unread-badge") ? "" : "none";
};

const addMealBeforeLayout = window.addMealLog;
window.addMealLog = function() {
  const before = readList(getTrackerDateKey()).length;
  const points = getPoints();
  addMealBeforeLayout();
  if (readList(getTrackerDateKey()).length === before) return;
  const earned = getPoints() - points;
  showToast(earned > 0 ? `Food added. +${earned} points` : "Food added");
};

const setupBeforeLayout = window.setupDashboardView;
window.setupDashboardView = function(...args) {
  setupBeforeLayout.apply(this, args);
  document.getElementById("login-header").style.display = "none";
  showPhoto(localStorage.getItem(memberKey("photo")));
  renderTab();
};

document.querySelectorAll("#tab-bar button").forEach(button =>
  button.addEventListener("click", () => showTab(button.dataset.tab)));
window.addEventListener("hashchange", () => { if (isLoggedIn()) renderTab(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) renderLayout(); });

const updateGoalBeforeLayout = window.updateGoal;
window.updateGoal = function(id, change) {
  withPoints("Goal updated", () => updateGoalBeforeLayout(id, change));
};
