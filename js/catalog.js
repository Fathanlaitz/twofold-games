// Minimalist 10-Game Catalog with handcrafted geometric line-art SVG illustrations

export const GAMES_CATALOG = [
  {
    id: 'quiz',
    title: 'Compatibility Quiz',
    meta: '2 Players · Conversation',
    description: 'Answer This or That, Who is More Likely, and Cozy Talk prompts simultaneously to see how well your answers match.',
    howto: 'Both players pick an option secretly. Once both lock in, answers are revealed together. Matching answers earn points.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <rect x="4" y="6" width="14" height="11" rx="2.5" />
      <path d="M8 17v4l4-4" />
      <rect x="14" y="13" width="14" height="11" rx="2.5" fill="var(--surface)" />
      <path d="M18 18.5h6M18 21.5h4" />
    </svg>`,
  },
  {
    id: 'draw',
    title: 'Draw & Guess',
    meta: '2 Players · Free Draw',
    description: 'Sketch anything you want on a shared minimalist canvas while your partner tries to guess it.',
    howto: 'The drawer sketches freely and decides whether the guesser is right (True) or wrong (False) with double confirmation.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21.5 5.5l5 5L12 25H7v-5L21.5 5.5z" />
      <path d="M18.5 8.5l5 5" />
      <path d="M7 27h18" />
    </svg>`,
  },
  {
    id: 'tictactoe',
    title: 'Tic-Tac-Toe',
    meta: '2 Players · Classic',
    description: 'Classic 3×3 grid strategy game. Align three X or O marks in a row to win.',
    howto: 'Take turns placing X and O. First to align 3 horizontally, vertically, or diagonally wins.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
      <path d="M12 5v22M20 5v22M5 12h22M5 20h22" />
      <path d="M7 7l3 3M10 7l-3 3" />
      <circle cx="24" cy="24" r="2.2" />
    </svg>`,
  },
  {
    id: 'connect4',
    title: 'Connect Four',
    meta: '2 Players · Board Game',
    description: 'Drop discs into a 7×6 vertical grid and race to connect four of your color in a row.',
    howto: 'Click any column to drop your disc to the lowest open slot. First to align 4 horizontally, vertically, or diagonally wins.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6">
      <rect x="4" y="6" width="24" height="20" rx="2.5" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="16" cy="12" r="2" fill="currentColor" />
      <circle cx="22" cy="12" r="2" />
      <circle cx="10" cy="20" r="2" fill="currentColor" />
      <circle cx="16" cy="20" r="2" />
      <circle cx="22" cy="20" r="2" fill="currentColor" />
    </svg>`,
  },
  {
    id: 'memory',
    title: 'Memory Match',
    meta: '2 Players · 16 Cards',
    description: 'Flip cards on a shared 4×4 board and collect matching geometric pairs.',
    howto: 'Take turns flipping 2 cards. Find a matching pair to score a point and keep your turn; miss and the turn passes to your partner.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
      <rect x="5" y="5" width="9" height="9" rx="1.8" />
      <rect x="18" y="5" width="9" height="9" rx="1.8" />
      <rect x="5" y="18" width="9" height="9" rx="1.8" />
      <rect x="18" y="18" width="9" height="9" rx="1.8" />
      <circle cx="9.5" cy="9.5" r="2" fill="currentColor" />
      <circle cx="22.5" cy="22.5" r="2" fill="currentColor" />
    </svg>`,
  },
  {
    id: 'rps',
    title: 'Rock Paper Scissors',
    meta: '2 Players · 5s Timer',
    description: 'The timeless hand duel played simultaneously with a fast 5-second countdown each round.',
    howto: 'Pick Rock, Paper, or Scissors before the 5-second timer hits zero. Missing the timer loses the round.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="9.5" cy="21.5" r="3" />
      <circle cx="22.5" cy="21.5" r="3" />
      <path d="M11.5 19L21 7" />
      <path d="M20.5 19L11 7" />
    </svg>`,
  },
  {
    id: 'reaction',
    title: 'Reaction Duel',
    meta: '2 Players · Reflex',
    description: 'Test your reflexes head-to-head. Wait for the signal to turn green, then tap faster than your partner.',
    howto: 'Wait patiently while the pad says WAIT. As soon as it turns green, tap! Tapping too early counts as a false start.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <polygon points="18 4 8 18 16 18 14 28 24 14 16 14 18 4" />
    </svg>`,
  },
  {
    id: 'battleship',
    title: 'Mini Battleship',
    meta: '2 Players · 5×5 Grid',
    description: 'Place your 4 hidden ships on a 5×5 grid, then hunt down your partner’s fleet before they sink yours.',
    howto: 'First, tap 4 squares to place your ships and hit Ready. Once both are ready, take turns firing until all 4 enemy ships are sunk.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="16" cy="16" r="9" />
      <circle cx="16" cy="16" r="3" />
      <path d="M16 4v4M16 24v4M4 16h4M24 16h4" />
    </svg>`,
  },
  {
    id: 'dots',
    title: 'Dots & Boxes',
    meta: '2 Players · Classic',
    description: 'Connect adjacent dots to claim squares on a minimalist 4×4 dot grid.',
    howto: 'Take turns drawing a single line between two dots. Completing the 4th side of a box claims it and grants an extra turn.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
      <path d="M8 8h16v16H8z" stroke-dasharray="3 3" opacity="0.45" />
      <path d="M8 8h16M8 8v16" />
      <circle cx="8" cy="8" r="2" fill="currentColor" />
      <circle cx="24" cy="8" r="2" fill="currentColor" />
      <circle cx="8" cy="24" r="2" fill="currentColor" />
      <circle cx="24" cy="24" r="2" fill="currentColor" />
    </svg>`,
  },
  {
    id: 'mathsprint',
    title: 'Math Sprint',
    meta: '2 Players · Speed',
    description: 'A fast mental math race. Both players see the same equation—first to tap the right answer scores.',
    howto: 'Solve each quick addition, subtraction, or multiplication prompt faster than your partner. First to 5 points wins.',
    svg: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 11h6M11 8v6M18 11h6M8 21l5 5M13 21l-5 5M18 22h6M18 25h6" />
    </svg>`,
  },
];
