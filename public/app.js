const socket = io();
const state = {
  role: "teacher",
  room: "riyazi-101",
  name: "استاد محمدی",
  students: [],
  exam: null,
  cameraEnabled: false,
  micEnabled: false,
  localStream: null,
  peerConnections: new Map()
};

const $ = (selector) => document.querySelector(selector);
const faNumber = (number) => new Intl.NumberFormat("fa-IR").format(number);

function switchView(name) {
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
  $(`#${name}View`)?.classList.add("active");
  document.querySelector(`[data-view="${name}"]`)?.classList.add("active");
  const titles = { overview: "داشبورد مراقبت زنده", exam: "آزمون آنلاین", students: "فهرست دانش‌آموزان", chat: "گفت‌وگو و دستیار هوشمند" };
  $("#pageTitle").textContent = titles[name];
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});
document.querySelectorAll("[data-view-link]").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.viewLink));
});

$("#themeToggle").addEventListener("click", () => document.body.classList.toggle("dark"));

$("#roleSwitch").addEventListener("click", () => {
  state.role = state.role === "teacher" ? "student" : "teacher";
  $("#roleSwitch").textContent = state.role === "teacher" ? "ورود دانش‌آموز" : "ورود معلم";
  $("#studentName").value = state.role === "teacher" ? "استاد محمدی" : "دانش‌آموز جدید";
  $("#loginTitle").textContent = state.role === "teacher" ? "ورود به کلاس ریاضی ۱۰۱" : "ورود به آزمون ریاضی";
  $("#teacherPassword").hidden = state.role !== "teacher";
  $("#loginModal").classList.remove("hidden");
});

$("#joinClass").addEventListener("click", () => {
  state.name = $("#studentName").value.trim() || (state.role === "teacher" ? "استاد محمدی" : "دانش‌آموز");
  $("#sideName").textContent = state.name;
  $("#loginModal").classList.add("hidden");
  socket.emit("join", {
    room: state.room,
    name: state.name,
    role: state.role,
    teacherPassword: $("#teacherPassword").value
  });
  $("#teacherPassword").value = "";
  if (state.role === "student") startStudentMedia();
});

socket.on("connect", () => {
  if (state.role !== "teacher" || !$("#loginModal").classList.contains("hidden")) return;
  socket.emit("join", { room: state.room, name: state.name, role: state.role });
  if (state.role === "student") startStudentMedia();
});

socket.on("join_error", (message) => {
  $("#loginModal").classList.remove("hidden");
  alert(message);
});

setInterval(() => {
  if (state.role === "teacher" && socket.connected) {
    socket.emit("request_student_media");
  }
  socket.emit("heartbeat");
}, 10000);

socket.on("room_state", (payload) => {
  state.students = payload.students || [];
  state.exam = payload.exam || state.exam;
  renderStudents();
});

socket.on("exam_started", (exam) => {
  state.exam = exam;
  $("#examStatus").textContent = "در حال برگزاری";
  $("#startExam").textContent = "امتحان در حال اجرا";
  $("#startExam").disabled = true;
});

socket.on("exam_stopped", () => {
  state.exam.active = false;
  $("#examStatus").textContent = "پایان یافته";
  $("#startExam").textContent = "شروع امتحان";
  $("#startExam").disabled = false;
});

