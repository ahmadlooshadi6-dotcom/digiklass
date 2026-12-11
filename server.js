const path = require("path");
const http = require("http");
const fs = require("fs");
const os = require("os");
const express = require("express");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const dataPath = path.join(__dirname, "classroom-data.json");
const data = loadData();

app.use(express.json());

function loadData() {
  try {
    const saved = JSON.parse(fs.readFileSync(dataPath, "utf8"));
    return {
      students: saved.students || [],
      attendance: saved.attendance || [],
      violations: saved.violations || [],
      chat: saved.chat || [],
      examResults: saved.examResults || []
    };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { students: [], attendance: [], violations: [], chat: [], examResults: [] };
  }
}

function saveData() {
  fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
}

function addAttendance(studentId, name, room, status) {
  data.attendance.push({
    id: `${studentId}-${Date.now()}`,
    student_id: studentId,
    name,
    room,
    status,
    event_time: Date.now()
  });
  saveData();
}

app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "public", "home.html")));
app.get("/teacher", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.get("/student", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.get("/exam", (_req, res) => res.redirect("/exam/grade9/chapter1"));
app.get("/exam/grade9/chapter1", (_req, res) => res.sendFile(path.join(__dirname, "docs", "index.html")));
app.use(express.static(path.join(__dirname, "public")));
app.use("/exam", express.static(path.join(__dirname, "docs")));

const rooms = new Map();

function getRoom(room) {
  if (!rooms.has(room)) {
    rooms.set(room, {
      exam: { active: false, duration: 45, startedAt: null, endsAt: null },
      students: new Map(),
      locations: new Map(),
      violations: []
    });
  }
  return rooms.get(room);
}

function publicStudent(student) {
  return {
    id: student.id,
    name: student.name,
    status: student.status,
    joinedAt: student.joinedAt,
    lastSeen: student.lastSeen,
    camera: student.camera,
    mic: student.mic,
    violations: student.violations || 0
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, time: Date.now() });
});

app.get("/api/room/:room/state", (req, res) => {
  const room = getRoom(req.params.room);
  res.json({
    exam: room.exam,
    students: [...room.students.values()].map(publicStudent)
  });
});

app.get("/api/room/:room/attendance", (req, res) => {
  const rows = data.attendance
    .filter((entry) => entry.room === req.params.room)
    .sort((a, b) => b.event_time - a.event_time)
    .slice(0, 300);
  res.json(rows);
});

