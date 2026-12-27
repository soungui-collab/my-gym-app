const GOOGLE_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzCqCk9fmNXAwLgpHYPSbixHky2vJuabT4H1-WhjWzuHLW2cXMsiOvKE_RchAHp-bEA/exec";
const GOOGLE_API_URL = "https://script.google.com/macros/s/AKfycbzCqCk9fmNXAwLgpHYPSbixHky2vJuabT4H1-WhjWzuHLW2cXMsiOvKE_RchAHp-bEA/exec"; 
const GOOGLE_DOCS_API_URL = "https://script.google.com/macros/s/AKfycbwMiFc9utMC56DxxgSvJfT8usYSL4kAT0XgURxbVwr0YoWKhEadmuXpcBy-uKMi-l_N/exec";

let isLoginMode = true;

document.addEventListener("DOMContentLoaded", () => {
  checkLocalProfile();
});

function setupDashboardView(id, name, username, role = "Member") {
  const authCard = document.getElementById("auth-card");
  const dashView = document.getElementById("dashboard-view");
  
  if (authCard) authCard.style.display = "none";
  if (dashView) dashView.style.display = "block";
  
  const dispName = document.getElementById("display-name") || document.getElementById("user-display-name");
  if (dispName) dispName.innerText = name;

  applyUserRole(role);
}

function checkLocalProfile() {
  const currentId = localStorage.getItem("iron_pulse_id");
  const currentName = localStorage.getItem("iron_pulse_name");
  const currentUsername = localStorage.getItem("iron_pulse_username");
  const currentRole = localStorage.getItem("iron_pulse_role") || "Member";

  if (currentId && currentName && currentUsername) {
    setupDashboardView(currentId, currentName, currentUsername, currentRole);
    
  }
}

function toggleAuthMode(event) {
  if (event && typeof event.preventDefault === "function") event.preventDefault();
  isLoginMode = !isLoginMode;
  
  const title = document.getElementById("auth-title");
  const subtitle = document.getElementById("auth-subtitle");
  const nameGroup = document.getElementById("reg-name-group");
  const emailGroup = document.getElementById("reg-email-group");
  const submitBtn = document.getElementById("activate-profile-btn");
  const toggleLink = document.getElementById("toggle-auth-btn");
  const toggleText = document.getElementById("toggle-text");

  if (isLoginMode) {
    if (title) title.innerText = "Access Member Portal";
    if (subtitle) subtitle.innerText = "Enter your credentials to access your profile, book classes, and view your routine.";
    if (nameGroup) nameGroup.style.display = "none";
    if (emailGroup) emailGroup.style.display = "none";
    if (submitBtn) submitBtn.innerText = "Enter Portal";
    if (toggleText) toggleText.innerText = "Don't have an account?";
    if (toggleLink) toggleLink.innerText = "Create an Account";
  } else {
    if (title) title.innerText = "Create Your Profile";
    if (subtitle) subtitle.innerText = "Activate your profile instantly to begin scheduling daily gym classes and track your workouts.";
    if (nameGroup) nameGroup.style.display = "block";
    if (emailGroup) emailGroup.style.display = "block";
    if (submitBtn) submitBtn.innerText = "Activate Account";
    if (toggleText) toggleText.innerText = "Already have an account?";
    if (toggleLink) toggleLink.innerText = "Log In Here";
  }
}
// =========================================================================
// BOOKING HELPERS (CLASS DATES, OPENING HOURS, UNCONFIRMED BOOKINGS)
// =========================================================================
// First and last start hour for a 1-hour gym session
const WEEKDAY_SESSION_HOURS = { first: 6, last: 20 }; // Open 6 AM to 9 PM
const WEEKEND_SESSION_HOURS = { first: 8, last: 15 }; // Open 8 AM to 4 PM

const BOOKING_UNCONFIRMED_MESSAGE =
  "We couldn't confirm this booking. Please check your connection and contact the gym before trying again, in case it did go through.";

// Next time a class runs. Today counts until the class has started.
function getNextClassDate(className) {
  const name = className.toLowerCase();
  let day = 2, hour = 18, minute = 0; // Tuesday 6:00 PM (HIIT Built to Last Strength)

  if (name.includes("wednesday")) {
    day = 3; minute = 30; // Wednesday 6:30 PM
  } else if (name.includes("shred")) {
    day = 4; // Thursday 6:00 PM
  } else if (name.includes("saturday")) {
    day = 6; hour = 11; // Saturday 11:00 AM
  }

  const now = new Date();
  const classDate = new Date(now);
  classDate.setDate(now.getDate() + ((day - now.getDay() + 7) % 7));
  classDate.setHours(hour, minute, 0, 0);
  if (classDate <= now) classDate.setDate(classDate.getDate() + 7);
  return classDate;
}

function formatBookingDay(date) {
  return date.toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
}

// Show members which date each Book button is for
function showNextClassDates() {
  document.querySelectorAll('#booking-section .class-item').forEach(item => {
    const title = item.querySelector('h3');
    const info = item.querySelector('.class-info');
    if (!title || !info || !item.querySelector('.book-btn')) return;

    let label = item.querySelector('.next-class-date');
    if (!label) {
      label = document.createElement('p');
      label.className = 'next-class-date';
      info.appendChild(label);
    }
    label.textContent = `Next class: ${formatBookingDay(getNextClassDate(title.textContent.trim()))}`;
  });
}

document.addEventListener("DOMContentLoaded", showNextClassDates);

// Main event handler mapping into your doGet architecture
document.getElementById('booking-section').addEventListener('click', function(event) {
  if (event.target && event.target.classList.contains('book-btn')) {
    const button = event.target;
    const originalText = button.textContent;
    button.textContent = "Booking...";
    button.disabled = true;

    try {
      const classItem = button.closest('.class-item');
      const className = classItem.querySelector('h3').textContent.trim();

      const bookingDate = getNextClassDate(className);

      // Create an end time exactly 1 hour later
      const endDate = new Date(bookingDate.getTime() + (60 * 60 * 1000));

      const memberName = localStorage.getItem('iron_pulse_name') || 'Gym Member';
      const memberEmail = localStorage.getItem('iron_pulse_username') || 'member@example.com';
      const memberId = localStorage.getItem('iron_pulse_id') || 'ID-TEMP';
      

      // ⚠️ PUT YOUR ACTUAL ACCURATE GOOGLE SCRIPT DEPLOYMENT URL HERE
      const webAppUrl = 'https://script.google.com/macros/s/AKfycbzCqCk9fmNXAwLgpHYPSbixHky2vJuabT4H1-WhjWzuHLW2cXMsiOvKE_RchAHp-bEA/exec';
      
      const payload = {
        action: 'bookClass',
        name: memberName,
        email: memberEmail,
        memberId: memberId,
        className: className,
        startTime: bookingDate.toISOString(), 
        endTime: endDate.toISOString()
      };

      console.log("Attempting to connect via POST to:", webAppUrl);

      fetch(webAppUrl, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload)
      })
      .then(response => response.json())
      .then(result => {
        console.log("Server response:", result);
        if (result.status === "success") {
          button.textContent = `Booked ${formatBookingDay(bookingDate)} ✓`;
          saveToHistoryLog(className, "Group", bookingDate.toISOString());


          button.style.backgroundColor = "#28a745";
          button.style.color = "white";
        } else {
          alert("Booking failed: " + result.message);
          button.textContent = originalText;
          button.disabled = false;
        }
      })
      .catch(netError => {
        console.error("Network connection error:", netError);
        alert(BOOKING_UNCONFIRMED_MESSAGE);
        button.textContent = originalText;
        button.disabled = false;
      });

    } catch (err) {
      console.error("Critical frontend processing error occurred:", err);
      alert("Application script failed: " + err.message);
      button.textContent = originalText;
      button.disabled = false;
    }
  }
});

