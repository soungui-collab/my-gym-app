// =========================================================================
// PERSONAL TRAINING: members ask for a time, coaches say yes or no
// Shown only to members marked in the Training_Clients tab, and to coaches.
// =========================================================================
let training = { isClient: false, coaches: [], requests: [], queue: [] };
let trainingHour = null;
let trainingCoach = "";
let trainingBusy = false;

function useTraining(result) {
  training = {
    isClient: Boolean(result.isClient), coaches: result.coaches || [], requests: result.requests || [], queue: result.queue || []
  };
  if (!training.coaches.includes(trainingCoach)) trainingCoach = training.coaches[0] || "";
  renderProgress(); // Also redraws the pages and alerts
}

async function syncTraining() {
  if (!isLoggedIn() || trainingBusy) return;
  try {
    const result = await callScript({ action: "getTraining" });
    if (result.status === "success" && isLoggedIn() && !trainingBusy) useTraining(result);
  } catch (err) {
    console.warn("Training requests not loaded:", err);
  }
}

// Sends one training action and shows what the Google script says the requests are now
async function sendTraining(payload, message) {
  if (trainingBusy) return;
  trainingBusy = true;
  renderTraining();
  try {
    const result = await callScript(payload);
    if (result.status === "success") {
      trainingHour = null;
      useTraining(result);
      showToast(message);
      syncBookings(); // An approved session is now a booking
    } else {
      alert(result.message);
    }
  } catch (err) {
    console.error("Training request not confirmed:", err);
    alert("We couldn't confirm that went through. Please check your connection, then open the app again to see your requests.");
  } finally {
    trainingBusy = false;
    renderTraining();
  }
}

function openRequests() {
  return training.requests
    .map(item => ({ ...item, start: new Date(item.start) }))
    .filter(item => item.start > new Date())
    .sort((a, b) => a.start - b.start);
}

function whenLabel(date) {
  return `${dayLabel(startOfDay(date))}, ${formatTime(date)}`;
}

// ---------- Member: ask for a time ----------
function renderTrainingRequest() {
  const card = document.getElementById("training-card");
  card.style.display = training.isClient && training.coaches.length ? "" : "none";
  if (!training.isClient) return;

  document.getElementById("training-day").textContent = `${dayLabel(selectedDay)}. Your coach confirms each session.`;
  const coaches = document.getElementById("training-coaches");
  coaches.innerHTML = "";
  training.coaches.forEach(name => coaches.appendChild(makeButton("", name, () => {
    trainingCoach = name;
    renderTrainingRequest();
  }, name === trainingCoach)));

  const grid = document.getElementById("training-times");
  const hours = hoursOn(selectedDay);
  const waiting = openRequests().filter(item => item.status === "Waiting").map(item => item.start.getTime());
  grid.innerHTML = "";
  for (let hour = hours.first; hour <= hours.last; hour++) {
    const start = new Date(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate(), hour);
    if (start <= new Date()) continue;
    const taken = isBooked(start) ? "booked" : waiting.includes(start.getTime()) ? "waiting for your coach" : "";
    const button = makeButton("", taken ? `${formatHour(hour)} ✓` : formatHour(hour), () => {
      trainingHour = hour;
      renderTrainingRequest();
    }, hour === trainingHour);
    button.disabled = Boolean(taken);
    if (taken) button.setAttribute("aria-label", `${formatHour(hour)}, ${taken}`);
    grid.appendChild(button);
  }
  if (!grid.children.length) grid.appendChild(el("p", "muted", "No times left on this day."));

  const send = document.getElementById("training-send");
  send.disabled = trainingHour === null || trainingBusy;
  send.textContent = trainingBusy ? "One moment..." : trainingHour === null ? "Pick a time" : `Ask for ${formatHour(trainingHour)} with ${trainingCoach}`;
}

document.getElementById("training-send").addEventListener("click", () => {
  if (trainingHour === null) return;
  const start = new Date(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate(), trainingHour);
  sendTraining({ action: "requestTraining", coach: trainingCoach, startTime: start.toISOString() }, "Request sent to your coach");
});

// Rows for the My bookings list
function trainingRequestRows() {
  return openRequests().map(item => {
    const row = el("div", "booking-row");
    const label = el("strong", "", `Personal training with ${item.coach}`);
    label.appendChild(el("small", "", whenLabel(item.start)));
    label.appendChild(el("small", `request-status ${item.status.toLowerCase()}`,
      item.status === "Waiting" ? "Waiting for your coach" : "Not available, please pick another time"));
    row.appendChild(label);
    if (item.status === "Waiting") {
      const button = makeButton("link-btn", "Take back", () => {
        if (confirm(`Take back your request for ${whenLabel(item.start)}?`)) {
          sendTraining({ action: "withdrawTraining", id: item.id }, "Request taken back");
        }
      });
      button.disabled = trainingBusy;
      row.appendChild(button);
    }
    return row;
  });
}

// ---------- Coach: answer requests ----------
function openTrainingQueue() {
  renderTrainingQueue();
  openUpgradeModal("training-modal");
}

function answerTraining(item, approve) {
  const when = whenLabel(new Date(item.start));
  const question = !approve ? `Decline ${item.member}, ${when}? They'll get a message to pick another time.` :
    item.sameTime.length ? `The calendar already has this at that time:\n${item.sameTime.join("\n")}\n\nApprove ${item.member} anyway?` : "";
  if (question && !confirm(question)) return;
  sendTraining({ action: "answerTraining", id: item.id, approve }, approve ? `Approved: ${item.member}, ${when}` : `Declined: ${item.member}`);
}

function renderTrainingQueue() {
  const isCoach = getActiveRole() === "Coach";
  const count = training.queue.length;
  const menu = document.getElementById("open-training-btn");
  menu.style.display = isCoach ? "" : "none";
  menu.firstElementChild.textContent = count ? `Training requests (${count})` : "Training requests";

  const list = document.getElementById("training-queue");
  list.innerHTML = "";
  if (!count) list.appendChild(el("p", "upgrade-note", "No requests are waiting."));
  [...training.queue].sort((a, b) => new Date(a.start) - new Date(b.start)).forEach(item => {
    const start = new Date(item.start);
    const card = el("div", "training-ask");
    card.append(el("strong", "", item.member), el("p", "", `${whenLabel(start)} with ${item.coach}`),
      el("p", "muted", `${item.monthCount} ${item.monthCount === 1 ? "session" : "sessions"} on the calendar in ${start.toLocaleDateString("en-CA", { month: "long" })}`));
    if (item.sameTime.length) card.appendChild(el("p", "training-clash", `Same time: ${item.sameTime.join(", ")}`));
    const buttons = el("div", "training-answers");
    [["action-btn", "Approve", true], ["small-btn", "Decline", false]].forEach(([style, text, approve]) => {
      const button = makeButton(style, text, () => answerTraining(item, approve));
      button.disabled = trainingBusy;
      button.setAttribute("aria-label", `${text} ${item.member}, ${whenLabel(start)}`);
      buttons.appendChild(button);
    });
    card.appendChild(buttons);
    list.appendChild(card);
  });
}

function renderTraining() {
  if (!isLoggedIn() || !selectedDay) return;
  renderTrainingRequest();
  renderMyBookings();
  renderTrainingQueue();
}
