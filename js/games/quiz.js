import { sound } from '../sound.js';

const QUIZ_BANK = {
  thisorthat: [
    { q: 'Dream date when we finally reunite?', a: 'Cozy movie night & takeout at home', b: 'Late-night walk & street food' },
    { q: 'When you miss me most, you prefer...', a: 'A long video call in quiet comfort', b: 'Long voice notes recapping the day' },
    { q: 'First getaway together?', a: 'Sunny beach at sunset', b: 'Chilly mountain cabin with hot cocoa' },
    { q: 'Go-to drink for late-night calls?', a: 'Coffee / Iced Latte', b: 'Tea / Hot Chocolate / Matcha' },
    { q: 'Next watch party genre?', a: 'Rom-com / Slice of life', b: 'Thriller / Mystery' },
    { q: 'Which surprise means more to you?', a: 'A handwritten letter', b: 'Surprise delivery of your favorite meal' },
    { q: 'Natural sleep schedule?', a: 'Night Owl', b: 'Early Bird' },
    { q: 'When we live together, dinner is...', a: 'Cooking together with music', b: 'Taking turns or ordering in' },
  ],
  who: [
    { q: 'Who misses the other first?', relative: true },
    { q: 'Who takes longer to reply when busy?', relative: true },
    { q: 'Who falls asleep on call more often?', relative: true },
    { q: 'Who is secretly the bigger romantic?', relative: true },
    { q: 'Who says "up to you" when picking food?', relative: true },
    { q: 'Who is better at cheering the other up?', relative: true },
    { q: 'Who gets jealous faster but acts chill?', relative: true },
  ],
  deeptalk: [
    { q: 'What small thing calms you down fastest?', a: 'Hearing their voice talk about anything', b: 'Little check-ins & sweet texts' },
    { q: 'What are you looking forward to most when we meet?', a: 'A long, unhurried hug', b: 'Talking face to face for hours' },
    { q: 'Which love language hits hardest during LDR?', a: 'Quality Time (calls & games)', b: 'Words of Affirmation' },
    { q: 'During a disagreement, you prefer...', a: 'Talking it through right away', b: 'A short breather, then a calm chat' },
    { q: 'Favorite kind of LDR memory?', a: 'Falling asleep on call together', b: 'Laughing at silly things till late' },
  ],
};

export class QuizGame {
  constructor(app) {
    this.app = app;
    this.category = 'thisorthat';
    this.index = 0;
    this.myChoice = null;
    this.partnerChoice = null;
    this.matches = 0;
    this.total = 0;
    this.container = null;
    this.statEl = null;
  }

  mount(container, statEl) {
    this.container = container;
    this.statEl = statEl;
    this.render();
  }

  unmount() {
    this.container = null;
  }

  setCategory(cat, broadcast = false) {
    if (!QUIZ_BANK[cat]) return;
    this.category = cat;
    this.index = 0;
    this.myChoice = null;
    this.partnerChoice = null;
    if (broadcast) this.app.net.send('quiz_cat', { cat });
    this.render();
  }

  choose(key) {
    if (this.myChoice !== null) return;
    sound.pop();
    this.myChoice = key;
    this.app.net.send('quiz_answer', { choice: key, index: this.index, cat: this.category });

    if (this.app.net.isDemo) {
      this.render();
      setTimeout(() => {
        if (this.container && this.myChoice && !this.partnerChoice) {
          this.partnerChoice = Math.random() < 0.65 ? key : (key === 'a' ? 'b' : 'a');
          this.checkReveal();
        }
      }, 500);
      return;
    }
    this.checkReveal();
  }

  checkReveal() {
    if (this.myChoice && this.partnerChoice) {
      this.total++;
      if (this.myChoice === this.partnerChoice) {
        this.matches++;
        this.app.addScore(1);
        sound.chime();
      } else {
        sound.softAlert();
      }
    }
    this.render();
  }