// =========================================================================
// 5. INDIVIDUAL GYM SESSION CALENDAR BOOKING PIPELINE (FIXED REDIRECT)
// =========================================================================
function bookIndividualSession() {
  const dateInput = document.getElementById('session-date');
  const timeSelect = document.getElementById('session-time');
  const bookBtn = document.getElementById('book-session-btn');
  
  if (!dateInput || !timeSelect || !bookBtn) return;
  
  const chosenDate = dateInput.value;
  const chosenTime = timeSelect.value;
  
  if (!chosenDate || !chosenTime) {
    alert("Please select both a date and a time slot before booking.");
    return;
  }
  
  const originalText = bookBtn.textContent;
  bookBtn.textContent = "Booking...";
  bookBtn.disabled = true;
  
  try {
    const startDateTime = new Date(`${chosenDate}T${chosenTime}:00`);
    if (startDateTime <= new Date()) {
      alert("That time has already passed. Please choose a later time.");
      bookBtn.textContent = originalText;
      bookBtn.disabled = false;
      populateSessionTimes();
      return;
    }
    const endDateTime = new Date(startDateTime.getTime() + (60 * 60 * 1000));
    
    const memberName = localStorage.getItem('iron_pulse_name') || 'Gym Member';
    const memberEmail = localStorage.getItem('iron_pulse_username') || 'member@example.com';
    const memberId = localStorage.getItem('iron_pulse_id') || 'ID-TEMP';
    
    const webAppUrl = GOOGLE_API_URL; // 🍏 Points the scheduling engine to your Chatbot script!
 
    
    const payload = {
      action: 'bookSession', 
      name: memberName,
      email: memberEmail,
      memberId: memberId,
      className: `Gym Session (${memberId})`, 
      startTime: startDateTime.toISOString(),
      endTime: endDateTime.toISOString()
    };
    
    fetch(webAppUrl, {
      method: 'POST',
      mode: 'cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(payload)
    })
    .then(response => response.json())
    .then(result => {
      if (result.status === "success") {
        handleBookingSuccess(bookBtn, originalText, dateInput, timeSelect);
        saveToHistoryLog(`Gym Session (${memberId})`, "Individual", startDateTime.toISOString());


      } else {
        alert("Booking failed: " + result.message);
        bookBtn.textContent = originalText;
        bookBtn.disabled = false;
      }
    })
    .catch(netError => {
      console.error("Session booking not confirmed:", netError);
      alert(BOOKING_UNCONFIRMED_MESSAGE);
      bookBtn.textContent = originalText;
      bookBtn.disabled = false;
    });
    
  } catch (err) {
    console.error("Critical frontend processing error occurred:", err);
    alert("Application script failed: " + err.message);
    bookBtn.textContent = originalText;
    bookBtn.disabled = false;
  }
}

function handleBookingSuccess(button, originalText, dateInput, timeSelect) {
  button.textContent = "Booked! ✓";
  button.style.backgroundColor = "#28a745";
  button.style.color = "white";
  
  setTimeout(() => {
    button.textContent = originalText;
    button.style.backgroundColor = "";
    button.style.color = "";
    button.disabled = false;
    if (dateInput) dateInput.value = "";
    if (timeSelect) populateSessionTimes();
  }, 4000);
}

window.bookIndividualSession = bookIndividualSession;





function openNutritionModal() {
  const modal = document.getElementById("nutrition-modal");
  if (modal) modal.style.display = "flex"; 
  
  const currentUsername = localStorage.getItem("iron_pulse_username");
  fetchNutritionPlanDocument(currentUsername);
}

async function handleAuthAction() {
  const usernameElem = document.getElementById("user-username");
  const passwordElem = document.getElementById("user-password");
  const nameElem = document.getElementById("user-name");
  const emailElem = document.getElementById("user-email");
  const activateBtn = document.getElementById("activate-profile-btn");
  

  if (!usernameElem || !passwordElem) return;

  const username = usernameElem.value.trim().toLowerCase();
  const password = passwordElem.value.trim();

  if (!username || !password) {
    alert("Please enter both your username and password.");
    return;
  }

  const defaultBtnText = isLoginMode ? "Enter Portal" : "Register Account";

  if (activateBtn) {
    activateBtn.innerText = "Processing...";
    activateBtn.disabled = true;
  }

  // ==========================================
  // PIPELINE A: SIGN IN / LOGIN MODE
  // ==========================================
  if (isLoginMode) {
    try {
      const loginUrl = `${GOOGLE_API_URL}?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`;

      const response = await fetch(loginUrl, {
        method: 'GET'
      });
      
      const result = await response.json();

      if (result.success) {
  const displayName = result.user.ClientName || username;
  const memberId = "MBR-" + username;
const userRole = result.user.Role || "Member";

  localStorage.setItem("iron_pulse_role", userRole);
  // 1. Secure profile keys in local storage
  localStorage.setItem("iron_pulse_id", memberId);
  localStorage.setItem("iron_pulse_name", displayName);
  localStorage.setItem("iron_pulse_username", username);

  // 2. Initialize the dashboard layout interface view
  setupDashboardView(memberId, displayName, username, userRole);
  
  
  
} else {
  alert(result.message || "Invalid credentials. Please try again.");
  passwordElem.value = "";
  if (activateBtn) {
    activateBtn.innerText = defaultBtnText;
    activateBtn.disabled = false;
  }
}
    } catch (e) {
      console.error("Critical authentication routing failure:", e);
      alert("Authentication connection error. Check your Inspect console for details.");
      if (activateBtn) {
        activateBtn.innerText = defaultBtnText;
        activateBtn.disabled = false;
      }
    }
  } 
  // ==========================================
  // PIPELINE B: SIGN UP / REGISTRATION MODE
  // ==========================================
  else {
    const name = nameElem ? nameElem.value.trim() : "";
    const email = emailElem ? emailElem.value.trim() : "";

    if (!name || !email) {
      alert("Please provide your name and email to register.");
      if (activateBtn) {
        activateBtn.innerText = defaultBtnText;
        activateBtn.disabled = false;
      }
      return;
    }

    try {
      const regUrl = `${GOOGLE_API_URL}?action=registerUser&Username=${encodeURIComponent(username)}&Password=${encodeURIComponent(password)}&Name=${encodeURIComponent(name)}&Email=${encodeURIComponent(email)}`;
      
      const response = await fetch(regUrl, {
        method: 'GET'
      });

      const result = await response.json();

      if (result.success) {
        alert("Account created securely! You can now log in.");
        
        if (nameElem) nameElem.value = "";
        if (emailElem) emailElem.value = "";
        passwordElem.value = "";
        
        const toggleBtn = document.getElementById("toggle-auth-btn");
        if (toggleBtn) {
          toggleBtn.click(); 
        }
      } else {
        alert("Registration Error: " + (result.error || "Failed to finalize registration."));
      }

    } catch (e) {
      console.error("Critical registration pipeline failure:", e);
      alert("Registration system connection error.");
    } finally {
      if (activateBtn) {
        activateBtn.innerText = isLoginMode ? "Enter Portal" : "Register Account";
        activateBtn.disabled = false;
      }
    }
  }
}
// =========================================================================
// FORGOT PASSWORD PIPELINE
// =========================================================================
function toggleForgotModal(show) {
  const box = document.getElementById("forgot-password-box");
  if (!box) return;
  box.style.display = show ? "block" : "none";
  document.getElementById("fp-step-1").style.display = "block";
  document.getElementById("fp-step-2").style.display = "none";
  document.getElementById("fp-status").innerText = "";
}

async function sendResetCode() {
  const email = document.getElementById("fp-email").value.trim().toLowerCase();
  const statusEl = document.getElementById("fp-status");

  if (!email) {
    statusEl.innerText = "Please enter your account email.";
    return;
  }

  statusEl.innerText = "Sending reset code...";

  try {
    const response = await fetch(GOOGLE_API_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "forgotPassword",
        email: email
      })
    });

    const result = await response.json();
    statusEl.innerText = result.message;

    if (result.status === "success") {
      document.getElementById("fp-step-1").style.display = "none";
      document.getElementById("fp-step-2").style.display = "block";
    }
  } catch (err) {
    console.error("Forgot password request error:", err);
    statusEl.innerText = "Connection error. Please try again.";
  }
}

async function submitNewPassword() {
  const email = document.getElementById("fp-email").value.trim().toLowerCase();
  const code = document.getElementById("fp-code").value.trim();
  const newPassword = document.getElementById("fp-new-password").value.trim();
  const statusEl = document.getElementById("fp-status");

  if (!code || !newPassword) {
    statusEl.innerText = "Please enter both the 6-digit code and your new password.";
    return;
  }

  statusEl.innerText = "Updating password...";

  try {
    const response = await fetch(GOOGLE_API_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "resetPassword",
        email: email,
        code: code,
        newPassword: newPassword
      })
    });

    const result = await response.json();
    statusEl.innerText = result.message;

    if (result.status === "success") {
      // Clear inputs and close the reset box after 2 seconds
      document.getElementById("fp-email").value = "";
      document.getElementById("fp-code").value = "";
      document.getElementById("fp-new-password").value = "";
      setTimeout(() => {
        toggleForgotModal(false);
      }, 2000);
    }
  } catch (err) {
    console.error("Password reset error:", err);
    statusEl.innerText = "Error updating password. Please try again.";
  }
}

async function loadAssessmentPlan() {
  const username = localStorage.getItem("iron_pulse_username");
  const displayContainer = document.getElementById("assessment-display");
  
  if (!displayContainer) return;
  displayContainer.innerHTML = "<p class='loading-text'>Retrieving recent biometric milestone metrics...</p>";

  try {
    const response = await fetch(`${GOOGLE_API_URL}?action=fetchDoc&username=${encodeURIComponent(username)}&docType=assessment`);
    const result = await response.json();

        if (result.status === "success") {
      if (result.type === "sheet") {
        renderGoogleSheet(result, displayContainer);
      } else {
        renderDocumentElements(displayContainer, result.elements);
      }
    } else {
      displayContainer.innerHTML = `<p class='error-text'>${result.message || "Unknown error occurred."}</p>`;
    }
  } catch (err) {
    console.error("Assessment stream engine failure:", err);
    displayContainer.innerHTML = "<p class='error-text'>Failed to render biometric history logs.</p>";
  }
}



