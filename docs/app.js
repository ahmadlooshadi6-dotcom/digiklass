const socket = io();
const examRoom = "riyazi-101";
const questions = [
  {
    question: "کدام نماد برای نشان دادن «عضو بودن» عدد ۳ در مجموعهٔ A به کار می‌رود؟",
    options: ["۳ ⊂ A", "۳ ∈ A", "A ∈ ۳", "۳ = A"],
    answer: 1,
    explanation: "نماد ∈ یعنی «عضو مجموعه است»؛ نماد ⊂ برای زیرمجموعه بودن مجموعه‌هاست."
  },
  {
    question: "اگر A = {۱، ۲، ۳} باشد، کدام عبارت درست است؟",
    options: ["۴ ∈ A", "۲ ∈ A", "{۲} ∈ A", "A ∈ ۱"],
    answer: 1,
    explanation: "عدد ۲ یکی از اعضای مجموعهٔ A است؛ پس ۲ ∈ A."
  },
  {
    question: "مجموعهٔ اعداد طبیعی کوچک‌تر از ۵ کدام است؟",
    options: ["{۰، ۱، ۲، ۳، ۴، ۵}", "{۱، ۲، ۳، ۴}", "{۱، ۲، ۳، ۴، ۵}", "{۰، ۱، ۲، ۳، ۴}"],
    answer: 1,
    explanation: "اعداد طبیعی کوچک‌تر از ۵ عبارت‌اند از ۱، ۲، ۳ و ۴."
  },
  {
    question: "اگر A = {۱، ۲} و B = {۱، ۲، ۳} باشد، کدام رابطه درست است؟",
    options: ["A ∈ B", "B ⊂ A", "A ⊂ B", "A = B"],
    answer: 2,
    explanation: "هر دو عضو A در B نیز هستند؛ پس A زیرمجموعهٔ B است: A ⊂ B."
  },
  {
    question: "مجموعهٔ تهی نسبت به هر مجموعه چه رابطه‌ای دارد؟",
    options: ["زیرمجموعهٔ هر مجموعه است", "عضو هر مجموعه است", "با هر مجموعه برابر است", "زیرمجموعهٔ هیچ مجموعه‌ای نیست"],
    answer: 0,
    explanation: "مجموعهٔ تهی زیرمجموعهٔ هر مجموعه‌ای است."
  },
  {
    question: "اگر A = {۱، ۲، ۳} و B = {۳، ۴} باشد، A ∪ B کدام است؟",
    options: ["{۳}", "{۱، ۲، ۴}", "{۱، ۲، ۳، ۴}", "{۱، ۲، ۳، ۳، ۴}"],
    answer: 2,
    explanation: "اجتماع شامل همهٔ عضوهای A یا B است و عضو مشترک را فقط یک بار می‌نویسیم."
  },
  {
    question: "با همان مجموعه‌های A = {۱، ۲، ۳} و B = {۳، ۴}، اشتراک A و B چیست؟",
    options: ["{۱، ۲، ۳، ۴}", "{۱، ۲}", "{۳}", "{۴}"],
    answer: 2,
    explanation: "اشتراک شامل عضوهایی است که در هر دو مجموعه باشند؛ تنها عضو مشترک ۳ است."
  },
  {
    question: "اگر A = {۲، ۴، ۶} و B = {۴، ۵} باشد، A − B کدام است؟",
    options: ["{۴}", "{۲، ۶}", "{۲، ۴، ۵، ۶}", "{۵}"],
    answer: 1,
    explanation: "A − B شامل عضوهای A است که در B نیستند؛ بنابراین {۲، ۶}."
  },
  {
    question: "اگر مجموعهٔ مرجع U = {۱، ۲، ۳، ۴، ۵} و A = {۲، ۴} باشد، متمم A چیست؟",
    options: ["{۲، ۴}", "{۱، ۳، ۵}", "{۱، ۲، ۳، ۴، ۵}", "{۵}"],
    answer: 1,
    explanation: "متمم A شامل عضوهای مجموعهٔ مرجع است که در A نیستند: {۱، ۳، ۵}."
  },
  {
    question: "یک مجموعهٔ سه‌عضوی چند زیرمجموعه دارد؟",
    options: ["۳", "۶", "۸", "۹"],
    answer: 2,
    explanation: "تعداد زیرمجموعه‌های مجموعهٔ n عضوی برابر ۲ به توان n است؛ پس ۲³ = ۸."
  }
];

const state = {
  name: "",
  current: 0,
  answers: Array(questions.length).fill(null),
  secondsLeft: 20 * 60,
  timer: null,
  finished: false
};

const $ = (selector) => document.querySelector(selector);
const fa = (number) => new Intl.NumberFormat("fa-IR").format(number);

