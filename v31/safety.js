// =========================================================================
// COMMUNITY RULES, REPORTING AND BLOCKING
// The app stores ask for these wherever members can write to each other.
// Blocks and the agreement to the rules are kept on this phone, per member.
// =========================================================================
const RULES_SUMMARY = "Before you post or send a message, please agree to the community rules:\n\n" +
  "• Be respectful. No harassment, hate, threats or bullying.\n" +
  "• No sexual, violent or illegal content.\n" +
  "• No spam, and no sharing someone else's private information.\n\n" +
  "We remove posts and accounts that break the rules. The full rules are linked on the community board.\n\n" +
  "Tap OK to agree.";

function safetyKey(name) {
  return `iron_pulse_${name}_${localStorage.getItem("iron_pulse_username") || ""}`;
}

// Asks once, before the first post or message
function agreedToRules() {
  if (localStorage.getItem(safetyKey("rules_agreed"))) return true;
  if (!confirm(RULES_SUMMARY)) return false;
  localStorage.setItem(safetyKey("rules_agreed"), new Date().toISOString());
  return true;
}

function getBlocked() {
  try {
    const names = JSON.parse(localStorage.getItem(safetyKey("blocked")));
    return Array.isArray(names) ? names : [];
  } catch {
    return [];
  }
}

function isBlocked(name) {
  return getBlocked().includes(name);
}

function setBlocked(name, block) {
  const others = getBlocked().filter(blocked => blocked !== name);
  localStorage.setItem(safetyKey("blocked"), JSON.stringify(block ? [...others, name] : others));
  loadCommunityPosts();
  loadDirectMessages();
}

function blockPerson(name) {
  if (confirm(`Block ${name}? You won't see their posts, replies or messages. You can unblock them at any time.`)) {
    setBlocked(name, true);
  }
}

function withoutBlockedPosts(posts) {
  const blocked = getBlocked();
  return posts.filter(post => !blocked.includes(String(post.author)));
}

function withoutBlockedMessages(messages) {
  const blocked = getBlocked();
  return messages.filter(message => !blocked.includes(message.sender));
}

function smallButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "link-btn";
  button.style.cssText = "font-size: 0.78rem; padding: 6px 8px;";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

// Report and Block, under every post and reply. Nobody needs to block themselves.
function safetyButtons(post) {
  const style = "background: none; border: none; color: var(--text-muted); font-size: 0.75rem; cursor: pointer; padding: 6px 8px;";
  const block = String(post.author) === getActiveName() ? "" :
    `<button type="button" data-person="${escapeCommunityHTML(post.author)}" onclick="blockPerson(this.dataset.person)" style="${style}">Block</button>`;
  return `<div style="text-align: right; white-space: nowrap;">
    <button type="button" onclick="handleReportPost('${escapeCommunityHTML(post.postId)}', this)" style="${style}">🚩 Report</button>${block}
  </div>`;
}

function showBlockedList() {
  const list = document.getElementById("blocked-list");
  if (!list) return;
  list.replaceChildren(...getBlocked().map(name => {
    const row = document.createElement("p");
    row.className = "upgrade-note";
    row.append(`${name} is blocked. `, smallButton("Unblock", () => setBlocked(name, false)));
    return row;
  }));
}

// Report and block inside a conversation. Returns true when the other person is blocked.
function showBlockState(person) {
  const bar = document.getElementById("dm-safety");
  const form = document.getElementById("dm-form");
  const blocked = Boolean(person) && isBlocked(person);
  if (form) form.style.display = blocked ? "none" : "flex";
  if (!bar) return blocked;

  bar.replaceChildren();
  if (!person) return false;
  if (blocked) {
    document.getElementById("dm-chat-feed").innerHTML =
      '<p style="text-align: center; color: var(--text-muted); margin-top: 20px;">You blocked this conversation. Unblock it to read and send messages.</p>';
    bar.append(smallButton("Unblock", () => setBlocked(person, false)));
  } else {
    const subject = encodeURIComponent("Report a message in the Soungui Fitness app");
    const body = encodeURIComponent(`I want to report messages from: ${person}\n\nWhat happened:\n`);
    bar.append(
      smallButton("Report", () => { window.location.href = `mailto:soungui@sounguifitness.com?subject=${subject}&body=${body}`; }),
      smallButton("Block", () => blockPerson(person))
    );
  }
  return blocked;
}