/**
 * REUSABLE CORE GRAPHICS ENGINE: Takes Google Doc structural pieces (text/images) 
 * and builds them perfectly on your web screen.
 */
function renderDocumentElements(container, elements) {
  container.innerHTML = ""; 
  
  if (!elements || elements.length === 0) {
    container.innerHTML = "<p class='empty-text'>Document is currently empty. Contact your coach!</p>";
    return;
  }

  elements.forEach(el => {
    if (el.type === "text") {
      const p = document.createElement("p");
      p.className = "doc-paragraph";
      p.innerText = el.content;
      container.appendChild(p);
    } else if (el.type === "image") {
      const img = document.createElement("img");
      img.className = "doc-inline-image";
      img.src = `data:${el.mimeType};base64,${el.data}`;
      img.style.maxWidth = "100%";
      img.style.borderRadius = "8px";
      img.style.margin = "12px 0";
      img.style.display = "block";
      container.appendChild(img);
    }
  });
}
// =========================================================================
// 🍏 INTERACTIVE MODAL INTERFACE CONTROLLERS (STEP 3)
// =========================================================================

/**
 * A. WORKOUT ROUTINE PIPELINES
 */
function openWorkoutModal() {
  const modal = document.getElementById("workout-modal");
  const displayContainer = document.getElementById("workout-modal-display");
  
  if (!modal || !displayContainer) return;
  
  // Show the popup window frame overlay smoothly
  modal.style.display = "flex";
  displayContainer.innerHTML = "<p class='loading-text' style='color: var(--accent-color);'>Streaming your custom training splits out of Google Drive...</p>";
  
  // Directly reuse your existing core fetch engine but pass the modal container container explicitly
  loadDocumentStreamIntoElement("workout", displayContainer);
}

function closeWorkoutModal() {
  const modal = document.getElementById("workout-modal");
  if (modal) modal.style.display = "none";
}

/**
 * B. FITNESS ASSESSMENT PIPELINES
 */
function openAssessmentModal() {
  const modal = document.getElementById("assessment-modal");
  const displayContainer = document.getElementById("assessment-modal-display");
  
  if (!modal || !displayContainer) return;
  
  // Show the popup window frame overlay smoothly
  modal.style.display = "flex";
  displayContainer.innerHTML = "<p class='loading-text' style='color: var(--accent-color);'>Retrieving your biometric milestone data from Google Drive...</p>";
  
  // Directly reuse your existing core fetch engine but pass the modal container container explicitly
  loadDocumentStreamIntoElement("assessment", displayContainer);
}

function closeAssessmentModal() {
  const modal = document.getElementById("assessment-modal");
  if (modal) modal.style.display = "none";
}

/**
 * UNIFIED DOCUMENT UTILITY ENGINE: Reuses your working API routes to fetch 
 * on-demand parameters cleanly when a button click event fires!
 */
async function loadDocumentStreamIntoElement(docType, displayContainer) {
  const username = localStorage.getItem("iron_pulse_username");
  
  try {
    const response = await fetch(`${GOOGLE_API_URL}?action=fetchDoc&username=${encodeURIComponent(username)}&docType=${docType}`);
    const result = await response.json();

        if (result.status === "success") {
      if (result.html) {
        displayContainer.innerHTML = `<div class="google-formatted-wrapper" style="background: #ffffff; color: #1f2328; padding: 16px; border-radius: 8px; overflow-x: auto;">${result.html}</div>`;
      } else if (result.type === "sheet") {
        renderGoogleSheet(result, displayContainer);
      } else {
        renderDocumentElements(displayContainer, result.elements);
      }
    }
 else {
      displayContainer.innerHTML = `<p class='error-text' style='color: #ff4757;'>Info: ${result.message || "Unknown error occurred."}</p>`;
    }
  } catch (err) {
    console.error(`Streaming infrastructure connection issue for ${docType}:`, err);
    displayContainer.innerHTML = `<p class='error-text' style='color: #ff4757;'>Failed to establish data link to document stream server.</p>`;
  }
}
/**
 * C. NUTRITION BLUEPRINT POP-UP MODAL CONTROLLERS
 */
function openNutritionModal() {
  const modal = document.getElementById("nutrition-modal");
  const displayContainer = document.getElementById("nutrition-modal-display");
  
  if (!modal || !displayContainer) return;
  
  // Slide open the overlay frame
  modal.style.display = "flex";
  displayContainer.innerHTML = "<p class='loading-text' style='color: var(--accent-color);'>Streaming your unique nutrition blueprint out of Google Drive...</p>";
  
  // Directly fires your utility streaming engine using your clean backend routing key
  loadDocumentStreamIntoElement("nutrition", displayContainer);
}

function closeNutritionModal() {
  const modal = document.getElementById("nutrition-modal");
  if (modal) modal.style.display = "none";
}
// =========================================================================
// 7. SESSION HISTORY LOG SUBSYSTEM (LOCAL + GOOGLE SHEETS SYNC)
// =========================================================================
function getHistoryLogKey() {
  const user = localStorage.getItem("iron_pulse_username") || "anon";
  return `iron_pulse_history_${user.replace(/[^a-zA-Z0-9]/g, '')}`;
}

function loadHistoryLog() {
  const displayContainer = document.getElementById("history-log-display");
  const groupCountEl = document.getElementById("group-count");
  const individualCountEl = document.getElementById("individual-count");
  
  if (!displayContainer) return;

  const historyData = JSON.parse(localStorage.getItem(getHistoryLogKey())) || [];
  displayContainer.innerHTML = "";

  let groupCount = 0;
  let individualCount = 0;

  if (historyData.length === 0) {
    displayContainer.innerHTML = `<p class="empty-text" style="color: var(--text-muted); font-size: 0.9rem; text-align: center; padding: 10px 0;">No sessions recorded for this profile yet.</p>`;
    if (groupCountEl) groupCountEl.textContent = "0";
    if (individualCountEl) individualCountEl.textContent = "0";
    return;
  }

  historyData.forEach(item => {
    if (item.type === "Group") groupCount++;
    if (item.type === "Individual") individualCount++;

    const eventDate = new Date(item.timestamp);
    const formattedDate = eventDate.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
    const formattedTime = eventDate.toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit' });

    const logItem = document.createElement("div");
    logItem.className = "class-item";
    logItem.style.background = "rgba(255,255,255,0.02)";
    logItem.style.padding = "10px";
    logItem.style.borderRadius = "6px";
    logItem.style.marginBottom = "4px";
    logItem.style.borderLeft = item.type === "Individual" ? "3px solid var(--accent-color)" : "3px solid #28a745";

    logItem.innerHTML = `
      <div class="class-info">
        <h3 style="font-size: 0.9rem; margin: 0;">${item.name}</h3>
        <p style="font-size: 0.75rem; margin: 2px 0 0 0; color: var(--text-muted);">${formattedDate} • ${formattedTime} • Verified Slot</p>
      </div>
      <span style="font-size: 0.7rem; font-weight: bold; padding: 2px 6px; border-radius: 4px; color: #fff; background: ${item.type === 'Individual' ? 'var(--accent-color)' : '#28a745'};">${item.type}</span>
    `;
    displayContainer.appendChild(logItem);
  });

  if (groupCountEl) groupCountEl.textContent = groupCount;
  if (individualCountEl) individualCountEl.textContent = individualCount;
}

function saveToHistoryLog(sessionName, typeLabel, scheduledStartISO = "") {
  const key = getHistoryLogKey();
  const currentHistory = JSON.parse(localStorage.getItem(key)) || [];
  const nowISO = new Date().toISOString();
  
  currentHistory.unshift({
    name: sessionName,
    type: typeLabel,
    timestamp: nowISO
  });

  localStorage.setItem(key, JSON.stringify(currentHistory));
  if (scheduledStartISO) recordUpcomingBooking(sessionName, scheduledStartISO);
  loadHistoryLog();

  // Sync silently to Google Sheets
  syncDataToGoogleSheets({
    action: "logSessionHistory",
    memberId: localStorage.getItem("iron_pulse_id") || "ID-TEMP",
    name: localStorage.getItem("iron_pulse_name") || "Gym Member",
    username: localStorage.getItem("iron_pulse_username") || "anon",
    sessionName: sessionName,
    sessionType: typeLabel,
    scheduledStart: scheduledStartISO ? new Date(scheduledStartISO).toLocaleString() : new Date(nowISO).toLocaleString()
  });
}

// =========================================================================
// 8. PERSISTENT NUTRITION TRACKER (LOCAL + GOOGLE SHEETS SYNC)
// =========================================================================
function getTrackerDateKey() {
  const user = localStorage.getItem("iron_pulse_username") || "anon";
  const dateString = new Date().toISOString().split('T')[0];
  return `iron_pulse_cals_${user.replace(/[^a-zA-Z0-9]/g, '')}_${dateString}`;
}