function renderStudents() {
  const online = state.students.filter((student) => student.status === "آنلاین").length;
  $("#onlineCount").textContent = faNumber(online);
  $("#presentCount").textContent = faNumber(state.students.length);
  const warnings = state.students.reduce((total, student) => total + (student.violations || 0), 0);
  $("#warningCount").textContent = faNumber(warnings);
  $("#cameraCount").textContent = faNumber(state.students.filter((student) => student.camera).length) + " دوربین";

  const list = $("#studentList");
  list.innerHTML = state.students.length ? state.students.slice(0, 5).map((student) => `
    <div class="student-row">
      <div class="student-info"><div class="avatar">${escapeHtml(student.name.charAt(0))}</div><div><strong>${escapeHtml(student.name)}</strong><span>${student.camera ? "دوربین روشن" : "دوربین خاموش"}</span></div></div>
      <span class="status-pill ${student.status === "درخطر" ? "danger" : student.status === "هشدار" ? "warning" : ""}">${escapeHtml(student.status)}</span>
      <span>${student.violations || 0} هشدار</span>
    </div>`).join("") : `<div class="student-row"><span>هنوز دانش‌آموزی وارد نشده است</span></div>`;

  $("#studentTable").innerHTML = state.students.length ? state.students.map((student) => `
    <tr>
      <td>${escapeHtml(student.name)}</td>
      <td><span class="status-pill ${student.status === "درخطر" ? "danger" : student.status === "هشدار" ? "warning" : ""}">${escapeHtml(student.status)}</span></td>
      <td>${student.camera ? "روشن" : "خاموش"}</td>
      <td>${faNumber(student.violations || 0)}</td>
      <td>${formatTime(student.lastSeen)}</td>
    </tr>`).join("") : `<tr><td colspan="5">اطلاعات حضوری وجود ندارد</td></tr>`;

  if (state.role === "teacher") renderVideoTiles();
}

function renderVideoTiles() {
  const grid = $("#videoGrid");
  const withCamera = state.students.filter((student) => student.camera);
  if (!withCamera.length) {
    grid.innerHTML = `<div class="empty-camera"><div class="camera-placeholder">◉</div><strong>منتظر ورود دانش‌آموزان</strong><span>تصاویر دوربین اینجا به‌صورت زنده نمایش داده می‌شود</span></div>`;
  }
}

function formatTime(timestamp) {
  if (!timestamp) return "-";
  return new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(timestamp);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
}

$("#startExam").addEventListener("click", () => {
  if (state.role !== "teacher") return;
  const duration = Number($("#examDuration").value);
  socket.emit("start_exam", { duration });
});

setInterval(() => {
  if (!state.exam?.active || !state.exam.endsAt) return;
  const remaining = Math.max(0, state.exam.endsAt - Date.now());
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  const text = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  $("#timerMain").textContent = text;
  $("#timerTop").textContent = text;
  const ratio = remaining / (state.exam.duration * 60000);
  $("#timerProgress").style.strokeDashoffset = String(326.7 * (1 - ratio));
  if (remaining === 0) $("#examStatus").textContent = "زمان تمام شد";
}, 500);

async function startStudentMedia() {
  try {
    state.localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    $("#localVideo").srcObject = state.localStream;
    state.cameraEnabled = true;
    state.micEnabled = true;
    socket.emit("media_status", { camera: true, mic: true });
  } catch (_error) {
    state.cameraEnabled = false;
    state.micEnabled = false;
    socket.emit("media_status", { camera: false, mic: false });
  }
}

async function createPeerConnection(targetId, isOfferer) {
  if (!state.localStream && state.role === "student") return;
  const existingPeer = state.peerConnections.get(targetId);
  if (existingPeer && existingPeer.connectionState !== "closed") return existingPeer;
  const peer = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
  });
  state.peerConnections.set(targetId, peer);

  peer.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit("webrtc_ice", { targetId, candidate: event.candidate });
    }
  };

  peer.ontrack = (event) => {
    addRemoteVideo(targetId, event.streams[0]);
  };

  if (state.localStream) {
    state.localStream.getTracks().forEach((track) => peer.addTrack(track, state.localStream));
  }

  if (isOfferer) {
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    socket.emit("webrtc_offer", { targetId, description: offer });
  }
  return peer;
}

function addRemoteVideo(sourceId, stream) {
  const grid = $("#videoGrid");
  const existing = grid.querySelector(`[data-peer="${sourceId}"]`);
  if (existing) return;
  const empty = grid.querySelector(".empty-camera");
  if (empty) empty.remove();
  const tile = document.createElement("div");
  tile.className = "student-video";
  tile.dataset.peer = sourceId;
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  video.srcObject = stream;
  const label = document.createElement("label");
  const student = state.students.find((item) => item.id === sourceId);
  label.textContent = student?.name || "دانش‌آموز";
  tile.append(video, label);
  grid.appendChild(tile);
  $("#cameraCount").textContent = faNumber(grid.querySelectorAll(".student-video").length) + " دوربین";
}