  next(broadcast = false) {
    sound.pop();
    this.index++;
    this.myChoice = null;
    this.partnerChoice = null;
    if (broadcast) this.app.net.send('quiz_next', { index: this.index, cat: this.category });
    this.render();
  }

  render() {
    if (!this.container) return;
    const list = QUIZ_BANK[this.category];
    const item = list[this.index % list.length];
    const myName = this.app.state.myName;
    const partnerName = this.app.state.partnerName;

    let optA = item.a;
    let optB = item.b;
    if (item.relative) {
      optA = this.app.net.isHost ? myName : partnerName;
      optB = this.app.net.isHost ? partnerName : myName;
    }

    if (this.statEl) this.statEl.textContent = `Matched ${this.matches}/${this.total}`;

    const revealed = Boolean(this.myChoice && this.partnerChoice);
    const isMatch = revealed && this.myChoice === this.partnerChoice;
    const labelFor = (k) => (k === 'a' ? optA : optB);

    let statusText = 'Pick your answer. Choices reveal once both lock in.';
    if (this.myChoice && !this.partnerChoice) statusText = `Locked in. Waiting for ${partnerName}...`;
    if (!this.myChoice && this.partnerChoice) statusText = `${partnerName} has answered. Your turn.`;

    this.container.innerHTML = `
      <div class="tabs-row">
        <button class="tab-btn ${this.category === 'thisorthat' ? 'active' : ''}" data-cat="thisorthat">This or That</button>
        <button class="tab-btn ${this.category === 'who' ? 'active' : ''}" data-cat="who">Who's More Likely</button>
        <button class="tab-btn ${this.category === 'deeptalk' ? 'active' : ''}" data-cat="deeptalk">Cozy Talks</button>
      </div>
      <div class="stage-center">
        <span class="muted" style="font-size:0.82rem">Question ${(this.index % list.length) + 1} of ${list.length}</span>
        <h3 style="font-size:1.2rem;font-weight:600">${item.q}</h3>
        <div class="choice-grid">
          <button class="choice-btn ${this.myChoice === 'a' ? 'selected' : ''}" data-opt="a" ${this.myChoice ? 'disabled' : ''}>${optA}</button>
          <button class="choice-btn ${this.myChoice === 'b' ? 'selected' : ''}" data-opt="b" ${this.myChoice ? 'disabled' : ''}>${optB}</button>
        </div>
        ${!revealed ? `<p class="muted" style="font-size:0.86rem">${statusText}</p>` : `
          <div class="status-banner ${isMatch ? 'win' : ''}" style="width:100%">
            ${isMatch ? 'Matched! (+1 point)' : 'Different answers — talk it over.'}
          </div>
          <div class="reveal-grid">
            <div class="reveal-box"><span>${myName}</span><strong>${labelFor(this.myChoice)}</strong></div>
            <div class="reveal-box"><span>${partnerName}</span><strong>${labelFor(this.partnerChoice)}</strong></div>
          </div>
          <button class="btn btn-primary" id="quiz-next-btn">Next Question</button>
        `}
      </div>
    `;

    this.container.querySelectorAll('[data-cat]').forEach((b) => {
      b.addEventListener('click', () => this.setCategory(b.dataset.cat, true));
    });
    this.container.querySelectorAll('[data-opt]').forEach((b) => {
      b.addEventListener('click', () => this.choose(b.dataset.opt));
    });
    const nextBtn = this.container.querySelector('#quiz-next-btn');
    if (nextBtn) nextBtn.addEventListener('click', () => this.next(true));
  }

  handleMessage(type, payload) {
    if (type === 'quiz_cat') this.setCategory(payload.cat, false);
    else if (type === 'quiz_answer' && payload.cat === this.category && payload.index === this.index) {
      this.partnerChoice = payload.choice;
      this.checkReveal();
    } else if (type === 'quiz_next') {
      this.category = payload.cat;
      this.index = payload.index;
      this.myChoice = null;
      this.partnerChoice = null;
      this.render();
    }
  }
}