function loadNutritionTracker() {
  const listContainer = document.getElementById("meal-log-list");
  const totalDisplay = document.getElementById("total-calories");
  if (!listContainer || !totalDisplay) return;

  const savedData = JSON.parse(localStorage.getItem(getTrackerDateKey())) || [];
  listContainer.innerHTML = "";
  let totalCals = 0;

  savedData.forEach(item => {
    totalCals += item.calories;
    const itemRow = document.createElement("div");
    itemRow.style.display = "flex";
    itemRow.style.justifyContent = "space-between";
    itemRow.style.fontSize = "0.85rem";
    itemRow.style.padding = "6px 0";
    itemRow.style.borderBottom = "1px solid #ffffff05";

    itemRow.innerHTML = `
      <span style="color: var(--text-muted);"><strong style="color: var(--accent-color); font-size: 0.75rem;">[${item.type}]</strong> ${item.description}</span>
      <span style="font-weight: bold;">${item.calories} kcal</span>
    `;
    listContainer.appendChild(itemRow);
  });

  totalDisplay.textContent = totalCals;
}

function addMealLog() {
  const typeSelect = document.getElementById("meal-type");
  const descInput = document.getElementById("meal-desc");
  const calsInput = document.getElementById("meal-cals");

  if (!descInput || !calsInput || !descInput.value.trim() || !calsInput.value) {
    alert("Please provide a food description and accurate calories.");
    return;
  }

  const mealType = typeSelect.value;
  const description = descInput.value.trim();
  const calories = parseInt(calsInput.value, 10);

  const dateKey = getTrackerDateKey();
  const currentLogs = JSON.parse(localStorage.getItem(dateKey)) || [];

  currentLogs.push({
    type: mealType,
    description: description,
    calories: calories
  });

  localStorage.setItem(dateKey, JSON.stringify(currentLogs));
  descInput.value = "";
  calsInput.value = "";
  loadNutritionTracker();

  // Sync silently to Google Sheets
  syncDataToGoogleSheets({
    action: "logNutrition",
    memberId: localStorage.getItem("iron_pulse_id") || "ID-TEMP",
    name: localStorage.getItem("iron_pulse_name") || "Gym Member",
    username: localStorage.getItem("iron_pulse_username") || "anon",
    mealType: mealType,
    description: description,
    calories: calories
  });
}

function resetNutritionTracker() {
  if (confirm("Are you sure you want to clear your calories for today?")) {
    localStorage.removeItem(getTrackerDateKey());
    loadNutritionTracker();
  }
}

// =========================================================================
// 9. BACKGROUND GOOGLE SHEETS SYNC HELPER
// =========================================================================
function syncDataToGoogleSheets(payload) {
  fetch(GOOGLE_API_URL, {
    method: 'POST',
    mode: 'cors',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify(payload)
  })
  .then(res => res.json())
  .then(data => console.log(`Synced ${payload.action} to Google Sheets:`, data))
  .catch(err => console.warn(`Handled redirect during ${payload.action} sync:`, err));
}

function secureLogout() {
  localStorage.removeItem("iron_pulse_id");
  localStorage.removeItem("iron_pulse_name");
  localStorage.removeItem("iron_pulse_username");
  window.location.reload();
}

const originalSetupDashboardView = window.setupDashboardView;
window.setupDashboardView = function(id, name, username, role) {
  if (typeof originalSetupDashboardView === "function") {
    originalSetupDashboardView(id, name, username, role);
  }
  loadNutritionTracker();
  loadHistoryLog();
};

window.addMealLog = addMealLog;
window.resetNutritionTracker = resetNutritionTracker;
window.secureLogout = secureLogout;

window.addMealLog = addMealLog;
window.resetNutritionTracker = resetNutritionTracker;
window.secureLogout = secureLogout;

function populateSessionDates() {
  const dateSelect = document.getElementById("session-date");
  if (!dateSelect) return;

  dateSelect.innerHTML = '<option value="" disabled selected>Choose a date...</option>';
  const today = new Date();

  for (let i = 0; i < 14; i++) {
    const futureDate = new Date(today);
    futureDate.setDate(today.getDate() + i);

    const year = futureDate.getFullYear();
    const month = String(futureDate.getMonth() + 1).padStart(2, '0');
    const day = String(futureDate.getDate()).padStart(2, '0');
    const isoValue = `${year}-${month}-${day}`;

    const readableLabel = futureDate.toLocaleDateString('en-CA', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });

    const option = document.createElement("option");
    option.value = isoValue;
    option.textContent = i === 0 ? `Today (${readableLabel})` : readableLabel;
    dateSelect.appendChild(option);
  }
}

document.addEventListener("DOMContentLoaded", populateSessionDates);

// Offer only times when the gym is open on the chosen day and that haven't passed
function populateSessionTimes() {
  const dateSelect = document.getElementById("session-date");
  const timeSelect = document.getElementById("session-time");
  if (!dateSelect || !timeSelect) return;

  const addOption = (value, text) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    timeSelect.appendChild(option);
    return option;
  };

  timeSelect.innerHTML = "";
  const placeholder = addOption("", "Choose a date first...");
  placeholder.disabled = true;
  placeholder.selected = true;
  if (!dateSelect.value) return;

  const now = new Date();
  const day = new Date(`${dateSelect.value}T00:00:00`).getDay();
  const hours = (day === 0 || day === 6) ? WEEKEND_SESSION_HOURS : WEEKDAY_SESSION_HOURS;

  for (let hour = hours.first; hour <= hours.last; hour++) {
    const value = `${String(hour).padStart(2, '0')}:00`;
    if (new Date(`${dateSelect.value}T${value}:00`) <= now) continue;
    addOption(value, `${String(hour % 12 || 12).padStart(2, '0')}:00 ${hour < 12 ? "AM" : "PM"}`);
  }

  placeholder.textContent = timeSelect.options.length > 1
    ? "Choose an hour..."
    : "No times left on this day";
}

document.getElementById("session-date")?.addEventListener("change", populateSessionTimes);

// =========================================================================
// 11. CLOUD HISTORY SYNC (PULLS LOGS FROM GOOGLE SHEETS ON LOGIN)
// =========================================================================
async function syncHistoryFromCloud() {
  const username = localStorage.getItem("iron_pulse_username");
  if (!username) return;

  try {
    const fetchUrl = `${GOOGLE_API_URL}?action=fetchHistory&username=${encodeURIComponent(username)}`;
    const response = await fetch(fetchUrl, { method: 'GET' });
    const data = await response.json();

    if (data.status === "success") {
      // 1. Update local storage with cloud sessions and re-render
      if (Array.isArray(data.sessions)) {
        localStorage.setItem(getHistoryLogKey(), JSON.stringify(data.sessions));
        loadHistoryLog();
      }

      // 2. Update local storage with today's cloud nutrition and re-render
      if (Array.isArray(data.nutrition)) {
        localStorage.setItem(getTrackerDateKey(), JSON.stringify(data.nutrition));
        loadNutritionTracker();
      }
    }
  } catch (err) {
    console.warn("Cloud history sync skipped (using local cache):", err);
  }
}

// Hook cloud sync into dashboard initialization
const previousSetupDashboardView = window.setupDashboardView;
window.setupDashboardView = function(id, name, username, role) {
  if (typeof previousSetupDashboardView === "function") {
    previousSetupDashboardView(id, name, username, role);
  }
  loadNutritionTracker();
  loadHistoryLog();
  syncHistoryFromCloud();
};

// =========================================================================
// 12. ACCOUNT DELETION PIPELINE (REQUIRED FOR APPLE APP STORE)
// =========================================================================
async function deleteMemberAccount() {
  const username = localStorage.getItem("iron_pulse_username");
  if (!username) return;

  const firstConfirm = confirm("Are you sure you want to permanently delete your account? This will remove your profile and log you out.");
  if (!firstConfirm) return;

  const deleteBtn = document.getElementById("delete-account-btn");
  if (deleteBtn) {
    deleteBtn.innerText = "Deleting Account...";
    deleteBtn.disabled = true;
  }

  try {
    const deleteUrl = `${GOOGLE_API_URL}?action=deleteUser&username=${encodeURIComponent(username)}`;
    const response = await fetch(deleteUrl, { method: 'GET' });
    const result = await response.json();

    if (result.success) {
      // Wipe all local storage keys tied to this user
      localStorage.removeItem(getHistoryLogKey());
      localStorage.removeItem(getTrackerDateKey());
      clearMemberProgressData();
      localStorage.removeItem("iron_pulse_id");
      localStorage.removeItem("iron_pulse_name");
      localStorage.removeItem("iron_pulse_username");

      alert("Your account has been permanently deleted.");
      window.location.reload();
    } else {
      alert("Error deleting account: " + (result.message || "Please contact your trainer."));
      if (deleteBtn) {
        deleteBtn.innerText = "Delete Account & Data";
        deleteBtn.disabled = false;
      }
    }
  } catch (err) {
    console.error("Account deletion error:", err);
    alert("Connection error while trying to delete account.");
    if (deleteBtn) {
      deleteBtn.innerText = "Delete Account & Data";
      deleteBtn.disabled = false;
    }
  }
}

