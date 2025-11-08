// Este script será injetado para controlar o fluxo Quiz → Landing Page
const quizState = {
  currentStep: 0,
  totalSteps: 8,
  score: 0,
  selections: {},
  multiSelections: {},
  objection: null,
  ageVerified: false,
  segment: null
};

function handleAgeGate(isOver18) {
  if (isOver18) {
    quizState.ageVerified = true;
    document.getElementById('quiz-progress-container').classList.remove('hidden');
    nextStep();
  } else {
    document.getElementById('age-gate-message').classList.remove('hidden');
    document.querySelectorAll('[data-step="0"] button').forEach(btn => btn.disabled = true);
  }
}

function selectOption(step, idx, points) {
  quizState.score += points;
  quizState.selections[step] = { idx, points };
  document.querySelectorAll(`[data-step="${step}"] .quiz-option`).forEach(opt => opt.classList.remove('selected'));
  document.querySelectorAll(`[data-step="${step}"] .quiz-option`)[idx].classList.add('selected');
  setTimeout(() => nextStep(), 500);
}

function selectMultiOption(step, group, idx, points) {
  if (!quizState.multiSelections[step]) quizState.multiSelections[step] = {};
  const prevSelection = quizState.multiSelections[step][group];
  if (prevSelection !== undefined) quizState.score -= prevSelection.points;
  quizState.multiSelections[step][group] = { idx, points };
  quizState.score += points;
  document.querySelectorAll(`[data-step="${step}"] [data-group="${group}"]`).forEach(opt => opt.classList.remove('selected'));
  document.querySelectorAll(`[data-step="${step}"] [data-group="${group}"]`)[idx].classList.add('selected');
  checkStepComplete(step);
}

function toggleMultiSelect(step, idx, points) {
  if (!quizState.multiSelections[step]) quizState.multiSelections[step] = {};
  const key = `item_${idx}`;
  const btn = document.querySelectorAll(`[data-step="${step}"] [data-multi="true"]`)[idx];
  const checkbox = btn.querySelector('.checkbox svg');
  if (quizState.multiSelections[step][key]) {
    quizState.score -= quizState.multiSelections[step][key].points;
    delete quizState.multiSelections[step][key];
    btn.classList.remove('selected');
    checkbox.classList.add('hidden');
  } else {
    quizState.multiSelections[step][key] = { idx, points };
    quizState.score += points;
    btn.classList.add('selected');
    checkbox.classList.remove('hidden');
  }
}

function selectObjection(idx) {
  const objections = ['price', 'efficacy', 'delivery', 'talk'];
  quizState.objection = objections[idx];
  document.querySelectorAll(`[data-step="6"] .quiz-option`).forEach(opt => opt.classList.remove('selected'));
  document.querySelectorAll(`[data-step="6"] .quiz-option`)[idx].classList.add('selected');
  setTimeout(() => nextStep(), 500);
}

function toggleConsent() {
  const checkbox = document.getElementById('consent-checkbox');
  const submitBtn = document.getElementById('submit-quiz');
  if (checkbox.checked) {
    submitBtn.disabled = false;
    submitBtn.classList.remove('opacity-50', 'cursor-not-allowed');
  } else {
    submitBtn.disabled = true;
    submitBtn.classList.add('opacity-50', 'cursor-not-allowed');
  }
}

function checkStepComplete(step) {
  const selections = quizState.multiSelections[step];
  let requiredGroups;
  if (step === 2) requiredGroups = ['age', 'exercise'];
  else if (step === 3) requiredGroups = ['stress', 'sleep'];
  else if (step === 5) requiredGroups = ['weeks', 'frequency'];
  else return;
  const allAnswered = requiredGroups.every(g => selections && selections[g]);
  const nextBtn = document.getElementById(`step${step}-next`);
  if (allAnswered) {
    nextBtn.disabled = false;
    nextBtn.classList.remove('opacity-50', 'cursor-not-allowed');
  }
}

function nextStep() {
  const currentStepEl = document.querySelector('.quiz-step.active');
  currentStepEl.classList.remove('active');
  quizState.currentStep++;
  const nextStepEl = document.querySelector(`[data-step="${quizState.currentStep}"]`);
  nextStepEl.classList.add('active');
  updateProgress();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function prevStep() {
  const currentStepEl = document.querySelector('.quiz-step.active');
  currentStepEl.classList.remove('active');
  quizState.currentStep--;
  const prevStepEl = document.querySelector(`[data-step="${quizState.currentStep}"]`);
  prevStepEl.classList.add('active');
  updateProgress();
}

function updateProgress() {
  const progress = Math.round((quizState.currentStep / quizState.totalSteps) * 100);
  document.getElementById('quiz-progress-bar').style.width = `${progress}%`;
  document.getElementById('quiz-progress-text').textContent = `${progress}%`;
}

function submitQuiz() {
  calculateSegment();
  displayResult();
  document.querySelectorAll('.quiz-step').forEach(step => step.style.display = 'none');
  document.getElementById('quiz-progress-container').style.display = 'none';
  document.getElementById('quiz-result').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function calculateSegment() {
  const score = quizState.score;
  if (score <= 6) {
    quizState.segment = { id: 'explorador', title: 'Explorador do Elefante', offer: 'ELEF-1', qty: 1 };
  } else if (score <= 13) {
    quizState.segment = { id: 'guardiao', title: 'Guardião do Elefante', offer: 'ELEF-3', qty: 3 };
  } else {
    quizState.segment = { id: 'tita', title: 'Titã do Elefante', offer: 'ELEF-5', qty: 5 };
  }
}

function displayResult() {
  const segment = quizState.segment;
  const power = Math.min(100, Math.round((quizState.score / 20) * 100));
  document.getElementById('result-title').textContent = segment.title;
  setTimeout(() => {
    document.getElementById('power-meter').style.width = `${power}%`;
    animateCounter('power-percentage', power);
  }, 300);
}

function animateCounter(elementId, target) {
  const element = document.getElementById(elementId);
  let current = 0;
  const increment = target / 50;
  const timer = setInterval(() => {
    current += increment;
    if (current >= target) {
      element.textContent = `${target}%`;
      clearInterval(timer);
    } else {
      element.textContent = `${Math.round(current)}%`;
    }
  }, 30);
}

function showLandingPage() {
  document.getElementById('quiz-wrapper').style.display = 'none';
  document.getElementById('main-landing-page').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (quizState.segment) {
    const segmentInfo = document.getElementById('segment-info');
    if (segmentInfo) {
      segmentInfo.textContent = `Recomendado para você: ${quizState.segment.title}`;
      segmentInfo.style.display = 'block';
    }
  }
}
