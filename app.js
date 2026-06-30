/**
 * CricPulse App Logic
 * Handles state management, search/filtering, CricAPI calls, and DOM rendering.
 */

// --- Constants & Config ---
const DEFAULT_API_KEY = "c82d65e6-5231-4a6d-9d43-dbeefb8c670f";
const STORAGE_KEY = "cricpulse_api_key";
const REFRESH_INTERVAL_MS = 60000; // Auto refresh every 60s in Live Mode

// --- High Fidelity Demo Match Data ---
const DEMO_MATCHES = [
  {
    id: "demo-match-1",
    name: "India Women U19 vs Sri Lanka Women U19",
    matchType: "t20",
    status: "India Women U19 won by 7 wkts",
    venue: "MA Chidambaram, Chennai",
    date: "2026-06-30",
    team1: { name: "India Women U19", score: "115/3 (15.2 overs)" },
    team2: { name: "Sri Lanka Women U19", score: "112/8 (20.0 overs)" },
    matchStarted: true,
    matchEnded: true
  },
  {
    id: "demo-match-2",
    name: "Bulgaria Women vs Serbia Women",
    matchType: "t20",
    status: "Serbia Women won by 84 runs",
    venue: "National Sports Academy, Sofia",
    date: "2026-06-30",
    team1: { name: "Bulgaria Women", score: "78/10 (14.5 overs)" },
    team2: { name: "Serbia Women", score: "162/4 (20.0 overs)" },
    matchStarted: true,
    matchEnded: true
  },
  {
    id: "demo-match-3",
    name: "India vs Australia, 1st ODI",
    matchType: "odi",
    status: "India won by 6 wkts",
    venue: "Wankhede Stadium, Mumbai",
    date: "2026-06-29",
    team1: { name: "India", score: "278/4 (46.2 overs)" },
    team2: { name: "Australia", score: "276/10 (49.1 overs)" },
    matchStarted: true,
    matchEnded: true
  },
  {
    id: "demo-match-4",
    name: "England vs West Indies, 2nd Test",
    matchType: "test",
    status: "England need 142 runs to win",
    venue: "Lord's, London",
    date: "2026-06-30",
    team1: { name: "England", score: "350 & 42/1" },
    team2: { name: "West Indies", score: "280 & 253" },
    matchStarted: true,
    matchEnded: false
  },
  {
    id: "demo-match-5",
    name: "Pakistan vs South Africa, 3rd T20I",
    matchType: "t20",
    status: "Match starts in 2 hours",
    venue: "Gaddafi Stadium, Lahore",
    date: "2026-06-30",
    team1: { name: "Pakistan", score: "Not started" },
    team2: { name: "South Africa", score: "Not started" },
    matchStarted: false,
    matchEnded: false
  },
  {
    id: "demo-match-6",
    name: "New Zealand vs Sri Lanka, 2nd T20I",
    matchType: "t20",
    status: "New Zealand won by 15 runs",
    venue: "Eden Park, Auckland",
    date: "2026-06-28",
    team1: { name: "New Zealand", score: "185/6 (20.0 overs)" },
    team2: { name: "Sri Lanka", score: "170/8 (20.0 overs)" },
    matchStarted: true,
    matchEnded: true
  }
];

// --- State Variables ---
let currentMatches = [];
let activeKey = localStorage.getItem(STORAGE_KEY) || DEFAULT_API_KEY;
let feedMode = "live"; // "live" or "demo"
let searchFilter = "";
let statusFilter = "all"; // "all", "result", "live", "upcoming"
let autoRefreshTimer = null;

// --- DOM Elements ---
const matchesGrid = document.getElementById("matches-grid");
const loadingState = document.getElementById("loading-state");
const errorState = document.getElementById("error-state");
const emptyState = document.getElementById("empty-state");

const searchInput = document.getElementById("search-input");
const clearSearchBtn = document.getElementById("clear-search-btn");
const statusFilterSelect = document.getElementById("status-filter");
const feedLiveRadio = document.getElementById("feed-live");
const feedDemoRadio = document.getElementById("feed-demo");

const settingsBtn = document.getElementById("settings-btn");
const refreshBtn = document.getElementById("refresh-btn");
const errorRetryBtn = document.getElementById("error-retry-btn");
const errorSettingsBtn = document.getElementById("error-settings-btn");