window.deleteMemberAccount = deleteMemberAccount;
// =========================================================================
// 13. PUSH NOTIFICATION PERMISSION & LOCAL REMINDER HANDLER
// =========================================================================
async function requestNotificationPermission() {
  const notifBtn = document.getElementById("enable-notifications-btn");

  if (!("Notification" in window)) {
    alert("This browser does not support push notifications. On iPhone, make sure you have added the app to your Home Screen first.");
    return;
  }

  try {
    const permission = await Notification.requestPermission();

    if (permission === "granted") {
      if (notifBtn) {
        notifBtn.textContent = "🔔 Reminders Active ✓";
        notifBtn.style.backgroundColor = "#28a745";
        notifBtn.style.borderColor = "#28a745";
        notifBtn.disabled = true;
      }

      // Send a welcome confirmation notification through the active Service Worker
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.ready;
        registration.showNotification("Soungui Fitness", {
          body: "Class reminders and booking alerts are now active!",
          icon: "/my-gym-app/logo.png",
          badge: "/my-gym-app/logo.png"
        });
      }
    } else if (permission === "denied") {
      alert("Notifications are blocked. You can enable them anytime in your browser or phone settings.");
    }
  } catch (err) {
    console.error("Notification permission error:", err);
  }
}

// Automatically update the button if permission was already granted previously
document.addEventListener("DOMContentLoaded", () => {
  const notifBtn = document.getElementById("enable-notifications-btn");
  if (notifBtn && "Notification" in window && Notification.permission === "granted") {
    notifBtn.textContent = "🔔 Reminders Active ✓";
    notifBtn.style.backgroundColor = "#28a745";
    notifBtn.style.borderColor = "#28a745";
    notifBtn.disabled = true;
  }
});

window.requestNotificationPermission = requestNotificationPermission;

function renderGoogleSheet(data, containerElement) {
  let html = `<h3 style="margin-bottom: 12px;">${data.title}</h3>
    <div style="overflow-x: auto;">
      <table border="1" style="width: 100%; border-collapse: collapse;">`;

  data.rows.forEach((row, rowIndex) => {
    html += "<tr>";
    row.forEach((cell, colIndex) => {
      if (rowIndex === 0) {
        html += `<th style="padding: 8px; text-align: left;">${cell}</th>`;
      } else if (cell === "TRUE" || cell === "FALSE") {
        const checkedAttr = cell === "TRUE" ? "checked" : "";
        html += `<td style="padding: 8px; text-align: center;">
          <input type="checkbox" ${checkedAttr} style="width: 18px; height: 18px; cursor: pointer;"
            onchange="toggleSheetCheckbox('${data.sheetId}', '${data.sheetName}', ${rowIndex + 1}, ${colIndex + 1}, this.checked)">
        </td>`;
      } else {
        html += `<td style="padding: 8px;">${cell}</td>`;
      }
    });
    html += "</tr>";
  });

  html += "</table></div>";
  containerElement.innerHTML = html;
}

function toggleSheetCheckbox(sheetId, sheetName, row, col, isChecked) {
  const url = `${GOOGLE_API_URL}?action=toggleCheckbox&sheetId=${encodeURIComponent(sheetId)}&sheetName=${encodeURIComponent(sheetName)}&row=${row}&col=${col}&checked=${isChecked}`;

  fetch(url)
    .then(res => res.json())
    .then(response => {
      if (response.status !== "success") {
        alert("Could not save checkbox: " + response.message);
      }
    })
    .catch(err => console.error("Checkbox sync error:", err));
}
// =========================================================================
// SAFE GLOBAL CHECKBOX SYNC LISTENER (DOES NOT TOUCH EXISTING FUNCTIONS)
// =========================================================================
document.addEventListener("change", async function(event) {
  const target = event.target;
  if (target && target.matches('input[type="checkbox"][data-sheet-id]')) {
    const sheetId = target.getAttribute("data-sheet-id");
    const sheetName = target.getAttribute("data-sheet-name");
    const row = target.getAttribute("data-row");
    const col = target.getAttribute("data-col");
    const checked = target.checked;

    try {
      const res = await fetch(`${GOOGLE_API_URL}?action=toggleCheckbox&sheetId=${encodeURIComponent(sheetId)}&sheetName=${encodeURIComponent(sheetName)}&row=${row}&col=${col}&checked=${checked}`);
      const data = await res.json();
      if (data.status !== "success") throw new Error(data.message);
    } catch (err) {
      console.error("Checkbox sync failed:", err);
      target.checked = !checked;
    }
  }
});
/**
 * =========================================================================
 * D. COMMUNITY MESSAGE BOARD PIPELINES
 * =========================================================================
 */
function openCommunityModal() {
  const modal = document.getElementById("community-modal");
  if (!modal) return;
  modal.style.display = "flex";
  loadCommunityPosts();
}

function closeCommunityModal() {
  const modal = document.getElementById("community-modal");
  if (modal) modal.style.display = "none";
}

function escapeCommunityHTML(str) {
  return String(str || "").replace(/[&<>'"]/g, tag => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;"
  }[tag]));
}

let cachedCommunityPosts = [];

async function loadCommunityPosts(silent = false) {
  const feed = document.getElementById("community-posts-feed");
  if (feed && !silent) {
    feed.innerHTML = "<p style='text-align: center; color: var(--text-muted); font-size: 0.9rem;'>Loading community posts...</p>";
  }

  try {
    const response = await fetch(`${GOOGLE_API_URL}?action=getCommunityPosts`);
    const result = await response.json();

    if (!result.success || !result.posts) return;

    cachedCommunityPosts = result.posts;
    updateAllUnreadBadges();

    if (!feed) return;
    const boardIsOpen = document.getElementById("community-modal")?.style.display === "flex";
    if (silent && boardIsOpen) return; // Don't redraw while someone may be typing a reply
    if (result.posts.length === 0) {
      feed.innerHTML = "<p style='text-align: center; color: var(--text-muted); font-size: 0.9rem;'>No posts yet. Be the first to share an update!</p>";
      return;
    }

    // Separate top-level posts from replies
    const mainPosts = result.posts.filter(p => !p.parentPostId);
    const repliesMap = {};
    result.posts.filter(p => p.parentPostId).reverse().forEach(reply => {
      if (!repliesMap[reply.parentPostId]) repliesMap[reply.parentPostId] = [];
      repliesMap[reply.parentPostId].push(reply);
    });

    feed.innerHTML = mainPosts.map(post => {
      const replies = repliesMap[post.postId] || [];
      const coachTag = post.role === "Coach"
        ? `<span style="font-size: 0.68rem; background: #45f3ff; color: #0b0c10; font-weight: 700; padding: 1px 6px; border-radius: 8px; margin-left: 4px;">COACH</span>`
        : "";

      const repliesHTML = replies.length > 0 ? `
        <div style="margin-top: 10px; padding-left: 12px; border-left: 2px solid #45f3ff44; display: flex; flex-direction: column; gap: 8px;">
          ${replies.map(r => `
            <div style="background-color: #141a21; border-radius: 6px; padding: 8px 10px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <div>
                  <strong style="color: #ffffff; font-size: 0.85rem;">${escapeCommunityHTML(r.author)}</strong>
                  ${r.role === "Coach" ? `<span style="font-size: 0.65rem; background: #45f3ff; color: #0b0c10; font-weight: 700; padding: 1px 5px; border-radius: 6px; margin-left: 4px;">COACH</span>` : ""}
                </div>
                <small style="color: var(--text-muted); font-size: 0.7rem;">${escapeCommunityHTML(r.timestamp)}</small>
              </div>
              <p style="color: #d0d5dd; font-size: 0.85rem; margin: 0; white-space: pre-wrap;">${escapeCommunityHTML(r.message)}</p>
            </div>
          `).join("")}
        </div>
      ` : "";

      return `
        <div class="community-post-card" style="background-color: #0b0c10; border: 1px solid #45f3ff22; border-radius: 8px; padding: 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div>
              <strong style="color: #ffffff; font-size: 0.95rem;">${escapeCommunityHTML(post.author)}</strong>${coachTag}
              <span style="font-size: 0.72rem; color: #45f3ff; background: #45f3ff15; padding: 2px 8px; border-radius: 12px; margin-left: 6px;">
                ${escapeCommunityHTML(post.category)}
              </span>
            </div>
            <small style="color: var(--text-muted); font-size: 0.75rem;">${escapeCommunityHTML(post.timestamp)}</small>
          </div>

          <p style="color: #e0e0e0; font-size: 0.92rem; line-height: 1.45; margin: 0 0 12px 0; white-space: pre-wrap;">${escapeCommunityHTML(post.message)}</p>

          <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #ffffff10; padding-top: 8px;">
            <div style="display: flex; gap: 8px;">
              <button type="button" onclick="handleLikePost('${escapeCommunityHTML(post.postId)}', this)" style="background: none; border: 1px solid #45f3ff33; color: #45f3ff; border-radius: 14px; padding: 4px 12px; font-size: 0.78rem; cursor: pointer;">
                👍 Like (<span>${post.likes || 0}</span>)
              </button>
              <button type="button" onclick="toggleReplyForm('${escapeCommunityHTML(post.postId)}')" style="background: none; border: 1px solid #ffffff22; color: #c5c6c7; border-radius: 14px; padding: 4px 12px; font-size: 0.78rem; cursor: pointer;">
                💬 Reply (${replies.length})
              </button>
            </div>
            <button type="button" onclick="handleReportPost('${escapeCommunityHTML(post.postId)}', this)" style="background: none; border: none; color: var(--text-muted); font-size: 0.75rem; cursor: pointer;">
              🚩 Report
            </button>
          </div>

          ${repliesHTML}

          <!-- Inline Reply Form -->
          <form id="reply-form-${escapeCommunityHTML(post.postId)}" onsubmit="handleReplySubmit(event, '${escapeCommunityHTML(post.postId)}')" style="display: none; margin-top: 10px; gap: 6px;">
            <input type="text" id="reply-input-${escapeCommunityHTML(post.postId)}" placeholder="Write a reply..." required style="flex: 1; padding: 8px 10px; border: 1px solid #45f3ff33; background-color: #141a21; color: #ffffff; border-radius: 6px; font-size: 0.85rem;">
            <button type="submit" style="padding: 8px 12px; background-color: #45f3ff; color: #0b0c10; border: none; border-radius: 6px; font-weight: 700; font-size: 0.8rem; cursor: pointer;">Send</button>
          </form>
        </div>
      `;
    }).join("");

    if (boardIsOpen) markCommunityAsRead();
  } catch (err) {
    console.error("Error loading community posts:", err);
    if (!silent && feed) {
      feed.innerHTML = "<p style='text-align: center; color: #ff6b6b; font-size: 0.9rem;'>Unable to load posts right now. Please try again.</p>";
    }
  }
}