io.on("connection", (socket) => {
  socket.on("join", ({ room = "riyazi-101", name = "کاربر", role = "student", teacherPassword }) => {
    if (role === "teacher" && (!process.env.TEACHER_PASSWORD || teacherPassword !== process.env.TEACHER_PASSWORD)) {
      socket.emit("join_error", "رمز معلم نادرست است یا روی سرور تنظیم نشده است.");
      return;
    }

    socket.join(room);
    socket.data.room = room;
    socket.data.name = name;
    socket.data.role = role;
    socket.data.joinedAt = Date.now();

    const roomState = getRoom(room);
    if (role === "teacher") {
      socket.join(`${room}:teachers`);
      socket.emit("student_locations", [...roomState.locations.values()]);
      socket.emit("exam_results", data.examResults.filter((result) => result.room === room));
    }
    if (role === "student") {
      const student = {
        id: socket.id,
        name,
        status: "آنلاین",
        joinedAt: socket.data.joinedAt,
        lastSeen: Date.now(),
        camera: false,
        mic: false,
        violations: 0
      };
      roomState.students.set(socket.id, student);
      data.students.push({
        id: socket.id,
        name,
        status: "آنلاین",
        room,
        last_seen: Date.now()
      });
      addAttendance(socket.id, name, room, "ورود");
    }

    io.to(room).emit("room_state", {
      exam: roomState.exam,
      students: [...roomState.students.values()].map(publicStudent)
    });
  });

  socket.on("heartbeat", () => {
    const room = socket.data.room;
    if (!room) return;
    const roomState = getRoom(room);
    const student = roomState.students.get(socket.id);
    if (student) {
      student.lastSeen = Date.now();
      student.status = "آنلاین";
    }
  });

  socket.on("media_status", ({ camera, mic }) => {
    const room = socket.data.room;
    if (!room) return;
    const roomState = getRoom(room);
    const student = roomState.students.get(socket.id);
    if (student) {
      student.camera = Boolean(camera);
      student.mic = Boolean(mic);
    }
    io.to(room).emit("room_state", {
      exam: roomState.exam,
      students: [...roomState.students.values()].map(publicStudent)
    });
  });

  socket.on("student_location", (payload = {}) => {
    const room = socket.data.room;
    if (socket.data.role !== "student" || !room) return;
    const { latitude, longitude, accuracy } = payload;
    if (
      typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180
    ) return;

    const roomState = getRoom(room);
    const student = roomState.students.get(socket.id);
    if (!student) return;
    const location = {
      id: socket.id,
      name: student.name,
      latitude,
      longitude,
      accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null,
      updatedAt: Date.now()
    };
    roomState.locations.set(socket.id, location);
    io.to(`${room}:teachers`).emit("student_location", location);
  });

  socket.on("exam_submit", (payload = {}) => {
    const room = socket.data.room;
    if (socket.data.role !== "student" || !room) return;
    const { name, chapter, score, total } = payload;
    if (
      typeof name !== "string" || !name.trim() ||
      chapter !== "grade9-chapter1" ||
      !Number.isInteger(score) || score < 0 ||
      !Number.isInteger(total) || total < 1 || score > total
    ) return;

    const result = {
      id: `${socket.id}-${Date.now()}`,
      room,
      studentName: name.trim().slice(0, 60),
      chapter,
      score,
      total,
      submittedAt: Date.now()
    };
    data.examResults.push(result);
    saveData();
    io.to(`${room}:teachers`).emit("exam_result", result);
  });

  socket.on("stop_location_sharing", () => {
    const room = socket.data.room;
    if (socket.data.role !== "student" || !room) return;
    const roomState = getRoom(room);
    if (roomState.locations.delete(socket.id)) {
      io.to(`${room}:teachers`).emit("student_location_removed", socket.id);
    }
  });

  socket.on("request_student_media", () => {
    if (socket.data.role !== "teacher") return;
    const room = socket.data.room;
    if (!room) return;
    io.to(room).emit("media_request", { teacherId: socket.id });
  });

  socket.on("start_exam", ({ duration = 45 }) => {
    if (socket.data.role !== "teacher") return;
    const room = socket.data.room;
    if (!room) return;
    const roomState = getRoom(room);
    const now = Date.now();
    roomState.exam = {
      active: true,
      duration: Number(duration),
      startedAt: now,
      endsAt: now + Number(duration) * 60000
    };
    io.to(room).emit("exam_started", roomState.exam);
  });

  socket.on("stop_exam", () => {
    if (socket.data.role !== "teacher") return;
    const room = socket.data.room;
    if (!room) return;
    const roomState = getRoom(room);
    roomState.exam.active = false;
    io.to(room).emit("exam_stopped");
  });

  socket.on("chat_message", (message) => {
    const room = socket.data.room;
    if (!room || typeof message !== "string" || !message.trim()) return;
    const clean = message.trim().slice(0, 2000);
    const entry = {
      id: `${socket.id}-${Date.now()}`,
      sender: socket.data.name,
      role: socket.data.role,
      message: clean,
      createdAt: Date.now()
    };
    data.chat.push({ room, ...entry });
    saveData();
    io.to(room).emit("chat_message", entry);

    if (/کد|جواب|تقلب|تست/i.test(clean)) {
      const reply = "دقت کنید: در این محیط ارسال درخواست‌های تقلب یا پاسخ‌نامه مجاز نیست.";
      setTimeout(() => {
        io.to(socket.id).emit("chat_message", {
          id: `ai-${Date.now()}`,
          sender: "دستیار هوشمند",
          role: "ai",
          message: reply,
          createdAt: Date.now()
        });
      }, 300);
    }
  });

  socket.on("violation", (payload) => {
    const room = socket.data.room;
    if (!room) return;
    const roomState = getRoom(room);
    const student = roomState.students.get(socket.id);
    if (!student) return;

    const violation = {
      type: payload?.type || "unknown",
      details: payload?.details || "",
      time: Date.now()
    };
    student.violations += 1;
    student.status = student.violations >= 3 ? "درخطر" : "هشدار";
    roomState.violations.push({ name: student.name, studentId: student.id, ...violation });

    data.violations.push({
      student_id: student.id,
      name: student.name,
      type: violation.type,
      details: violation.details,
      created_at: violation.time
    });
    saveData();

    io.to(room).emit("violation", {
      studentId: student.id,
      name: student.name,
      ...violation
    });
    io.to(room).emit("room_state", {
      exam: roomState.exam,
      students: [...roomState.students.values()].map(publicStudent)
    });
  });

  socket.on("webrtc_offer", ({ targetId, description }) => {
    io.to(targetId).emit("webrtc_offer", {
      sourceId: socket.id,
      description
    });
  });

  socket.on("webrtc_answer", ({ targetId, description }) => {
    io.to(targetId).emit("webrtc_answer", { sourceId: socket.id, description });
  });

  socket.on("webrtc_ice", ({ targetId, candidate }) => {
    io.to(targetId).emit("webrtc_ice", {
      sourceId: socket.id,
      candidate
    });
  });

  socket.on("disconnect", () => {
    const room = socket.data.room;
    if (!room) return;
    const roomState = getRoom(room);
    const student = roomState.students.get(socket.id);
    if (student) {
      roomState.locations.delete(socket.id);
      io.to(`${room}:teachers`).emit("student_location_removed", socket.id);
      student.status = "خارج‌شده";
      student.camera = false;
      student.mic = false;
      const savedStudent = data.students.find((entry) => entry.id === socket.id);
      if (savedStudent) {
        savedStudent.status = "خارج‌شده";
        savedStudent.last_seen = Date.now();
      }
      addAttendance(socket.id, student.name, room, "خروج");
      io.to(room).emit("room_state", {
        exam: roomState.exam,
        students: [...roomState.students.values()].map(publicStudent)
      });
    }
  });
});

