// =========================================================================
// PERSONAL TRAINING AND NUTRITION CONSULTATIONS: members ask for a time, coaches say yes or no
// Training shows only for members checked in the Training_Clients tab. Nutrition is for everyone.
// =========================================================================
let training = { isClient: false, coaches: [], requests: [], queue: [], nutrition: null };
let trainingHour = null;
let trainingCoach = "";
let nutritionHour = null;
let nutritionByPhone = false;
let trainingBusy = false;

function useTraining(result) {
  training = {
    isClient: Boolean(result.isClient), coaches: result.coaches || [], requests: result.requests || [], queue: result.queue || [],
    nutrition: result.nutrition || null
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
      clearRequestHours();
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

function clearRequestHours() {
  trainingHour = null;
  nutritionHour = null;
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
// Buttons to pick one of a few options, such as a coach
function renderChoices(id, options, chosen, choose) {
  const row = document.getElementById(id);
  row.innerHTML = "";
  options.forEach(([value, label]) => row.appendChild(makeButton("", label, () => choose(value), value === chosen)));
}

function renderRequestTimes(id, chosenHour, choose) {
  const grid = document.getElementById(id);
  const hours = hoursOn(selectedDay);
  const waiting = openRequests().filter(item => item.status === "Waiting").map(item => item.start.getTime());
  grid.innerHTML = "";
  for (let hour = hours.first; hour <= hours.last; hour++) {
    const start = new Date(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate(), hour);
    if (start <= new Date()) continue;
    const taken = isBooked(start) ? "booked" : waiting.includes(start.getTime()) ? "waiting for your coach" : "";
    const button = makeButton("", taken ? `${formatHour(hour)} ✓` : formatHour(hour), () => choose(hour), hour === chosenHour);
    button.disabled = Boolean(taken);
    if (taken) button.setAttribute("aria-label", `${formatHour(hour)}, ${taken}`);
    grid.appendChild(button);
  }
  if (!grid.children.length) grid.appendChild(el("p", "muted", "No times left on this day."));
}

function renderSendButton(id, hour, text) {
  const send = document.getElementById(id);
  send.disabled = hour === null || trainingBusy;
  send.textContent = trainingBusy ? "One moment..." : hour === null ? "Pick a time" : text;
}

function requestStart(hour) {
  return new Date(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate(), hour).toISOString();
}

function renderTrainingRequest() {
  const show = training.isClient && training.coaches.length > 0;
  document.getElementById("training-card").style.display = show ? "" : "none";
  if (!show) return;
  document.getElementById("training-day").textContent = `${dayLabel(selectedDay)}. Your coach confirms each session.`;
  renderChoices("training-coaches", training.coaches.map(name => [name, name]), trainingCoach, name => {
    trainingCoach = name;
    renderTrainingRequest();
  });
  renderRequestTimes("training-times", trainingHour, hour => {
    trainingHour = hour;
    renderTrainingRequest();
  });
  renderSendButton("training-send", trainingHour, `Ask for ${formatHour(trainingHour)} with ${trainingCoach}`);
}

function renderNutritionRequest() {
  const nutrition = training.nutrition;
  document.getElementById("nutrition-card").style.display = nutrition ? "" : "none";
  if (!nutrition) return;
  document.getElementById("nutrition-about").textContent =
    `Talk with ${nutrition.coach}, our nutritionist, for 30 minutes to an hour. ${nutrition.coach} confirms each time.`;
  document.getElementById("nutrition-price").textContent = nutrition.included ? "Included with your personal training" : nutrition.price;
  document.getElementById("nutrition-day").textContent = dayLabel(selectedDay);
  renderChoices("nutrition-how", [[false, "In person"], [true, "Phone call"]], nutritionByPhone, byPhone => {
    nutritionByPhone = byPhone;
    renderNutritionRequest();
  });
  document.getElementById("nutrition-phone-box").style.display = nutritionByPhone ? "" : "none";
  renderRequestTimes("nutrition-times", nutritionHour, hour => {
    nutritionHour = hour;
    renderNutritionRequest();
  });
  renderSendButton("nutrition-send", nutritionHour, `Ask for ${formatHour(nutritionHour)}`);
}

document.getElementById("training-send").addEventListener("click", () => {
  if (trainingHour === null) return;
  sendTraining({ action: "requestTraining", coach: trainingCoach, startTime: requestStart(trainingHour) }, "Request sent to your coach");
});

document.getElementById("nutrition-send").addEventListener("click", () => {
  if (nutritionHour === null) return;
  const phone = document.getElementById("nutrition-phone");
  if (nutritionByPhone && phone.value.replace(/\D/g, "").length < 10) {
    alert("Please enter a phone number with the area code.");
    phone.focus();
    return;
  }
  sendTraining({
    action: "requestTraining", type: "Nutrition", byPhone: nutritionByPhone, phone: nutritionByPhone ? phone.value.trim() : "",
    startTime: requestStart(nutritionHour)
  }, `Request sent to ${training.nutrition.coach}`);
});

// Rows for the My bookings list
function trainingRequestRows() {
  return openRequests().map(item => {
    const row = el("div", "booking-row");
    const label = el("strong", "", item.name || `Personal training with ${item.coach}`);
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
  menu.firstElementChild.textContent = count ? `Session requests (${count})` : "Session requests";

  const list = document.getElementById("training-queue");
  list.innerHTML = "";
  if (!count) list.appendChild(el("p", "upgrade-note", "No requests are waiting."));
  [...training.queue].sort((a, b) => new Date(a.start) - new Date(b.start)).forEach(item => {
    const start = new Date(item.start);
    const card = el("div", "training-ask");
    const isNutrition = item.type === "Nutrition";
    card.append(el("strong", "", item.member), el("p", "", item.name || `Personal training with ${item.coach}`), el("p", "", whenLabel(start)),
      el("p", "muted", isNutrition ? `${item.details}. ${item.price}` : `${item.monthCount} ${item.monthCount === 1 ? "session" : "sessions"} on the calendar in ${start.toLocaleDateString("en-CA", { month: "long" })}`));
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
  renderNutritionRequest();
  renderMyBookings();
  renderTrainingQueue();
}