// Handle New Post Form Submission
const communityForm = document.getElementById("community-post-form");
if (communityForm) {
  communityForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const submitBtn = document.getElementById("submit-post-btn");
    const categoryInput = document.getElementById("community-category");
    const messageInput = document.getElementById("community-message");
    const displayNameElem = document.getElementById("display-name");

    const messageText = messageInput ? messageInput.value.trim() : "";
    if (!messageText) return;

    const authorName = (displayNameElem && displayNameElem.textContent && displayNameElem.textContent !== "Loading Profile...")
      ? displayNameElem.textContent.trim()
      : "Gym Member";

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Posting...";
    }

    try {
      const payload = {
        action: "addCommunityPost",
        author: authorName,
        role: "Member",
        category: categoryInput ? categoryInput.value : "General",
        message: messageText
      };

      // 2. CHANGED TO GOOGLE_API_URL
      const response = await fetch(GOOGLE_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });

      const result = await response.json();
      if (result.status === "success") {
        communityForm.reset();
        await loadCommunityPosts();
      } else {
        alert("Could not publish post: " + (result.message || "Unknown error"));
      }
    } catch (err) {
      console.error("Post submission error:", err);
      alert("Network error while posting. Please try again.");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Post to Board";
      }
    }
  });
}

async function handleLikePost(postId, btnElem) {
  if (!postId || !btnElem) return;
  btnElem.disabled = true;

  const countSpan = btnElem.querySelector("span");
  if (countSpan) {
    countSpan.textContent = Number(countSpan.textContent || 0) + 1;
  }

  try {
    // 3. CHANGED TO GOOGLE_API_URL
    await fetch(GOOGLE_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "likePost", postId: postId })
    });
  } catch (err) {
    console.error("Error liking post:", err);
  }
}

async function handleReportPost(postId, btnElem) {
  if (!postId || !confirm("Report this post to gym admins for review?")) return;
  if (btnElem) btnElem.disabled = true;

  try {
    // 4. CHANGED TO GOOGLE_API_URL
    const response = await fetch(GOOGLE_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "reportPost", postId: postId })
    });
    const result = await response.json();
    if (result.status === "success") {
      loadCommunityPosts(); // Refreshes feed and hides reported post automatically
    }
  } catch (err) {
    console.error("Error reporting post:", err);
  }
}
// =========================================================================
// ROLE CONFIGURATION & COACH-TO-MEMBER DIRECT MESSAGING
// =========================================================================
let allDirectMessages = [];
let dmMemberRoster = [];
let dmPollingTimer = null;

function getActiveRole() {
  return localStorage.getItem("iron_pulse_role") || "Member";
}

function getActiveName() {
  return localStorage.getItem("iron_pulse_name") || document.getElementById("display-name")?.innerText.trim() || "Member";
}

function applyUserRole(role) {
  const isCoach = (role === "Coach");
  const coachBanner = document.getElementById("coach-banner");
  const dmBtnText = document.getElementById("dm-btn-text");
  const dmModalTitle = document.getElementById("dm-modal-title");

  if (coachBanner) coachBanner.style.display = isCoach ? "flex" : "none";
  if (dmBtnText) dmBtnText.innerText = isCoach ? "Member DMs" : "Coach Direct";
  if (dmModalTitle) dmModalTitle.innerText = isCoach ? "📩 Member Direct Messages" : "📩 Direct Message: Coach";

  if (isCoach) {
    loadMemberRoster();
  }
  loadDirectMessages();
  loadCommunityPosts(true);
}

async function loadMemberRoster() {
  try {
    const res = await fetch(`${GOOGLE_API_URL}?action=getMemberRoster`);
    const data = await res.json();
    if (data.success) {
      dmMemberRoster = data.members;
      populateDMMemberDropdown();
    }
  } catch (err) {
    console.error("Failed to load member roster:", err);
  }
}

async function openDMModal() {
  const modal = document.getElementById("dm-modal");
  if (modal) modal.style.display = "block";

  const isCoach = (getActiveRole() === "Coach");
  const selectorBar = document.getElementById("coach-recipient-bar");
  if (selectorBar) selectorBar.style.display = isCoach ? "block" : "none";

  if (isCoach && dmMemberRoster.length === 0) {
    await loadMemberRoster();
  }

  await loadDirectMessages();
  markDirectMessagesRead();

  if (dmPollingTimer) clearInterval(dmPollingTimer);
  dmPollingTimer = setInterval(loadDirectMessages, 10000);
}

function closeDMModal() {
  const modal = document.getElementById("dm-modal");
  if (modal) modal.style.display = "none";
  if (dmPollingTimer) clearInterval(dmPollingTimer);
}