setInterval(() => {
  for (const [roomName, roomState] of rooms) {
    let changed = false;
    for (const student of roomState.students.values()) {
      if (Date.now() - student.lastSeen > 15000 && student.status !== "خارج‌شده") {
        student.status = "قطع ارتباط";
        changed = true;
      }
    }
    if (changed) {
      io.to(roomName).emit("room_state", {
        exam: roomState.exam,
        students: [...roomState.students.values()].map(publicStudent)
      });
    }
  }
}, 5000);

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "0.0.0.0";
function listenOnAvailablePort(candidatePort, attempts = 0) {
  const onError = (error) => {
    server.removeListener("listening", onListening);
    if (error.code === "EADDRINUSE" && attempts < 50) {
      const nextPort = candidatePort >= 65535 ? 0 : candidatePort + 1;
      console.warn(`Port ${candidatePort} is busy; trying ${nextPort || "an available port"}.`);
      listenOnAvailablePort(nextPort, attempts + 1);
      return;
    }
    console.error("Unable to start DigiKlass:", error);
    process.exitCode = 1;
  };
  const onListening = () => {
    server.removeListener("error", onError);
    const activePort = server.address().port;
    console.log(`DigiKlass listening on http://127.0.0.1:${activePort}`);
    for (const interfaces of Object.values(os.networkInterfaces())) {
      for (const network of interfaces || []) {
        if (network.family === "IPv4" && !network.internal) {
          console.log(`Other devices on your Wi-Fi: http://${network.address}:${activePort}`);
        }
      }
    }
    if (process.env.PUBLIC_TUNNEL === "1") {
      startPublicTunnel(activePort);
    }
  };

  server.once("error", onError);
  server.once("listening", onListening);
  server.listen(candidatePort, host);
}

async function startPublicTunnel(activePort) {
  const pendingNotice = setTimeout(() => {
    console.error("HTTPS link is taking longer than expected; check your internet connection.");
  }, 20000);
  try {
    const localtunnel = require("localtunnel");
    const tunnel = await localtunnel({ port: activePort, local_host: "127.0.0.1" });
    clearTimeout(pendingNotice);
    console.log(`Public HTTPS site: ${tunnel.url}`);
    console.log(`Student panel: ${tunnel.url}/student`);
    console.log(`Teacher panel: ${tunnel.url}/teacher`);
    console.log(`Grade 9 chapter 1 exam: ${tunnel.url}/exam/grade9/chapter1`);
    tunnel.on("error", (error) => {
      console.error("Public HTTPS tunnel error:", error.message);
    });
    tunnel.on("close", () => {
      console.warn("Public HTTPS tunnel closed. Restart Termux to create a new link.");
    });
  } catch (error) {
    clearTimeout(pendingNotice);
    console.error("Could not create the public HTTPS link:", error.message);
    console.error("Check the internet connection and restart Termux.");
  }
}

listenOnAvailablePort(port);