const settingsModal = document.getElementById("settings-modal");
const closeSettingsBtn = document.getElementById("close-settings-btn");
const saveKeyBtn = document.getElementById("save-key-btn");
const resetKeyBtn = document.getElementById("reset-key-btn");
const apiKeyInput = document.getElementById("api-key-input");
const toggleKeyVisibility = document.getElementById("toggle-key-visibility");

const detailsModal = document.getElementById("details-modal");
const closeDetailsBtn = document.getElementById("close-details-btn");
const detailContent = document.getElementById("detail-content");
const detailMatchType = document.getElementById("detail-match-type");

const statusBanner = document.getElementById("status-banner");
const statusBadge = document.getElementById("status-badge");
const statusText = document.getElementById("status-text");
const lastUpdatedText = document.getElementById("last-updated");
const apiCreditsInfo = document.getElementById("api-credits-info");
const creditsRemaining = document.getElementById("credits-remaining");

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
  apiKeyInput.value = activeKey;
  setupEventListeners();
  loadFeedModeFromSegmented();
  fetchMatches();
});

// --- Event Listeners Setup ---
function setupEventListeners() {
  // Refresh & Settings Buttons
  refreshBtn.addEventListener("click", () => {
    // Spin animation trigger
    const icon = refreshBtn.querySelector("i");
    icon.classList.add("fa-spin");
    fetchMatches().finally(() => {
      setTimeout(() => icon.classList.remove("fa-spin"), 600);
    });
  });

  settingsBtn.addEventListener("click", openSettings);
  errorSettingsBtn.addEventListener("click", openSettings);
  closeSettingsBtn.addEventListener("click", closeSettings);
  
  // Close modals when clicking outside
  window.addEventListener("click", (e) => {
    if (e.target === settingsModal) closeSettings();
    if (e.target === detailsModal) closeDetails();
  });

  // Save/Reset Key Action
  saveKeyBtn.addEventListener("click", saveApiKey);
  resetKeyBtn.addEventListener("click", restoreDefaultKey);
  toggleKeyVisibility.addEventListener("click", toggleKeyInputVisibility);

  // Search Inputs
  searchInput.addEventListener("input", (e) => {
    searchFilter = e.target.value.trim().toLowerCase();
    clearSearchBtn.style.display = searchFilter ? "block" : "none";
    renderMatches();
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    searchFilter = "";
    clearSearchBtn.style.display = "none";
    renderMatches();
  });

  // Filters
  statusFilterSelect.addEventListener("change", (e) => {
    statusFilter = e.target.value;
    renderMatches();
  });

  // Feed Mode Toggles
  feedLiveRadio.addEventListener("change", handleFeedModeChange);
  feedDemoRadio.addEventListener("change", handleFeedModeChange);

  // Retry Button
  errorRetryBtn.addEventListener("click", fetchMatches);

  // Details Modal close
  closeDetailsBtn.addEventListener("click", closeDetails);
}

// --- Feed Mode Logic ---
function loadFeedModeFromSegmented() {
  feedMode = feedLiveRadio.checked ? "live" : "demo";
}

function handleFeedModeChange() {
  loadFeedModeFromSegmented();
  
  // If moving to demo mode, pre-select all or results
  if (feedMode === "demo") {
    statusBanner.className = "status-banner";
    statusBadge.className = "badge badge-success";
    statusBadge.innerHTML = `<i class="fa-solid fa-cube"></i> Sandbox`;
    statusText.textContent = "Displaying pre-loaded sandbox scorecards.";
    apiCreditsInfo.style.display = "none";
    stopAutoRefresh();
  } else {
    statusBanner.className = "status-banner";
    statusBadge.className = "badge badge-success";
    statusBadge.innerHTML = `<i class="fa-solid fa-circle-check"></i> Connected`;
    statusText.textContent = "Fetching matches using CricAPI...";
    startAutoRefresh();
  }
  
  fetchMatches();
}

// --- API Key Modal Logic ---
function openSettings() {
  apiKeyInput.value = activeKey;
  settingsModal.style.display = "flex";
}

function closeSettings() {
  settingsModal.style.display = "none";
}

function toggleKeyInputVisibility() {
  const icon = toggleKeyVisibility.querySelector("i");
  if (apiKeyInput.type === "password") {
    apiKeyInput.type = "text";
    icon.className = "fa-solid fa-eye-slash";
  } else {
    apiKeyInput.type = "password";
    icon.className = "fa-solid fa-eye";
  }
}