socket.on("media_request", async ({ teacherId }) => {
  if (state.role === "student" && state.cameraEnabled) {
    await createPeerConnection(teacherId, true);
  }
});

socket.on("webrtc_offer", async ({ sourceId, description }) => {
  if (state.role !== "teacher") return;
  const peer = await createPeerConnection(sourceId, false);
  await peer.setRemoteDescription(description);
  const answer = await peer.createAnswer();
  await peer.setLocalDescription(answer);
  socket.emit("webrtc_answer", { targetId: sourceId, description: answer });
});

socket.on("webrtc_answer", async ({ sourceId, description }) => {
  const peer = state.peerConnections.get(sourceId);
  if (peer) await peer.setRemoteDescription(description);
});

socket.on("webrtc_ice", async ({ sourceId, candidate }) => {
  const peer = state.peerConnections.get(sourceId);
  if (peer && candidate) await peer.addIceCandidate(candidate);
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.role === "student") {
    socket.emit("violation", { type: "تغییر تب", details: "صفحه آزمون از حالت فعال خارج شد" });
    addAiItem("هشدار تغییر تب", "دانش‌آموز خارج از صفحه آزمون قرار گرفت");
  }
});

document.addEventListener("copy", (event) => {
  if (state.role === "student") {
    event.preventDefault();
    socket.emit("violation", { type: "کپی", details: "تلاش برای کپی کردن متن" });
  }
});

document.addEventListener("paste", (event) => {
  if (state.role === "student") {
    event.preventDefault();
    socket.emit("violation", { type: "چسباندن", details: "تلاش برای وارد کردن متن از بیرون" });
  }
});

document.addEventListener("keydown", (event) => {
  if (state.role !== "student") return;
  if (event.ctrlKey && ["c", "v", "u", "p"].includes(event.key.toLowerCase())) {
    event.preventDefault();
  }
});

socket.on("violation", (violation) => {
  addAiItem("هشدار هوشمند", `${violation.name}: ${violation.type}`);
});

function addAiItem(title, details) {
  const item = document.createElement("div");
  item.className = "ai-item";
  item.innerHTML = `<span>◎</span><p><strong>${escapeHtml(title)}</strong><small>${escapeHtml(details)}</small></p>`;
  $("#aiFeed").prepend(item);
}

$("#chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#chatInput");
  const message = input.value.trim();
  if (!message) return;
  socket.emit("chat_message", message);
  input.value = "";
});

socket.on("chat_message", (entry) => {
  const messages = $("#chatMessages");
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${entry.role === "teacher" ? "teacher" : entry.role === "ai" ? "ai" : ""}`;
  bubble.innerHTML = `<small>${escapeHtml(entry.sender)}</small>${escapeHtml(entry.message)}`;
  messages.appendChild(bubble);
  messages.scrollTop = messages.scrollHeight;
  if (entry.role !== "ai") {
    const badge = $("#chatBadge");
    badge.textContent = String(Number(badge.textContent) + 1);
  }
});

$("#aiCheck").addEventListener("click", () => {
  const answer = $("#answerBox").value.trim();
  const result = $("#aiAnswer");
  if (!answer) {
    result.textContent = "ابتدا پاسخ خود را وارد کنید.";
  } else if (/x\s*[=²]?/.test(answer) || answer.includes("2") || answer.includes("3")) {
    result.textContent = "بررسی اولیه: پاسخ احتمالاً شامل ریشه‌های معادله است. ریشه‌های درست 2 و 3 هستند.";
  } else {
    result.textContent = "پاسخ نیازمند بازبینی است؛ از معادله درجه دوم و تجزیه عبارت استفاده کنید.";
  }
  result.classList.add("show");
});