$("#startForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.name = $("#studentName").value.trim();
  if (!state.name) return;
  socket.emit("join", { room: examRoom, name: state.name, role: "student" });
  $("#intro").hidden = true;
  $("#exam").hidden = false;
  $("#welcome").textContent = `موفق باشی، ${state.name}`;
  renderQuestion();
  state.timer = window.setInterval(tick, 1000);
});

function tick() {
  if (state.finished) return;
  state.secondsLeft -= 1;
  renderTimer();
  if (state.secondsLeft <= 0) finishExam();
}

function renderTimer() {
  const minutes = Math.floor(state.secondsLeft / 60);
  const seconds = state.secondsLeft % 60;
  $(".timer strong").textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  $("#timer").classList.toggle("urgent", state.secondsLeft <= 60);
}

function renderQuestion() {
  const item = questions[state.current];
  $("#questionNumber").textContent = `پرسش ${fa(state.current + 1)} از ${fa(questions.length)}`;
  $("#answeredCount").textContent = `${fa(state.answers.filter((answer) => answer !== null).length)} پاسخ داده‌شده`;
  $("#questionText").textContent = item.question;
  $("#options").replaceChildren();

  item.options.forEach((option, index) => {
    const label = document.createElement("label");
    label.className = `option${state.answers[state.current] === index ? " selected" : ""}`;
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "answer";
    input.value = String(index);
    input.checked = state.answers[state.current] === index;
    input.addEventListener("change", () => {
      state.answers[state.current] = index;
      renderQuestion();
    });
    const text = document.createElement("span");
    text.textContent = option;
    label.append(input, text);
    $("#options").append(label);
  });

  $("#previousBtn").disabled = state.current === 0;
  $("#nextBtn").hidden = state.current === questions.length - 1;
  $("#submitBtn").hidden = state.current !== questions.length - 1;
  $("#progressBar").style.width = `${((state.current + 1) / questions.length) * 100}%`;
  renderDots();
}

function renderDots() {
  const dots = $("#questionDots");
  dots.replaceChildren();
  questions.forEach((_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = fa(index + 1);
    button.className = [
      index === state.current ? "current" : "",
      state.answers[index] !== null ? "done" : ""
    ].filter(Boolean).join(" ");
    button.setAttribute("aria-label", `رفتن به پرسش ${index + 1}`);
    button.addEventListener("click", () => {
      state.current = index;
      renderQuestion();
    });
    dots.append(button);
  });
}

$("#previousBtn").addEventListener("click", () => {
  if (state.current > 0) {
    state.current -= 1;
    renderQuestion();
  }
});

$("#nextBtn").addEventListener("click", () => {
  if (state.current < questions.length - 1) {
    state.current += 1;
    renderQuestion();
  }
});

$("#submitBtn").addEventListener("click", () => {
  const unanswered = state.answers.filter((answer) => answer === null).length;
  const confirmation = unanswered
    ? `${fa(unanswered)} پرسش بی‌پاسخ است. آزمون ثبت و تمام شود؟`
    : "آزمون ثبت و تمام شود؟";
  if (window.confirm(confirmation)) finishExam();
});

function finishExam() {
  if (state.finished) return;
  state.finished = true;
  window.clearInterval(state.timer);
  const score = state.answers.reduce((sum, answer, index) => sum + (answer === questions[index].answer ? 1 : 0), 0);
  socket.emit("exam_submit", {
    name: state.name,
    chapter: "grade9-chapter1",
    score,
    total: questions.length
  });
  $("#exam").hidden = true;
  $("#result").hidden = false;
  $("#resultTitle").textContent = `${state.name}، آزمونت تمام شد`;
  $("#resultMessage").textContent = score >= 8
    ? "عالی بود! نتیجه و پاسخ تشریحی را بررسی کن."
    : score >= 5
      ? "خوب پیش رفتی؛ پاسخ‌های تشریحی را مرور کن."
      : "برای یادگیری بیشتر، پاسخ‌های تشریحی را با دقت بخوان.";
  $("#score").textContent = `${fa(score)} / ${fa(questions.length)}`;
  renderReview();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderReview() {
  const review = $("#review");
  review.replaceChildren();
  questions.forEach((item, index) => {
    const correct = state.answers[index] === item.answer;
    const section = document.createElement("article");
    section.className = "review-item";
    const title = document.createElement("h3");
    title.textContent = `${fa(index + 1)}. ${item.question}`;
    const result = document.createElement("p");
    result.className = correct ? "correct" : "incorrect";
    result.textContent = correct ? "پاسخ شما درست است" : "پاسخ شما نادرست یا بی‌پاسخ است";
    const correctAnswer = document.createElement("p");
    correctAnswer.textContent = `پاسخ صحیح: ${item.options[item.answer]}`;
    const explanation = document.createElement("p");
    explanation.textContent = item.explanation;
    section.append(title, result, correctAnswer, explanation);
    review.append(section);
  });
}

$("#restartBtn").addEventListener("click", () => window.location.reload());
$("#printBtn").addEventListener("click", () => window.print());