function saveApiKey() {
  const key = apiKeyInput.value.trim();
  if (!key) {
    alert("Please enter a valid API key.");
    return;
  }
  activeKey = key;
  localStorage.setItem(STORAGE_KEY, key);
  closeSettings();
  
  if (feedMode === "live") {
    fetchMatches();
  }
}

function restoreDefaultKey() {
  if (confirm("Restore the default API key?")) {
    activeKey = DEFAULT_API_KEY;
    localStorage.removeItem(STORAGE_KEY);
    apiKeyInput.value = DEFAULT_API_KEY;
    closeSettings();
    if (feedMode === "live") {
      fetchMatches();
    }
  }
}

// --- Details Drawer Logic ---
function openDetails(match) {
  const t1Initials = getTeamInitials(match.team1?.name);
  const t2Initials = getTeamInitials(match.team2?.name);
  
  detailMatchType.textContent = (match.matchType || "T20").toUpperCase();
  
  // Format details modal content
  detailContent.innerHTML = `
    <div class="detail-vs-header">
      <div class="detail-team">
        <div class="team-avatar">${t1Initials}</div>
        <div class="team-name">${match.team1?.name}</div>
        <div class="team-score">${match.team1?.score || "0/0"}</div>
      </div>
      <div class="detail-vs-txt">VS</div>
      <div class="detail-team">
        <div class="team-avatar">${t2Initials}</div>
        <div class="team-name">${match.team2?.name}</div>
        <div class="team-score">${match.team2?.score || "0/0"}</div>
      </div>
    </div>
    
    <div class="detail-meta-grid">
      <div class="detail-meta-item">
        <span class="detail-meta-label">Venue</span>
        <span class="detail-meta-value"><i class="fa-solid fa-location-dot"></i> ${match.venue || "TBD"}</span>
      </div>
      <div class="detail-meta-item">
        <span class="detail-meta-label">Date</span>
        <span class="detail-meta-value"><i class="fa-solid fa-calendar-days"></i> ${formatDate(match.date)}</span>
      </div>
      <div class="detail-meta-item">
        <span class="detail-meta-label">Match ID</span>
        <span class="detail-meta-value">${match.id}</span>
      </div>
      <div class="detail-meta-item">
        <span class="detail-meta-label">Status</span>
        <span class="detail-meta-value">${match.matchEnded ? "Finished" : match.matchStarted ? "In Progress" : "Scheduled"}</span>
      </div>
    </div>
    
    <div class="detail-footer-result result-section ${isSerbiaMatch(match) ? 'won-red' : ''}">
      <i class="fa-solid ${match.matchEnded ? 'fa-circle-check' : 'fa-circle-dot'} result-icon"></i>
      <span class="result-text">${match.status || "Match Scheduled"}</span>
    </div>
  `;
  
  detailsModal.style.display = "flex";
}

function closeDetails() {
  detailsModal.style.display = "none";
}