async function loadDirectMessages() {
  const user = getActiveName();
  const role = getActiveRole();

  try {
    const url = `${GOOGLE_API_URL}?action=getDirectMessages&user=${encodeURIComponent(user)}&role=${encodeURIComponent(role)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.success) {
      allDirectMessages = data.messages;
      if (role === "Coach") populateDMMemberDropdown();
      renderDMThread();
      updateDMUnreadBadge();
    }
  } catch (err) {
    console.error("Failed to fetch direct messages:", err);
  }
}

function populateDMMemberDropdown() {
  const select = document.getElementById("dm-member-select");
  if (!select) return;

  const previousSelection = select.value;
  const membersSet = new Set(dmMemberRoster);

  allDirectMessages.forEach(m => {
    if (m.sender !== "Coach") membersSet.add(m.sender);
    if (m.recipient !== "Coach") membersSet.add(m.recipient);
  });

  select.innerHTML = '<option value="">Select a member...</option>';
  membersSet.forEach(member => {
    const unreadCount = allDirectMessages.filter(
      m => m.sender === member && m.recipient === "Coach" && m.status === "Unread"
    ).length;

    const option = document.createElement("option");
    option.value = member;
    option.textContent = unreadCount > 0 ? `${member} (${unreadCount} unread)` : member;
    if (member === previousSelection) option.selected = true;
    select.appendChild(option);
  });
}

function renderDMThread() {
  const feed = document.getElementById("dm-chat-feed");
  if (!feed) return;

  const isCoach = (getActiveRole() === "Coach");
  const currentUser = getActiveName();
  const targetMember = isCoach ? document.getElementById("dm-member-select")?.value : "Coach";

  if (isCoach && !targetMember) {
    feed.innerHTML = '<p style="text-align: center; color: var(--text-muted); margin-top: 20px;">Select a member above to view or start a conversation.</p>';
    return;
  }

  const thread = allDirectMessages.filter(m => {
    if (isCoach) {
      return (m.sender === "Coach" && m.recipient === targetMember) ||
             (m.sender === targetMember && m.recipient === "Coach");
    } else {
      return (m.sender === currentUser && m.recipient === "Coach") ||
             (m.sender === "Coach" && m.recipient === currentUser);
    }
  });

  if (thread.length === 0) {
    feed.innerHTML = '<p style="text-align: center; color: var(--text-muted); margin-top: 20px;">No messages yet. Say hello!</p>';
    return;
  }

  feed.innerHTML = thread.map(msg => {
    const isMine = isCoach ? (msg.sender === "Coach") : (msg.sender === currentUser);
    const align = isMine ? "flex-end" : "flex-start";
    const bg = isMine ? "#45f3ff" : "#1f2833";
    const textColor = isMine ? "#0b0c10" : "#ffffff";
    const border = isMine ? "none" : "1px solid #45f3ff33";
    const timeStr = new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    return `
      <div style="align-self: ${align}; max-width: 78%; background-color: ${bg}; color: ${textColor}; border: ${border}; padding: 10px 14px; border-radius: 12px; font-size: 0.92rem; line-height: 1.4;">
        <div style="white-space: pre-wrap;">${escapeCommunityHTML(msg.message)}</div>
        <div style="font-size: 0.7rem; opacity: 0.75; text-align: right; margin-top: 4px;">${timeStr}</div>
      </div>
    `;
  }).join("");

  feed.scrollTop = feed.scrollHeight;
}

async function handleSendDM(e) {
  e.preventDefault();
  const input = document.getElementById("dm-message-input");
  const btn = document.getElementById("dm-send-btn");
  const text = input.value.trim();
  if (!text) return;

  const isCoach = (getActiveRole() === "Coach");
  const sender = isCoach ? "Coach" : getActiveName();
  const recipient = isCoach ? document.getElementById("dm-member-select")?.value : "Coach";

  if (!recipient) {
    alert("Please select a member from the dropdown first.");
    return;
  }

  btn.disabled = true;
  input.value = "";

  allDirectMessages.push({
    timestamp: new Date().toISOString(),
    sender: sender,
    recipient: recipient,
    message: text,
    status: "Unread"
  });
  renderDMThread();

  try {
    await fetch(GOOGLE_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "sendDirectMessage",
        sender: sender,
        recipient: recipient,
        message: text
      })
    });
    await loadDirectMessages();
  } catch (err) {
    console.error("Error sending direct message:", err);
  } finally {
    btn.disabled = false;
    input.focus();
  }
}

async function markDirectMessagesRead() {
  const user = getActiveName();
  const role = getActiveRole();

  try {
    await fetch(GOOGLE_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "markDirectMessagesRead",
        user: user,
        role: role
      })
    });
    const badge = document.getElementById("dm-unread-badge");
    if (badge) badge.style.display = "none";
  } catch (err) {
    console.error("Error marking DMs as read:", err);
  }
}

function updateDMUnreadBadge() {
  const isCoach = (getActiveRole() === "Coach");
  const targetRecipient = isCoach ? "Coach" : getActiveName();
  const unreadCount = allDirectMessages.filter(m => m.recipient === targetRecipient && m.status === "Unread").length;
  const badge = document.getElementById("dm-unread-badge");

  if (!badge) return;
  if (unreadCount > 0) {
    badge.innerText = unreadCount;
    badge.style.display = "inline-block";
  } else {
    badge.style.display = "none";
  }
  updateAppIconBadge();
}
// =========================================================================
// COMMUNITY REPLIES, UNREAD BADGES & APP ICON BADGING
// =========================================================================
function toggleReplyForm(postId) {
  const form = document.getElementById(`reply-form-${postId}`);
  const input = document.getElementById(`reply-input-${postId}`);
  if (!form) return;
  const isHidden = form.style.display === "none";
  form.style.display = isHidden ? "flex" : "none";
  if (isHidden && input) input.focus();
}

async function handleReplySubmit(e, parentPostId) {
  e.preventDefault();
  const input = document.getElementById(`reply-input-${parentPostId}`);
  const message = input ? input.value.trim() : "";
  if (!message) return;

  const btn = e.target.querySelector("button[type='submit']");
  if (btn) btn.disabled = true;

  try {
    await fetch(GOOGLE_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "addCommunityPost",
        author: getActiveName(),
        role: getActiveRole(),
        category: "Reply",
        message: message,
        parentPostId: parentPostId
      })
    });
    if (input) input.value = "";
    await loadCommunityPosts();
  } catch (err) {
    console.error("Failed to post reply:", err);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function markCommunityAsRead() {
  if (cachedCommunityPosts.length > 0) {
    // Store the newest postId so older posts are marked seen
    localStorage.setItem("iron_pulse_last_seen_post", cachedCommunityPosts[0].postId);
  }
  const badge = document.getElementById("comm-unread-badge");
  if (badge) badge.style.display = "none";
  updateAppIconBadge();
}

function updateAllUnreadBadges() {
  const lastSeenId = localStorage.getItem("iron_pulse_last_seen_post") || "";
  const currentUser = getActiveName();
  let unreadComm = 0;

  for (const post of cachedCommunityPosts) {
    if (post.postId === lastSeenId) break;
    if (post.author !== currentUser) unreadComm++;
  }

  const commBadge = document.getElementById("comm-unread-badge");
  if (commBadge) {
    if (unreadComm > 0) {
      commBadge.innerText = unreadComm;
      commBadge.style.display = "inline-block";
    } else {
      commBadge.style.display = "none";
    }
  }

  updateAppIconBadge();
}

function updateAppIconBadge() {
  const dmCount = parseInt(document.getElementById("dm-unread-badge")?.innerText || "0", 10) || 0;
  const commCount = parseInt(document.getElementById("comm-unread-badge")?.innerText || "0", 10) || 0;
  const totalUnread = (document.getElementById("dm-unread-badge")?.style.display !== "none" ? dmCount : 0) +
                      (document.getElementById("comm-unread-badge")?.style.display !== "none" ? commCount : 0);

  if ("setAppBadge" in navigator) {
    if (totalUnread > 0) {
      navigator.setAppBadge(totalUnread).catch(() => {});
    } else {
      navigator.clearAppBadge().catch(() => {});
    }
  }
}
// ==========================================
// BARCODE SCANNER INTEGRATION
// ==========================================
 const openScannerBtn = document.getElementById("open-scanner-btn");
const closeScannerBtn = document.getElementById("close-scanner-btn");
const scannerModal = document.getElementById("barcode-scanner-modal");
const scannerStatus = document.getElementById("scanner-status");

if (openScannerBtn && closeScannerBtn && scannerModal) {
  function stopScanner() {
    if (typeof Quagga !== "undefined") {
      try { Quagga.stop(); } catch (e) {}
    }
  }

  function loadQuaggaLibrary() {
    return new Promise((resolve, reject) => {
      if (typeof Quagga !== "undefined") {
        resolve();
        return;
      }
      const script = document.createElement("script");
      const cdn = "https://cdn." + "jsdelivr.net/npm/";
      const pkg = "@ericblade/quagga2@1.8.4/dist/quagga.min.js";
      script.src = cdn + pkg;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to download barcode engine."));
      document.head.appendChild(script);
    });
  }

  async function lookupBarcodeProduct(barcode) {
    const cleanCode = barcode.replace(/\D/g, "");
    const candidates = new Set([cleanCode]);

    if (cleanCode.length === 12) candidates.add("0" + cleanCode);
    if (cleanCode.length === 13 && cleanCode.startsWith("0")) candidates.add(cleanCode.slice(1));

    const offDomain = "world." + "openfoodfacts.org";
    const offPath = "/api/v2/product/";

    for (const code of candidates) {
      try {
        const res = await fetch(`https://${offDomain}${offPath}${code}.json`);
        if (res.ok) {
          const data = await res.json();
          if (data.status === 1 && data.product) {
            const p = data.product;
            const n = p.nutriments || {};
            const brand = p.brands ? `${p.brands.split(",")[0]} ` : "";
            const title = p.product_name || p.product_name_en || p.generic_name || `Scanned Item (${cleanCode})`;
            return {
              name: `${brand}${title}`.trim(),
              kcal: Math.round(n["energy-kcal_serving"] || n["energy-kcal_100g"] || 0),
              protein: Math.round(n["proteins_serving"] || n["proteins_100g"] || 0),
              carbs: Math.round(n["carbohydrates_serving"] || n["carbohydrates_100g"] || 0),
              fats: Math.round(n["fat_serving"] || n["fat_100g"] || 0)
            };
          }
        }
      } catch (e) {}
    }
    return null;
  }

  const onScanSuccess = async (barcode) => {
    scannerStatus.textContent = `Found ${barcode}. Looking up nutrition...`;
    stopScanner();

    try {
      const product = await lookupBarcodeProduct(barcode);

      if (product) {
        document.getElementById("meal-desc").value = product.name;
        document.getElementById("meal-cals").value = product.kcal || "";
        document.getElementById("meal-protein").value = product.protein || "";
        document.getElementById("meal-carbs").value = product.carbs || "";
        document.getElementById("meal-fats").value = product.fats || "";
        scannerModal.style.display = "none";
      } else {
        scannerStatus.textContent = `No database match for ${barcode}. Enter details manually.`;
        document.getElementById("meal-desc").value = `Barcode: ${barcode}`;
        setTimeout(() => { scannerModal.style.display = "none"; }, 2000);
      }
    } catch (err) {
      scannerStatus.textContent = `Lookup error: ${err.message}`;
      document.getElementById("meal-desc").value = `Barcode: ${barcode}`;
      setTimeout(() => { scannerModal.style.display = "none"; }, 2500);
    }
  };

  // 1. Live Camera Scan using Quagga2 (constrained to 210px height)
  openScannerBtn.addEventListener("click", async () => {
    scannerModal.style.display = "block";
    scannerStatus.textContent = "Loading UPC scanner...";

    try {
      await loadQuaggaLibrary();

      const readerDiv = document.getElementById("barcode-reader");
      readerDiv.innerHTML = "";

      Quagga.init({
        inputStream: {
          name: "Live",
          type: "LiveStream",
          target: readerDiv,
          constraints: {
            facingMode: "environment",
            width: { min: 640, ideal: 1280 },
            height: { min: 480, ideal: 720 }
          }
        },
        decoder: {
          readers: ["upc_reader", "upc_e_reader", "ean_reader", "ean_8_reader", "code_128_reader"]
        },
        locate: true
      }, (err) => {
        if (err) {
          scannerStatus.textContent = `Camera error: ${err.message || err}`;
          return;
        }
        Quagga.start();
        readerDiv.querySelectorAll("video, canvas").forEach((el) => {
          el.style.position = "absolute";
          el.style.top = "0";
          el.style.left = "0";
          el.style.width = "100%";
          el.style.height = "210px";
          el.style.objectFit = "cover";
        });
        scannerStatus.textContent = "Hold barcode steady inside the frame.";
      });

      Quagga.offDetected();
      Quagga.onDetected((data) => {
        const code = data?.codeResult?.code;
        if (code) {
          onScanSuccess(code);
        }
      });
    } catch (err) {
      scannerStatus.textContent = `Scanner error: ${err?.message || err}`;
    }
  });

  // 2a. Manual barcode Lookup button inside modal
  const manualBarcodeBtn = document.getElementById("manual-barcode-btn");
  const manualBarcodeInput = document.getElementById("manual-barcode-input");

  if (manualBarcodeBtn && manualBarcodeInput) {
    manualBarcodeBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      const code = manualBarcodeInput.value.trim();
      if (code) {
        await onScanSuccess(code);
        manualBarcodeInput.value = "";
      }
    });

    manualBarcodeInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        manualBarcodeBtn.click();
      }
    });
  }

  // 2b. Native iPhone Camera Photo Decoder using Quagga2
  const barcodePhotoInput = document.getElementById("barcode-photo-input");
  if (barcodePhotoInput) {
    barcodePhotoInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      scannerStatus.textContent = "Scanning photo for UPC bars...";
      stopScanner();

      try {
        await loadQuaggaLibrary();
        const imgUrl = URL.createObjectURL(file);

        Quagga.decodeSingle({
          src: imgUrl,
          numOfWorkers: 0,
          inputStream: { size: 1280 },
          decoder: {
            readers: ["upc_reader", "upc_e_reader", "ean_reader", "ean_8_reader", "code_128_reader"]
          },
          locate: true
        }, async (result) => {
          URL.revokeObjectURL(imgUrl);
          if (result && result.codeResult && result.codeResult.code) {
            await onScanSuccess(result.codeResult.code);
          } else {
            scannerStatus.textContent = "Could not read barcode from photo. Try holding further back so it isn't blurry.";
          }
        });
      } catch (err) {
        scannerStatus.textContent = "Photo scan failed. Please type the barcode number below.";
      } finally {
        barcodePhotoInput.value = "";
      }
    });
  }

  // 3. Close modal button
  closeScannerBtn.addEventListener("click", () => {
    stopScanner();
    scannerModal.style.display = "none";
  });
}
// ==========================================
// VERTICAL JUMP HANG-TIME ANALYZER (LIVE + UPLOAD + LOCALSTORAGE)
// ==========================================
(function initVerticalJumpAnalyzer() {
  const cameraInput = document.getElementById("vj-camera-input");
  const videoInput = document.getElementById("vj-video-input");
  const fpsSelect = document.getElementById("vj-fps-select");
  const playerWrapper = document.getElementById("vj-player-wrapper");
  const video = document.getElementById("vj-video");
  const prevBtn = document.getElementById("vj-prev-frame");
  const nextBtn = document.getElementById("vj-next-frame");
  const takeoffBtn = document.getElementById("vj-set-takeoff");
  const landingBtn = document.getElementById("vj-set-landing");
  const takeoffLabel = document.getElementById("vj-takeoff-time");
  const landingLabel = document.getElementById("vj-landing-time");
  const resultIn = document.getElementById("vj-result-in");
  const resultCm = document.getElementById("vj-result-cm");
  const hangTimeEl = document.getElementById("vj-hang-time");
  const prBadge = document.getElementById("vj-pr-badge");
  const saveBtn = document.getElementById("vj-save-btn");
  const logList = document.getElementById("vj-log-list");

  if (!video || !logList) return;

  const STORAGE_KEY = "gymAppVerticalJumps";
  let takeoffTime = null;
  let landingTime = null;
  let latestJump = null;

  function getSavedJumps() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  function saveJumpsToStorage(jumps) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(jumps));
  }

  function renderJumpHistory() {
    const jumps = getSavedJumps();
    logList.innerHTML = "";

    if (jumps.length === 0) {
      prBadge.textContent = "PR: --";
      return;
    }

    const maxIn = Math.max(...jumps.map((j) => j.inches));
    prBadge.textContent = `PR: ${maxIn.toFixed(1)} in`;

    jumps.forEach((jump) => {
      const isPR = jump.inches === maxIn;
      const row = document.createElement("div");
      row.style.cssText = "display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; background: #0b0c10; border-radius: 6px; margin-bottom: 6px; font-size: 0.85rem; border: 1px solid #45f3ff22;";
      row.innerHTML = `
        <div>
          <span>🚀 <strong>${jump.inches.toFixed(1)} in</strong> (${jump.cm.toFixed(1)} cm)</span>
          ${isPR ? '<span style="margin-left: 6px; padding: 2px 6px; background: #45f3ff22; color: #45f3ff; border-radius: 4px; font-size: 0.7rem; font-weight: bold;">PR</span>' : ""}
          <span style="display: block; font-size: 0.75rem; color: var(--text-muted);">${jump.date} • ${jump.hangTime.toFixed(3)}s</span>
        </div>
        <button type="button" data-id="${jump.id}" class="vj-delete-btn" style="background: transparent; border: none; color: #ff6b6b; font-size: 1rem; cursor: pointer; padding: 4px 8px;">&times;</button>
      `;
      logList.appendChild(row);
    });

    logList.querySelectorAll(".vj-delete-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-id"));
        const updated = getSavedJumps().filter((j) => j.id !== id);
        saveJumpsToStorage(updated);
        renderJumpHistory();
      });
    });
  }

  function loadVideoFile(file) {
    if (!file) return;
    if (video.src) {
      URL.revokeObjectURL(video.src);
    }
    video.src = URL.createObjectURL(file);
    playerWrapper.style.display = "block";
    takeoffTime = null;
    landingTime = null;
    latestJump = null;
    takeoffLabel.textContent = "--";
    landingLabel.textContent = "--";
    hangTimeEl.textContent = "0.000 s";
    resultIn.textContent = "0.0";
    resultCm.textContent = "(0.0 cm)";
  }

  if (cameraInput) {
    cameraInput.addEventListener("change", (e) => {
      loadVideoFile(e.target.files?.[0]);
      cameraInput.value = "";
    });
  }

  if (videoInput) {
    videoInput.addEventListener("change", (e) => {
      loadVideoFile(e.target.files?.[0]);
      videoInput.value = "";
    });
  }

  function calculateJump() {
    if (takeoffTime === null || landingTime === null) return;
    const t = Math.abs(landingTime - takeoffTime);
    const meters = 0.5 * 9.80665 * Math.pow(t / 2, 2);
    const cm = meters * 100;
    const inches = meters * 39.3701;

    latestJump = {
      id: Date.now(),
      inches: Number(inches.toFixed(1)),
      cm: Number(cm.toFixed(1)),
      hangTime: Number(t.toFixed(3)),
      date: new Date().toLocaleDateString()
    };

    hangTimeEl.textContent = `${t.toFixed(3)} s`;
    resultIn.textContent = inches.toFixed(1);
    resultCm.textContent = `(${cm.toFixed(1)} cm)`;
  }

  function stepFrame(direction) {
    video.pause();
    const fps = parseFloat(fpsSelect.value) || 60;
    const step = 1 / fps;
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + direction * step));
  }

  prevBtn.addEventListener("click", () => stepFrame(-1));
  nextBtn.addEventListener("click", () => stepFrame(1));

  takeoffBtn.addEventListener("click", () => {
    video.pause();
    takeoffTime = video.currentTime;
    takeoffLabel.textContent = `${takeoffTime.toFixed(3)}s`;
    calculateJump();
  });

  landingBtn.addEventListener("click", () => {
    video.pause();
    landingTime = video.currentTime;
    landingLabel.textContent = `${landingTime.toFixed(3)}s`;
    calculateJump();
  });

  saveBtn.addEventListener("click", () => {
    if (!latestJump || latestJump.inches <= 0) return;
    const jumps = getSavedJumps();
    jumps.unshift(latestJump);
    saveJumpsToStorage(jumps);
    renderJumpHistory();
  });

  // Load saved jumps immediately on page open
  renderJumpHistory();
})();
