const questions = [
  {
    question: "حاصل جذر دوم ۱۴۴ کدام است؟",
    options: ["۱۰", "۱۲", "۱۴", "۱۶"],
    answer: 1,
    explanation: "۱۲ × ۱۲ = ۱۴۴، پس جذر دوم ۱۴۴ برابر ۱۲ است."
  },
  {
    question: "حاصل ۲³ × ۲² برابر کدام گزینه است؟",
    options: ["۱۶", "۲۴", "۳۲", "۶۴"],
    answer: 2,
    explanation: "در ضرب توان‌های هم‌پایه، توان‌ها جمع می‌شوند: ۲³ × ۲² = ۲⁵ = ۳۲."
  },
  {
    question: "اگر ۳x + ۵ = ۲۰ باشد، مقدار x چیست؟",
    options: ["۳", "۴", "۵", "۶"],
    answer: 2,
    explanation: "با کم‌کردن ۵ از دو طرف، ۳x = ۱۵ و در نتیجه x = ۵."
  },
  {
    question: "تجزیه عبارت x² − ۹ کدام است؟",
    options: ["(x − ۳)(x + ۳)", "(x − ۹)(x + ۱)", "(x − ۳)²", "(x + ۹)(x − ۱)"],
    answer: 0,
    explanation: "این عبارت تفاضل دو مربع است: a² − b² = (a − b)(a + b)."
  },
  {
    question: "مساحت مثلثی با قاعده ۸ سانتی‌متر و ارتفاع ۶ سانتی‌متر چند سانتی‌متر مربع است؟",
    options: ["۱۴", "۲۴", "۴۸", "۵۶"],
    answer: 1,
    explanation: "مساحت مثلث برابر نصف حاصل‌ضرب قاعده در ارتفاع است: (۸ × ۶) ÷ ۲ = ۲۴."
  },
  {
    question: "مجموع زاویه‌های داخلی هر مثلث چند درجه است؟",
    options: ["۹۰", "۱۸۰", "۲۷۰", "۳۶۰"],
    answer: 1,
    explanation: "مجموع زاویه‌های داخلی هر مثلث ۱۸۰ درجه است."
  },
  {
    question: "در پرتاب یک تاس سالم، احتمال آمدن عدد زوج چقدر است؟",
    options: ["۱/۶", "۱/۳", "۱/۲", "۲/۳"],
    answer: 2,
    explanation: "سه نتیجه از شش نتیجه (۲، ۴، ۶) زوج‌اند؛ بنابراین احتمال ۳/۶ = ۱/۲ است."
  },
  {
    question: "عدد اعشاری ۰٫۲۵ به صورت کسر ساده کدام است؟",
    options: ["۱/۲", "۱/۳", "۱/۴", "۲/۵"],
    answer: 2,
    explanation: "۰٫۲۵ = ۲۵/۱۰۰ و با ساده‌کردن برابر ۱/۴ می‌شود."
  },
  {
    question: "شیب خطی که از دو نقطه (۰،۲) و (۳،۸) می‌گذرد چقدر است؟",
    options: ["۱", "۲", "۳", "۶"],
    answer: 1,
    explanation: "شیب برابر تغییر y تقسیم بر تغییر x است: (۸ − ۲) ÷ (۳ − ۰) = ۲."
  },
  {
    question: "اگر ۲(۳x − ۱) = ۱۶ باشد، مقدار x کدام است؟",
    options: ["۲", "۳", "۴", "۵"],
    answer: 1,
    explanation: "با تقسیم بر ۲ داریم ۳x − ۱ = ۸؛ پس ۳x = ۹ و x = ۳."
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