// --- Data Fetching Logic ---
async function fetchMatches() {
  showState("loading");
  
  if (feedMode === "demo") {
    // Simulate API call delay for realistic interaction UX
    setTimeout(() => {
      currentMatches = JSON.parse(JSON.stringify(DEMO_MATCHES));
      updateLastUpdated();
      renderMatches();
    }, 600);
    return;
  }
  
  // Live Fetching
  const url = `https://api.cricapi.com/v1/currentMatches?apikey=${activeKey}&offset=0`;
  
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status}`);
    }
    const result = await response.json();
    
    if (result.status !== "success") {
      throw new Error(result.reason || "CricAPI returned an unsuccessful status.");
    }
    
    // Process API output into normalized schema
    currentMatches = normalizeApiData(result.data || []);
    
    // Update API credits UI
    if (result.info) {
      apiCreditsInfo.style.display = "block";
      const left = result.info.creditsLeft !== undefined ? result.info.creditsLeft : (100 - (result.info.hitsToday || 0));
      creditsRemaining.textContent = left;
    }
    
    updateLastUpdated();
    renderMatches();
    
  } catch (error) {
    console.error("API Fetch Error:", error);
    showErrorState(error.message);
  }
}

// CricAPI currentMatches fields can vary, normalize to standard schema
function normalizeApiData(apiData) {
  return apiData.map(match => {
    // Extract team names
    let t1Name = match.team1?.name || match.teams?.[0] || match.teamInfo?.[0]?.name || "Team 1";
    let t2Name = match.team2?.name || match.teams?.[1] || match.teamInfo?.[1]?.name || "Team 2";
    
    // Clean scores
    let t1Score = match.team1?.score || "";
    let t2Score = match.team2?.score || "";
    
    // If scores are empty, try parsing the root score array returned by CricAPI
    if ((!t1Score || !t2Score) && Array.isArray(match.score)) {
      match.score.forEach(scoreEntry => {
        const inningText = (scoreEntry.inning || "").toLowerCase();
        const t1Lower = t1Name.toLowerCase();
        const t2Lower = t2Name.toLowerCase();
        
        // Format: "runs/wickets (overs)"
        const formatted = `${scoreEntry.r}/${scoreEntry.w} (${scoreEntry.o} ov)`;
        
        if (inningText.includes(t1Lower)) {
          t1Score = formatted;
        } else if (inningText.includes(t2Lower)) {
          t2Score = formatted;
        } else {
          // Check for individual words to match abbreviation or shortened names
          const t1Words = t1Lower.split(/\s+/).filter(w => w.length > 2);
          const t2Words = t2Lower.split(/\s+/).filter(w => w.length > 2);
          
          if (t1Words.some(word => inningText.includes(word))) {
            t1Score = formatted;
          } else if (t2Words.some(word => inningText.includes(word))) {
            t2Score = formatted;
          }
        }
      });
    }
    
    // Determine start/end parameters
    let matchStarted = match.matchStarted === true;
    let matchEnded = match.matchEnded === true;
    
    // Fallback status logic
    let statusText = match.status || "";
    if (statusText.toLowerCase().includes("won by") || statusText.toLowerCase().includes("won")) {
      matchEnded = true;
      matchStarted = true;
    }
    
    return {
      id: match.id || `match-${Math.random().toString(36).substr(2, 9)}`,
      name: match.name || `${t1Name} vs ${t2Name}`,
      matchType: match.matchType || "T20",
      status: statusText || "Match ongoing",
      venue: match.venue || "Venue unspecified",
      date: match.date || new Date().toISOString().split('T')[0],
      team1: {
        name: t1Name,
        score: t1Score
      },
      team2: {
        name: t2Name,
        score: t2Score
      },
      matchStarted: matchStarted,
      matchEnded: matchEnded
    };
  });
}

// --- Render Matches Grid ---
function renderMatches() {
  const filtered = currentMatches.filter(match => {
    // 1. Text Search matching
    const searchStr = `${match.team1?.name} ${match.team2?.name} ${match.venue} ${match.name}`.toLowerCase();
    const matchesSearch = searchStr.includes(searchFilter);
    
    // 2. Dropdown Filter matching
    let matchesStatus = false;
    const statusLower = (match.status || "").toLowerCase();
    
    if (statusFilter === "all") {
      matchesStatus = true;
    } else if (statusFilter === "result") {
      // Completed matches
      matchesStatus = match.matchEnded || statusLower.includes("won") || statusLower.includes("drawn") || statusLower.includes("abandoned");
    } else if (statusFilter === "live") {
      // Live matches
      const isEnded = match.matchEnded || statusLower.includes("won") || statusLower.includes("drawn") || statusLower.includes("abandoned");
      matchesStatus = match.matchStarted && !isEnded;
    } else if (statusFilter === "upcoming") {
      // Upcoming matches
      matchesStatus = !match.matchStarted && !statusLower.includes("won") && !statusLower.includes("drawn") && !statusLower.includes("abandoned");
    }
    
    return matchesSearch && matchesStatus;
  });
  
  if (filtered.length === 0) {
    showState("empty");
    return;
  }
  
  // Render cards
  matchesGrid.innerHTML = "";
  filtered.forEach(match => {
    const card = createMatchCard(match);
    matchesGrid.appendChild(card);
  });
  
  showState("grid");
}

function createMatchCard(match) {
  const card = document.createElement("div");
  card.className = "match-card";
  card.setAttribute("role", "button");
  card.setAttribute("tabindex", "0");
  
  // Status Badge Class
  let badgeClass = "upcoming";
  let badgeText = "Upcoming";
  const statusLower = (match.status || "").toLowerCase();
  
  if (match.matchEnded || statusLower.includes("won") || statusLower.includes("drawn") || statusLower.includes("abandoned")) {
    badgeClass = "result";
    badgeText = "Result";
  } else if (match.matchStarted) {
    badgeClass = "live";
    badgeText = "Live";
  }

  // Get Initials for Avatars
  const t1Initials = getTeamInitials(match.team1?.name);
  const t2Initials = getTeamInitials(match.team2?.name);

  // Determine winner for stylings
  const t1Winner = isWinner(match.team1?.name, match.status);
  const t2Winner = isWinner(match.team2?.name, match.status);

  // Check if result description exists
  const hasResult = statusLower.includes("won") || statusLower.includes("drawn") || statusLower.includes("abandoned");
  const isSerbia = isSerbiaMatch(match);
  
  card.innerHTML = `
    <div class="card-header">
      <span class="match-tag" title="${match.name}">${(match.matchType || "T20").toUpperCase()} Match</span>
      <span class="status-indicator ${badgeClass}">${badgeText}</span>
    </div>
    
    <div class="teams-section">
      <div class="team-row ${t1Winner ? 'winner' : ''}">
        <div class="team-avatar">${t1Initials}</div>
        <span class="team-name" title="${match.team1?.name}">${match.team1?.name}</span>
        ${match.team1?.score ? `<span class="team-score">${match.team1.score}</span>` : ''}
      </div>
      
      <div class="vs-divider">vs</div>
      
      <div class="team-row ${t2Winner ? 'winner' : ''}">
        <div class="team-avatar">${t2Initials}</div>
        <span class="team-name" title="${match.team2?.name}">${match.team2?.name}</span>
        ${match.team2?.score ? `<span class="team-score">${match.team2.score}</span>` : ''}
      </div>
    </div>
    
    <div class="info-section">
      <i class="fa-solid fa-location-dot info-icon"></i>
      <span class="info-text" title="${match.venue}">📍 ${match.venue}</span>
    </div>
    
    ${hasResult ? `
      <div class="result-section ${isSerbia ? 'won-red' : ''}">
        <span class="result-icon">✅</span>
        <span class="result-text" title="${match.status}">${match.status}</span>
      </div>
    ` : ''}
  `;
  
  // Click event triggers detail modal
  card.addEventListener("click", () => openDetails(match));
  
  // Accessibility support
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openDetails(match);
    }
  });
  
  return card;
}

// --- Helpers ---
function getTeamInitials(name) {
  if (!name) return "?";
  // Filter out terms like "Women", "U19", "XI" to get clean initials
  const cleaned = name.replace(/women|u19|xi|u-19|u23|under-19/gi, "").trim();
  const words = cleaned.split(/\s+/);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function isWinner(teamName, status) {
  if (!teamName || !status) return false;
  const statusLower = status.toLowerCase();
  const teamLower = teamName.toLowerCase();
  
  // Check if team name is in the result sentence and "won" is also there
  if (statusLower.includes("won") && statusLower.includes(teamLower)) {
    return true;
  }
  return false;
}

// Styling modifier helper for specific Serbia match requested by user
function isSerbiaMatch(match) {
  const statusLower = (match.status || "").toLowerCase();
  return statusLower.includes("serbia women") && statusLower.includes("won");
}

function formatDate(dateStr) {
  if (!dateStr) return "TBD";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  } catch (e) {
    return dateStr;
  }
}

// --- UI States Manager ---
function showState(state) {
  loadingState.style.display = state === "loading" ? "flex" : "none";
  errorState.style.display = state === "error" ? "flex" : "none";
  emptyState.style.display = state === "empty" ? "flex" : "none";
  matchesGrid.style.display = state === "grid" ? "grid" : "none";
}

function showErrorState(message) {
  showState("error");
  errorTitle.textContent = "Data Synchronization Failed";
  errorMessage.textContent = message || "Please check your network connection and ensure your API Key is valid.";
  
  // Banner adjustment
  statusBanner.className = "status-banner";
  statusBadge.className = "badge";
  statusBadge.style.background = "rgba(255, 23, 68, 0.15)";
  statusBadge.style.color = "var(--status-live)";
  statusBadge.style.border = "1px solid rgba(255, 23, 68, 0.3)";
  statusBadge.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> Disconnected`;
  statusText.textContent = "Failed to synchronize with CricAPI.";
}

const errorTitle = document.getElementById("error-title");
const errorMessage = document.getElementById("error-message");

function updateLastUpdated() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  lastUpdatedText.textContent = `Last updated: ${timeStr}`;
}

// --- Auto Refresh Controllers ---
function startAutoRefresh() {
  stopAutoRefresh();
  autoRefreshTimer = setInterval(() => {
    if (feedMode === "live") {
      fetchMatches();
    }
  }, REFRESH_INTERVAL_MS);
}

function stopAutoRefresh() {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
}
