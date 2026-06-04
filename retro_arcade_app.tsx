import React, { useState, useEffect, useRef } from 'react';
// Premium, clean Lucide Icons
import { 
  Volume2, 
  VolumeX, 
  Home, 
  ArrowRight, 
  Play, 
  Pause, 
  RotateCcw, 
  Plus, 
  Trash2, 
  Sparkles,
  Award,
  HelpCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';

// ==========================================
// 🎨 SECTION 1: GLOBAL PASTEL DESIGN STYLES (For App.css)
// ==========================================
const customPastelStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Gowun+Dodum:wght@400;700&display=swap');
  
  .font-cute {
    font-family: 'Gowun Dodum', sans-serif;
  }

  /* Custom smooth pastel styling tokens */
  .shadow-soft-sm {
    box-shadow: 0 2px 8px rgba(148, 163, 184, 0.05);
  }
  .shadow-soft-md {
    box-shadow: 0 8px 24px rgba(148, 163, 184, 0.08);
  }
  .shadow-soft-lg {
    box-shadow: 0 16px 40px rgba(148, 163, 184, 0.12);
  }

  /* Smooth button hover transforms */
  .pastel-btn {
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  }
  .pastel-btn:hover {
    transform: translateY(-1px);
  }
  .pastel-btn:active {
    transform: translateY(1px);
  }

  /* Custom slide & fade animations */
  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes scaleUp {
    from { opacity: 0; transform: scale(0.96); }
    to { opacity: 1; transform: scale(1); }
  }

  .animate-fade-in {
    animation: fadeIn 0.2s ease-out forwards;
  }
  .animate-scale-up {
    animation: scaleUp 0.25s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  }
`;

// ==========================================
// 🎵 SECTION 2: AUDIO ENGINE MODULE (For soundEffects.ts)
// ==========================================
const playTone = (freq: number, type: OscillatorType, duration: number, vol = 0.08, muted = false) => {
  if (muted) return;
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    console.warn("Audio Context blocked or unsupported.", e);
  }
};

const playCoinSound = (muted: boolean) => {
  playTone(587.33, 'sine', 0.12, 0.1, muted);
  setTimeout(() => {
    playTone(880.00, 'sine', 0.2, 0.08, muted);
  }, 60);
};

const playClickSound = (muted: boolean) => {
  playTone(650, 'sine', 0.04, 0.08, muted);
};

const playWinSound = (muted: boolean) => {
  const notes = [329.63, 392.00, 523.25, 659.25]; // E4, G4, C5, E5
  notes.forEach((freq, idx) => {
    setTimeout(() => {
      playTone(freq, 'triangle', 0.15, 0.1, muted);
    }, idx * 100);
  });
};

const playLoseSound = (muted: boolean) => {
  playTone(349.23, 'triangle', 0.15, 0.08, muted);
  setTimeout(() => {
    playTone(261.63, 'triangle', 0.35, 0.08, muted);
  }, 120);
};

const playExplosionSound = (muted: boolean) => {
  playTone(180, 'triangle', 0.25, 0.1, muted);
  playTone(100, 'sine', 0.3, 0.1, muted);
};

// Common interface for components
interface GameComponentProps {
  muted: boolean;
  showAlert: (title: string, message: string, emoji?: string) => void;
}


// ==========================================
// 🧱 SECTION 3: GAME 1 - TETRIS COMPONENT (For components/TetrisGame.tsx)
// ==========================================
interface TetrisPiece {
  matrix: number[][];
  color: string;
  face: string;
  x: number;
  y: number;
}

const TETRIS_SHAPES: Record<string, { matrix: number[][]; color: string; face: string }> = {
  I: { matrix: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], color: '#FFD1DC', face: '🧁' },
  O: { matrix: [[1,1],[1,1]], color: '#FFF9A6', face: '⭐' },
  T: { matrix: [[0,1,0],[1,1,1],[0,0,0]], color: '#D5AAFF', face: '🍬' },
  S: { matrix: [[0,1,1],[1,1,0],[0,0,0]], color: '#C1FFC1', face: '🍀' },
  Z: { matrix: [[1,1,0],[0,1,1],[0,0,0]], color: '#FFB3BA', face: '🍒' },
  J: { matrix: [[1,0,0],[1,1,1],[0,0,0]], color: '#BAE1FF', face: '🐳' },
  L: { matrix: [[0,0,1],[1,1,1],[0,0,0]], color: '#FFDFBA', face: '🥕' }
};

const TetrisGame: React.FC<GameComponentProps> = ({ muted, showAlert }) => {
  const [board, setBoard] = useState<(null | { color: string; face: string })[][]>(
    Array(20).fill(null).map(() => Array(10).fill(null))
  );
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [paused, setPaused] = useState(true);
  const [currentPiece, setCurrentPiece] = useState<TetrisPiece | null>(null);
  const [nextPiece, setNextPiece] = useState<TetrisPiece | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('tetris_high_pastel');
    if (saved) setHighScore(parseInt(saved, 10));
  }, []);

  const getRandomPiece = (): TetrisPiece => {
    const keys = Object.keys(TETRIS_SHAPES);
    const type = keys[Math.floor(Math.random() * keys.length)];
    const shape = TETRIS_SHAPES[type];
    return {
      matrix: JSON.parse(JSON.stringify(shape.matrix)),
      color: shape.color,
      face: shape.face,
      x: Math.floor((10 - shape.matrix[0].length) / 2),
      y: -1
    };
  };

  const startNewGame = () => {
    playCoinSound(muted);
    setBoard(Array(20).fill(null).map(() => Array(10).fill(null)));
    setScore(0);
    setLevel(1);
    setGameOver(false);
    setPaused(false);
    
    const first = getRandomPiece();
    const second = getRandomPiece();
    setCurrentPiece(first);
    setNextPiece(second);
  };

  const togglePause = () => {
    playClickSound(muted);
    if (!gameOver) {
      setPaused(!paused);
    }
  };

  const canMove = (matrix: number[][], tx: number, ty: number, checkBoard: any[][]) => {
    for (let y = 0; y < matrix.length; y++) {
      for (let x = 0; x < matrix[y].length; x++) {
        if (matrix[y][x]) {
          const nextX = tx + x;
          const nextY = ty + y;
          if (nextX < 0 || nextX >= 10 || nextY >= 20) return false;
          if (nextY >= 0 && checkBoard[nextY][nextX]) return false;
        }
      }
    }
    return true;
  };

  const moveCurrent = (dx: number, dy: number) => {
    if (paused || gameOver || !currentPiece) return false;
    if (canMove(currentPiece.matrix, currentPiece.x + dx, currentPiece.y + dy, board)) {
      setCurrentPiece({
        ...currentPiece,
        x: currentPiece.x + dx,
        y: currentPiece.y + dy
      });
      return true;
    }
    return false;
  };

  const rotatePiece = () => {
    if (paused || gameOver || !currentPiece) return;
    const matrix = currentPiece.matrix;
    const n = matrix.length;
    const rotated = Array(n).fill(null).map(() => Array(n).fill(0));
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        rotated[x][n - 1 - y] = matrix[y][x];
      }
    }
    if (canMove(rotated, currentPiece.x, currentPiece.y, board)) {
      setCurrentPiece({ ...currentPiece, matrix: rotated });
      playTone(440, 'sine', 0.08, 0.05, muted);
    }
  };

  const handleHardDrop = () => {
    if (paused || gameOver || !currentPiece) return;
    playTone(660, 'sine', 0.08, 0.05, muted);
    let currentY = currentPiece.y;
    while (canMove(currentPiece.matrix, currentPiece.x, currentY + 1, board)) {
      currentY++;
    }
    const finalPiece = { ...currentPiece, y: currentY };
    lockPiece(finalPiece);
  };

  const lockPiece = (pieceToLock: TetrisPiece) => {
    const updatedBoard = board.map(row => [...row]);
    let gameEnded = false;

    for (let y = 0; y < pieceToLock.matrix.length; y++) {
      for (let x = 0; x < pieceToLock.matrix[y].length; x++) {
        if (pieceToLock.matrix[y][x]) {
          const boardY = pieceToLock.y + y;
          const boardX = pieceToLock.x + x;
          if (boardY < 0) {
            gameEnded = true;
          } else if (boardY < 20 && boardX >= 0 && boardX < 10) {
            updatedBoard[boardY][boardX] = {
              color: pieceToLock.color,
              face: pieceToLock.face
            };
          }
        }
      }
    }

    if (gameEnded) {
      handleGameOverState();
      return;
    }

    let linesCleared = 0;
    const filteredBoard = updatedBoard.filter(row => row.some(cell => cell === null));
    linesCleared = 20 - filteredBoard.length;
    while (filteredBoard.length < 20) {
      filteredBoard.unshift(Array(10).fill(null));
    }

    let nextScore = score;
    let nextLevel = level;
    if (linesCleared > 0) {
      nextScore += linesCleared * 100 * level;
      nextLevel = Math.floor(nextScore / 400) + 1;
      playExplosionSound(muted);
      confetti({ particleCount: 35, spread: 40 });
      
      if (nextScore > highScore) {
        setHighScore(nextScore);
        localStorage.setItem('tetris_high_pastel', nextScore.toString());
      }
    } else {
      playClickSound(muted);
    }

    setBoard(filteredBoard);
    setScore(nextScore);
    setLevel(nextLevel);

    const nextOne = nextPiece || getRandomPiece();
    const upcoming = getRandomPiece();
    
    if (!canMove(nextOne.matrix, nextOne.x, nextOne.y, filteredBoard)) {
      handleGameOverState();
    } else {
      setCurrentPiece(nextOne);
      setNextPiece(upcoming);
    }
  };

  const handleGameOverState = () => {
    playLoseSound(muted);
    setGameOver(true);
    setPaused(true);
  };

  useEffect(() => {
    if (paused || gameOver) return;
    const speed = Math.max(120, 900 - level * 90);
    const id = setInterval(() => {
      if (currentPiece) {
        if (!moveCurrent(0, 1)) {
          lockPiece(currentPiece);
        }
      }
    }, speed);
    return () => clearInterval(id);
  }, [paused, gameOver, currentPiece, level]);

  useEffect(() => {
    const handleKeys = (e: KeyboardEvent) => {
      if (paused || gameOver) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); moveCurrent(-1, 0); }
      if (e.key === 'ArrowRight') { e.preventDefault(); moveCurrent(1, 0); }
      if (e.key === 'ArrowDown') { e.preventDefault(); moveCurrent(0, 1); }
      if (e.key === 'ArrowUp') { e.preventDefault(); rotatePiece(); }
      if (e.key === ' ') { e.preventDefault(); handleHardDrop(); }
    };
    window.addEventListener('keydown', handleKeys);
    return () => window.removeEventListener('keydown', handleKeys);
  }, [paused, gameOver, currentPiece]);

  return (
    <div className="bg-white/90 border border-slate-100 shadow-soft-lg p-6 rounded-3xl animate-scale-up">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl select-none">🧱</span>
          <div>
            <h2 className="text-2xl font-bold text-slate-800 font-cute">탱글 테트리스</h2>
            <p className="text-xs font-medium text-slate-400 mt-1">블록들을 회전시켜 은은한 젤리 줄들을 완성해봐요!</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={startNewGame} 
            className="pastel-btn bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-4 py-2 rounded-xl text-xs font-bold border border-indigo-100 shadow-soft-sm flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <Play className="w-3.5 h-3.5" /> 게임 시작
          </button>
          <button 
            onClick={togglePause} 
            className="pastel-btn bg-slate-50 hover:bg-slate-100 text-slate-500 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-100 flex items-center gap-1.5 active:scale-95 transition-all"
          >
            {paused ? "계속하기" : "일시정지"}
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-8 items-stretch justify-center">
        {/* Playfield Container */}
        <div className="relative bg-slate-50/70 border border-slate-100 shadow-inner rounded-2xl p-4 flex items-center justify-center select-none" style={{ minHeight: '440px' }}>
          <div className="grid grid-cols-10 gap-0.5 bg-white p-1 rounded-xl border border-slate-100" style={{ width: '240px', height: '480px' }}>
            {board.map((row, rIdx) => 
              row.map((cell, cIdx) => {
                let isCurrent = false;
                let activeCell = null;
                if (currentPiece) {
                  const py = rIdx - currentPiece.y;
                  const px = cIdx - currentPiece.x;
                  if (py >= 0 && py < currentPiece.matrix.length && px >= 0 && px < currentPiece.matrix[py].length) {
                    if (currentPiece.matrix[py][px]) {
                      isCurrent = true;
                      activeCell = { color: currentPiece.color, face: currentPiece.face };
                    }
                  }
                }
                const cellDisplay = isCurrent ? activeCell : cell;
                return (
                  <div 
                    key={`${rIdx}-${cIdx}`}
                    className="w-full h-full bg-slate-50/50 border border-slate-100/50 rounded flex items-center justify-center text-[10px] overflow-hidden shadow-sm"
                    style={{ backgroundColor: cellDisplay ? cellDisplay.color : 'transparent' }}
                  >
                    {cellDisplay ? cellDisplay.face : ''}
                  </div>
                );
              })
            )}
          </div>

          {gameOver && (
            <div className="absolute inset-0 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center rounded-2xl z-20 shadow-md">
              <span className="text-5xl animate-bounce">🧸</span>
              <h3 className="text-2xl font-extrabold text-indigo-500 mt-4 font-cute">게임 오버!</h3>
              <p className="text-xs font-semibold text-slate-500 mt-2 leading-relaxed">정말 대단해요! 멋진 모험을 마쳤어요.</p>
              <div className="my-4 bg-slate-50 border border-slate-100 p-3 rounded-xl w-full max-w-xs">
                <p className="text-[10px] text-slate-400 font-bold">최종 점수</p>
                <p className="text-2xl font-extrabold text-pink-500 mt-1">{score}점</p>
              </div>
              <button 
                onClick={startNewGame} 
                className="pastel-btn bg-indigo-500 hover:bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold text-xs shadow-soft-sm active:scale-95 transition-all"
              >
                다시 도전하기
              </button>
            </div>
          )}
        </div>

        {/* Info Column */}
        <div className="flex flex-col gap-4 w-full md:w-60 justify-between">
          <div className="bg-pink-50/50 border border-pink-100/60 p-4 rounded-2xl shadow-soft-sm">
            <h3 className="font-bold text-xs text-pink-600 border-b border-pink-100/40 pb-2 mb-3 flex items-center gap-1">
              <Award className="w-3.5 h-3.5" /> 내 아카이브 기록
            </h3>
            <div className="flex justify-between text-[11px] font-bold text-slate-500">
              <span>최고 점수:</span>
              <span className="text-pink-600 font-bold">{highScore}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-700 mt-2">
              <span>현재 점수:</span>
              <span className="text-indigo-600 font-extrabold">{score}</span>
            </div>
            <div className="flex justify-between text-[11px] font-bold text-slate-500 mt-2">
              <span>속도 레벨:</span>
              <span className="text-purple-600 font-bold">LV. {level}</span>
            </div>
          </div>

          <div className="bg-indigo-50/40 border border-indigo-100/50 p-4 rounded-2xl shadow-soft-sm">
            <h3 className="font-bold text-xs text-indigo-600 border-b border-indigo-100/30 pb-2 mb-3 flex items-center gap-1">👀 다음 블록</h3>
            <div className="flex items-center justify-center bg-white border border-slate-100 rounded-xl h-20 shadow-inner">
              <div className="grid grid-cols-4 grid-rows-4 gap-0.5" style={{ width: '72px', height: '72px' }}>
                {Array(4).fill(null).map((_, y) => 
                  Array(4).fill(null).map((_, x) => {
                    let fill = false;
                    if (nextPiece) {
                      const pMat = nextPiece.matrix;
                      if (y < pMat.length && x < pMat[y].length && pMat[y][x]) {
                        fill = true;
                      }
                    }
                    return (
                      <div 
                        key={`next-${y}-${x}`}
                        className="w-4.5 h-4.5 rounded flex items-center justify-center text-[8px] border border-transparent"
                        style={{ 
                          backgroundColor: fill && nextPiece ? nextPiece.color : 'transparent',
                          borderColor: fill ? '#FFF' : 'transparent'
                        }}
                      >
                        {fill && nextPiece ? nextPiece.face : ''}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl shadow-soft-sm">
            <h3 className="font-bold text-xs text-slate-500 mb-3 border-b border-slate-200 pb-2 flex items-center gap-1"><HelpCircle className="w-3.5 h-3.5" /> 조작 제어반</h3>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => moveCurrent(-1, 0)} className="pastel-btn bg-white hover:bg-slate-100 py-2.5 rounded-lg text-slate-600 border border-slate-200/60 shadow-soft-sm font-bold flex items-center justify-center">←</button>
              <button onClick={rotatePiece} className="pastel-btn bg-indigo-50 hover:bg-indigo-100 py-2.5 rounded-lg text-indigo-600 border border-indigo-200/50 shadow-soft-sm font-bold text-xs">회전</button>
              <button onClick={() => moveCurrent(1, 0)} className="pastel-btn bg-white hover:bg-slate-100 py-2.5 rounded-lg text-slate-600 border border-slate-200/60 shadow-soft-sm font-bold flex items-center justify-center">→</button>
              <button onClick={() => moveCurrent(0, 1)} className="pastel-btn bg-white hover:bg-slate-100 py-2 rounded-lg text-slate-500 border border-slate-200/60 shadow-soft-sm col-span-3 text-[10px] font-bold">살살 내리기 (↓)</button>
              <button onClick={handleHardDrop} className="pastel-btn bg-pink-100 hover:bg-pink-200 text-pink-600 py-2.5 rounded-lg font-bold col-span-3 text-[10px] shadow-soft-sm tracking-wide">⚡ 번개 드롭 (Space)</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


// ==========================================
// 🪜 SECTION 4: GAME 2 - LADDER GAME COMPONENT (For components/LadderGame.tsx)
// ==========================================
const LadderGame: React.FC<GameComponentProps> = ({ muted, showAlert }) => {
  const [playerCount, setPlayerCount] = useState(3);
  const [players, setPlayers] = useState<string[]>(["🐰 토끼", "🐱 고양이", "🐶 강아지", "🦊 여우", "🐻 아기곰"]);
  const [prizes, setPrizes] = useState<string[]>(["통과!", "아이스크림 쏘기 🍦", "교실 청소🧹", "매점 젤리 사기", "꽝!"]);
  const [lines, setLines] = useState<{ x: number; y: number }[]>([]);
  const [traced, setTraced] = useState<{ pIdx: number; points: { x: number; y: number }[]; color: string; result: string }[]>([]);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("원하는 동물의 출발 버튼을 눌러보세요!");
  
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const initLadderBoard = () => {
    const activePlayers = Array(playerCount).fill(null).map((_, i) => players[i] || `동물 ${i+1}`);
    const activePrizes = Array(playerCount).fill(null).map((_, i) => prizes[i] || `벌칙 ${i+1}`);

    const generated: { x: number; y: number }[] = [];
    const segments = 8;
    for (let h = 1; h < segments; h++) {
      for (let p = 0; p < playerCount - 1; p++) {
        if (Math.random() > 0.4) {
          if (generated.some(l => l.y === h && (l.x === p - 1 || l.x === p))) continue;
          generated.push({ x: p, y: h });
        }
      }
    }
    setTraced([]);
    setLines(generated);
    setStatus("원하는 동물의 출발 버튼을 눌러보세요!");
  };

  useEffect(() => {
    initLadderBoard();
  }, [playerCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const padding = 50;
    const colWidth = (canvas.width - padding * 2) / (playerCount - 1 || 1);

    // Vertical lines
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineCap = 'round';
    for (let i = 0; i < playerCount; i++) {
      const x = padding + i * colWidth;
      ctx.beginPath();
      ctx.moveTo(x, 40);
      ctx.lineTo(x, canvas.height - 40);
      ctx.stroke();

      // Names
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 13px Gowun Dodum, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(players[i] || `동물 ${i+1}`, x, 25);

      // Prizes
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 11px Gowun Dodum, sans-serif';
      ctx.fillText(prizes[i] || `벌칙 ${i+1}`, x, canvas.height - 15);
    }

    // Historical Traced Paths
    traced.forEach(p => {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      p.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    });

    // Horizontal Bridges
    const segHeight = (canvas.height - 80) / 8;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#CBD5E1';
    lines.forEach(line => {
      const x1 = padding + line.x * colWidth;
      const x2 = x1 + colWidth;
      const y = 40 + line.y * segHeight;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
    });
  }, [playerCount, players, prizes, lines, traced]);

  const handleShuffle = () => {
    if (running) return;
    playCoinSound(muted);
    
    const nextPrizes = [...prizes].slice(0, playerCount);
    for (let i = nextPrizes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nextPrizes[i], nextPrizes[j]] = [nextPrizes[j], nextPrizes[i]];
    }

    const nextAnimals = [...players].slice(0, playerCount);
    for (let i = nextAnimals.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nextAnimals[i], nextAnimals[j]] = [nextAnimals[j], nextAnimals[i]];
    }

    setPlayers(prev => {
      const copy = [...prev];
      for (let i = 0; i < playerCount; i++) copy[i] = nextAnimals[i];
      return copy;
    });

    setPrizes(prev => {
      const copy = [...prev];
      for (let i = 0; i < playerCount; i++) copy[i] = nextPrizes[i];
      return copy;
    });

    setTraced([]);
    setStatus("사다리 배치와 동물의 위치, 결과가 무작위로 섞였습니다! 🎲✨");
    initLadderBoard();
  };

  const executeRun = async (idx: number) => {
    if (running || traced.some(t => t.pIdx === idx)) return;
    setRunning(true);
    playCoinSound(muted);

    const canvas = canvasRef.current;
    if (!canvas) return;

    const padding = 50;
    const colWidth = (canvas.width - padding * 2) / (playerCount - 1 || 1);
    const segHeight = (canvas.height - 80) / 8;

    const animal = players[idx] || `동물 ${idx+1}`;
    setStatus(`${animal} 친구가 열심히 내려갑니다! 🐾`);

    const palette = ["#F472B6", "#60A5FA", "#34D399", "#FBBF24", "#A78BFA"];
    const strokeColor = palette[idx % palette.length];

    let cx = idx;
    let prevX = padding + cx * colWidth;
    let prevY = 40;
    let points = [{ x: prevX, y: prevY }];

    for (let h = 1; h <= 8; h++) {
      const rBridge = lines.find(l => l.y === h && l.x === cx);
      const lBridge = lines.find(l => l.y === h && l.x === cx - 1);
      const targetY = 40 + h * segHeight;

      prevY = targetY;
      points.push({ x: prevX, y: prevY });
      setTraced(prev => [
        ...prev.filter(t => t.pIdx !== idx),
        { pIdx: idx, points: [...points], color: strokeColor, result: "" }
      ]);
      playTone(300 + h * 35, 'sine', 0.05, 0.05, muted);
      await new Promise(r => setTimeout(r, 120));

      if (rBridge) {
        prevX = padding + (cx + 1) * colWidth;
        cx++;
        points.push({ x: prevX, y: prevY });
        setTraced(prev => [
          ...prev.filter(t => t.pIdx !== idx),
          { pIdx: idx, points: [...points], color: strokeColor, result: "" }
        ]);
        playTone(450, 'sine', 0.04, 0.05, muted);
        await new Promise(r => setTimeout(r, 120));
      } else if (lBridge) {
        prevX = padding + (cx - 1) * colWidth;
        cx--;
        points.push({ x: prevX, y: prevY });
        setTraced(prev => [
          ...prev.filter(t => t.pIdx !== idx),
          { pIdx: idx, points: [...points], color: strokeColor, result: "" }
        ]);
        playTone(450, 'sine', 0.04, 0.05, muted);
        await new Promise(r => setTimeout(r, 120));
      }
    }

    points.push({ x: prevX, y: canvas.height - 40 });
    const reward = prizes[cx] || "선물!";
    setTraced(prev => [
      ...prev.filter(t => t.pIdx !== idx),
      { pIdx: idx, points: [...points], color: strokeColor, result: reward }
    ]);

    playWinSound(muted);
    confetti({ particleCount: 15, spread: 30 });
    setStatus(`${animal} 도착 완료! 🏆`);
    showAlert(`${animal}의 매칭 완료!`, `과연 결과는? ➡️ ${reward}`, "🐾");
    setRunning(false);
  };

  return (
    <div className="bg-white/90 border border-slate-100 shadow-soft-lg p-6 rounded-3xl animate-scale-up">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl select-none">🪜</span>
          <div>
            <h2 className="text-2xl font-bold text-slate-800 font-cute">동물 친구 사다리</h2>
            <p className="text-xs font-medium text-slate-400 mt-1">친구들과 하나씩 순서대로 귀여운 사다리를 타면서 결과물을 정해요!</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="font-bold text-xs text-slate-500 shrink-0">인원 설정:</label>
          <select 
            value={playerCount}
            onChange={(e) => setPlayerCount(parseInt(e.target.value, 10))}
            className="border border-slate-200 px-2 py-1.5 rounded-xl bg-slate-50 text-slate-700 text-xs font-bold shadow-soft-sm focus:outline-none"
          >
            <option value="2">2명</option>
            <option value="3">3명</option>
            <option value="4">4명</option>
            <option value="5">5명</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
        <div className="md:col-span-5 bg-sky-50/30 border border-sky-100/40 p-5 rounded-2xl flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-xs text-sky-600 mb-4 border-b border-sky-100/30 pb-2">✏️ 이름과 보상 입력하기</h3>
            <div className="space-y-2.5">
              {Array(playerCount).fill(null).map((_, idx) => (
                <div key={`param-${idx}`} className="flex items-center gap-2">
                  <input 
                    type="text" 
                    value={players[idx] || ""}
                    onChange={(e) => {
                      const copy = [...players];
                      copy[idx] = e.target.value;
                      setPlayers(copy);
                    }}
                    className="border border-slate-200 px-3 py-1.5 rounded-xl w-1/2 text-[11px] font-bold bg-white shadow-soft-sm focus:outline-none"
                    placeholder={`이름 ${idx+1}`}
                  />
                  <input 
                    type="text" 
                    value={prizes[idx] || ""}
                    onChange={(e) => {
                      const copy = [...prizes];
                      copy[idx] = e.target.value;
                      setPrizes(copy);
                    }}
                    className="border border-slate-200 px-3 py-1.5 rounded-xl w-1/2 text-[11px] font-bold bg-white shadow-soft-sm focus:outline-none"
                    placeholder={`보상 ${idx+1}`}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-8">
            <button 
              onClick={handleShuffle} 
              className="pastel-btn w-full bg-amber-50 hover:bg-amber-100 text-amber-700 py-3 rounded-2xl font-bold text-xs border border-amber-200/50 shadow-soft-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all"
            >
              🎲 위치 & 경로 새로 섞기
            </button>
          </div>
        </div>

        <div className="md:col-span-7 bg-white/90 border border-slate-100 shadow-soft-md rounded-2xl p-4 flex flex-col items-center">
          <div className="bg-indigo-50/60 font-semibold text-center text-[10px] text-indigo-600 py-1.5 px-4 border border-indigo-100/50 rounded-full mb-4 select-none">
            {status}
          </div>
          
          <div className="relative w-full overflow-auto max-w-full">
            <canvas 
              ref={canvasRef}
              width={420}
              height={380}
              className="bg-white border border-slate-100 rounded-xl mx-auto block"
            />
          </div>

          <div className="w-full mt-6 space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 mb-2">
              <span className="text-[10px] font-bold text-slate-500">🐾 개별 동물 출발 터치</span>
              <button 
                onClick={() => {
                  playClickSound(muted);
                  setTraced([]);
                  setStatus("발자국 경로 기록이 지워졌습니다! 다시 출발해 보세요. 🐾");
                }} 
                className="text-[9px] text-indigo-500 hover:text-indigo-600 font-bold bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-100 transition-all active:scale-95 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> 경로 리셋
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Array(playerCount).fill(null).map((_, idx) => {
                const isFinished = traced.find(t => t.pIdx === idx);
                return isFinished ? (
                  <div 
                    key={`btn-run-${idx}`}
                    className="w-full text-left py-2 px-3 rounded-xl font-bold text-[10px] border bg-slate-100 text-slate-400 border-slate-200 flex justify-between items-center select-none"
                  >
                    <span>{players[idx] || `동물 ${idx+1}`} (종료)</span>
                    <span className="bg-white px-2 py-0.5 rounded-lg text-slate-600 shadow-soft-sm border border-slate-200/50">결과: {isFinished.result}</span>
                  </div>
                ) : (
                  <button 
                    key={`btn-run-${idx}`}
                    onClick={() => executeRun(idx)}
                    className="pastel-btn w-full text-left py-2 px-3 rounded-xl font-bold text-[10px] border bg-pink-50 hover:bg-pink-100 text-pink-600 border-pink-100 flex justify-between items-center shadow-soft-sm active:scale-95 transition-all"
                  >
                    <span>{players[idx] || `동물 ${idx+1}`} 출발!</span>
                    <Play className="w-3 h-3" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


// ==========================================
// 🦁 SECTION 5: GAME 3 - ZOO BINGO COMPONENT (For components/BingoGame.tsx)
// ==========================================
interface BingoCell {
  id: number;
  emoji: string;
  stamped: boolean;
}

const BINGO_EMOJIS = [
  "🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", 
  "🦁", "🐮", "🐷", "🐸", "🐵", "🐔", "🐧", "🐦", "🐤", "🦆", 
  "🦅", "🦉", "🐺", "🐗", "🦄"
];

const BingoGame: React.FC<GameComponentProps> = ({ muted, showAlert }) => {
  const [board, setBoard] = useState<BingoCell[]>([]);
  const [aiBoard, setAiBoard] = useState<BingoCell[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [activePlay, setActivePlay] = useState(false);
  const [aiText, setAiText] = useState("선공은 너야! 내 동물원 상식은 엄청나다쿵!");
  const [playerLines, setPlayerLines] = useState(0);
  const [aiLines, setAiLines] = useState(0);

  const startBingo = () => {
    playCoinSound(muted);
    setActivePlay(false);
    setSelected([]);
    setAiText("동물 카드를 한 칸씩 찍어보자쿵! 🦁");
    setPlayerLines(0);
    setAiLines(0);

    const baseList = [...BINGO_EMOJIS].sort(() => 0.5 - Math.random()).slice(0, 25);
    setBoard(baseList.map((emoji, i) => ({ id: i, emoji, stamped: false })));
    setAiBoard([...baseList].sort(() => 0.5 - Math.random()).map((emoji, i) => ({ id: i, emoji, stamped: false })));
  };

  const getLinesCount = (currentCells: BingoCell[]): number => {
    if (!currentCells || currentCells.length < 25) return 0;
    let counts = 0;
    const matrix: BingoCell[][] = [];
    for (let i = 0; i < 5; i++) {
      matrix.push(currentCells.slice(i * 5, i * 5 + 5));
    }

    // Rows
    for (let r = 0; r < 5; r++) {
      if (matrix[r].every(c => c.stamped)) counts++;
    }
    // Cols
    for (let c = 0; c < 5; c++) {
      let isClear = true;
      for (let r = 0; r < 5; r++) {
        if (!matrix[r][c].stamped) isClear = false;
      }
      if (isClear) counts++;
    }
    // Diagonals
    if (matrix[0][0].stamped && matrix[1][1].stamped && matrix[2][2].stamped && matrix[3][3].stamped && matrix[4][4].stamped) counts++;
    if (matrix[0][4].stamped && matrix[1][3].stamped && matrix[2][2].stamped && matrix[3][1].stamped && matrix[4][0].stamped) counts++;

    return counts;
  };

  const selectEmoji = (emoji: string) => {
    if (activePlay || selected.includes(emoji)) return;
    playTone(523.25, 'sine', 0.1, 0.05, muted);

    const nextSelected = [...selected, emoji];
    setSelected(nextSelected);

    const nextPlayer = board.map(c => c.emoji === emoji ? { ...c, stamped: true } : c);
    const nextAI = aiBoard.map(c => c.emoji === emoji ? { ...c, stamped: true } : c);

    setBoard(nextPlayer);
    setAiBoard(nextAI);

    const pLines = getLinesCount(nextPlayer);
    const aLines = getLinesCount(nextAI);
    setPlayerLines(pLines);
    setAiLines(aLines);

    if (pLines >= 5) {
      triggerEndGame("player");
      return;
    }

    setActivePlay(true);
    setAiText("로보몽이 생각하고 있어요...🤖");

    setTimeout(() => {
      const rest = nextPlayer.filter(c => !nextSelected.includes(c.emoji));
      if (rest.length === 0) return;

      const aiChoice = rest[Math.floor(Math.random() * rest.length)].emoji;
      const finalSelected = [...nextSelected, aiChoice];
      setSelected(finalSelected);

      const updatedPlayer = nextPlayer.map(c => c.emoji === aiChoice ? { ...c, stamped: true } : c);
      const updatedAI = nextAI.map(c => c.emoji === aiChoice ? { ...c, stamped: true } : c);

      setBoard(updatedPlayer);
      setAiBoard(updatedAI);

      const finalPlayerLines = getLinesCount(updatedPlayer);
      const finalAILines = getLinesCount(updatedAI);
      setPlayerLines(finalPlayerLines);
      setAiLines(finalAILines);

      setAiText(`로보몽의 선택은 [ ${aiChoice} ]! 쿵!`);
      playTone(440, 'sine', 0.1, 0.05, muted);

      if (finalAILines >= 5) {
        triggerEndGame("ai");
      } else {
        setActivePlay(false);
      }
    }, 850);
  };

  const handleClaim = () => {
    if (playerLines >= 5) {
      triggerEndGame("player");
    } else {
      playLoseSound(muted);
      showAlert("아직 수량이 부족해요!", `현재 성공한 줄은 ${playerLines}개 입니다. 5줄을 완성해 봐요!`, "❌");
    }
  };

  const triggerEndGame = (winner: 'player' | 'ai') => {
    setActivePlay(true);
    if (winner === 'player') {
      playWinSound(muted);
      confetti({ particleCount: 100, spread: 70 });
      showAlert("빙고 대성공! 🏆", "컴퓨터 로보몽을 지혜롭게 이겼어요! 대단합니다!", "🦁");
    } else {
      playLoseSound(muted);
      showAlert("아쉬운 배틀! 🤖", "컴퓨터 로보몽이 한 발 먼저 5줄을 마쳤어요. 다시 승부해봐요!", "🥺");
    }
  };

  return (
    <div className="bg-white/90 border border-slate-100 shadow-soft-lg p-6 rounded-3xl animate-scale-up">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl select-none">🦁</span>
          <div>
            <h2 className="text-2xl font-bold text-slate-800 font-cute">동물원 빙고 게임</h2>
            <p className="text-xs font-medium text-slate-400 mt-1">인공지능 로보몽🤖과 번갈아 동물을 골라 5줄 빙고 대결!</p>
          </div>
        </div>
        <button 
          onClick={startBingo} 
          className="pastel-btn bg-emerald-50 hover:bg-emerald-100 text-emerald-600 px-4 py-2 rounded-xl text-xs font-bold border border-emerald-100 shadow-soft-sm active:scale-95 transition-all flex items-center gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" /> 다시 게임하기
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-amber-50/20 border border-amber-100/40 p-5 rounded-2xl shadow-soft-sm flex flex-col items-center">
          <div className="flex justify-between w-full mb-4">
            <span className="bg-pink-100 text-pink-600 font-bold px-3 py-1 rounded-full text-xs border border-pink-200">🧒 내 빙고판</span>
            <span className="font-bold text-xs text-slate-600">
              현재 라인: <b className="text-pink-600 text-lg">{playerLines}</b> / 5
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2 w-full max-w-md bg-white border border-slate-100 p-2.5 rounded-2xl shadow-inner">
            {board.map((cell) => (
              <button 
                key={`b-cell-${cell.id}`}
                onClick={() => selectEmoji(cell.emoji)}
                disabled={cell.stamped || activePlay}
                className={`pastel-btn h-16 rounded-xl flex items-center justify-center text-3xl relative border shadow-soft-sm select-none transition-all ${
                  cell.stamped 
                    ? 'bg-pink-100/50 border-pink-200' 
                    : 'bg-slate-50/50 hover:bg-white border-slate-200/50'
                }`}
              >
                <span>{cell.emoji}</span>
                {cell.stamped && (
                  <span className="absolute text-[10px] top-1 right-1 animate-pulse">💖</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-indigo-50/40 border border-indigo-100/50 p-5 rounded-2xl shadow-soft-sm space-y-3">
            <h3 className="font-bold text-xs text-indigo-700 border-b border-indigo-100/30 pb-2">🤖 컴퓨터 로보몽의 상황</h3>
            <div className="flex justify-between font-bold text-xs text-slate-500">
              <span>로보몽 달성 수량:</span>
              <span className="text-indigo-600 font-bold">{aiLines} 줄</span>
            </div>
            <div className="bg-white border border-slate-100 p-3 rounded-xl min-h-[60px] flex items-center shadow-inner">
              <p className="text-xs font-bold text-slate-500 leading-relaxed">"{aiText}"</p>
            </div>
          </div>

          <div className="bg-emerald-50/30 border border-emerald-100/40 p-5 rounded-2xl flex-grow shadow-soft-sm space-y-4">
            <h3 className="font-bold text-xs text-emerald-700 border-b border-emerald-100/30 pb-2">💡 미니 게임 룰</h3>
            <ul className="text-[10px] text-slate-500 font-bold space-y-2">
              <li>• 원하는 타일을 탭하면 분홍색 하트 도장이 등록돼요.</li>
              <li>• 가로, 세로, 혹은 대각선 줄이 연결되면 1줄 빙고가 쌓여요.</li>
              <li>• 로보몽보다 먼저 5줄을 완성한 다음 아래의 선언하기 버튼을 눌러보세요!</li>
            </ul>
            <button 
              onClick={handleClaim} 
              className="pastel-btn bg-indigo-500 hover:bg-indigo-600 text-white font-bold w-full py-3.5 rounded-xl text-xs shadow-soft-md active:scale-95 transition-all"
            >
              🔔 빙고!! 외치기!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


// ==========================================
// 🎯 SECTION 6: GAME 4 - ROULETTE COMPONENT (For components/RouletteGame.tsx)
// ==========================================
const RouletteGame: React.FC<GameComponentProps> = ({ muted, showAlert }) => {
  const [items, setItems] = useState<string[]>([
    "아이스크림 🍨", "달콤한 푸딩 🍮", "딱 한판만 더! 🎮", "숙제 패스권 📝", "노래방 한곡 🎤", "오늘 행운 통과 ✨"
  ]);
  const [text, setText] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const palette = ["#FFD1DC", "#FFDFBA", "#FFF9A6", "#C1FFC1", "#BAE1FF", "#D5AAFF"];

  const renderWheel = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const count = items.length;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = canvas.width / 2 - 8;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (count === 0) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 13px Gowun Dodum, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('선택지를 생성해 보세요!', cx, cy);
      return;
    }

    const arcSize = (2 * Math.PI) / count;

    for (let i = 0; i < count; i++) {
      const startAngle = i * arcSize;
      const endAngle = startAngle + arcSize;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, startAngle, endAngle);
      ctx.fillStyle = palette[i % palette.length];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + arcSize / 2);
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 11px Gowun Dodum, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(items[i], r - 15, 4);
      ctx.restore();
    }
  };

  useEffect(() => {
    renderWheel();
  }, [items]);

  const handleAdd = () => {
    playClickSound(muted);
    const trimmed = text.trim();
    if (trimmed) {
      setItems([...items, trimmed]);
      setText("");
    }
  };

  const handleRemove = (idx: number) => {
    playClickSound(muted);
    if (items.length <= 2) {
      showAlert("선택지 최소 보장", "안정적인 휠 회전을 위해 항목은 2개 이상 필요합니다!", "⚠️");
      return;
    }
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleSpin = () => {
    if (spinning || items.length === 0) return;
    setSpinning(true);
    playCoinSound(muted);

    const fullSpins = 6 + Math.floor(Math.random() * 5);
    const offset = Math.floor(Math.random() * 360);
    const targetRotation = rotation + fullSpins * 360 + offset;
    
    setRotation(targetRotation);

    // Dynamic deceleration ticks
    for (let i = 1; i < 28; i++) {
      setTimeout(() => {
        playTone(500 - i * 6, 'sine', 0.04, 0.05, muted);
      }, i * i * 5);
    }

    setTimeout(() => {
      setSpinning(false);
      playWinSound(muted);

      const netDegree = targetRotation % 360;
      const count = items.length;
      const size = 360 / count;
      const index = Math.floor((360 - netDegree + 270) % 360 / size);
      const winner = items[index];

      confetti({ particleCount: 50, spread: 50 });
      showAlert("룰렛이 멈췄습니다! 🎯", `축하합니다! 오늘의 선택: ${winner}`, "✨");
    }, 4000);
  };

  return (
    <div className="bg-white/90 border border-slate-100 shadow-soft-lg p-6 rounded-3xl animate-scale-up">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl select-none">🎯</span>
          <div>
            <h2 className="text-2xl font-bold text-slate-800 font-cute">빙글빙글 룰렛</h2>
            <p className="text-xs font-medium text-slate-400 mt-1">결정하기 어려운 사소한 선택들을 휠 마법으로 해결해보세요!</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-4 bg-purple-50/30 border border-purple-100/40 p-5 rounded-2xl shadow-soft-sm space-y-4">
          <h3 className="font-bold text-xs text-purple-700 border-b border-purple-100/30 pb-2">🛠️ 항목 리스트 세팅</h3>
          
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400">새 항목 추가:</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="예: 초코 우유 🍫" 
                  className="border border-slate-200 px-3 py-2 rounded-xl flex-grow text-xs font-bold bg-white/90 shadow-soft-sm focus:outline-none focus:border-purple-300"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAdd();
                  }}
                />
                <button 
                  onClick={handleAdd} 
                  className="pastel-btn bg-purple-100 hover:bg-purple-200 text-purple-700 px-3.5 rounded-xl font-bold text-sm border border-purple-200/50 shadow-soft-sm active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400">등록된 슬롯 목록:</label>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1 border border-slate-100 p-2.5 rounded-xl bg-white shadow-inner">
                {items.map((item, idx) => (
                  <div key={`item-${idx}`} className="flex items-center justify-between border-b border-slate-50 py-1.5 text-xs font-bold text-slate-600">
                    <span>{idx + 1}. {item}</span>
                    <button 
                      onClick={() => handleRemove(idx)} 
                      className="text-slate-400 hover:text-rose-500 font-bold px-2 active:scale-95 transition-all flex items-center gap-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> 삭제
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-8 flex flex-col items-center justify-center p-4">
          <div className="relative flex flex-col items-center">
            <div className="absolute -top-3.5 z-20 text-3xl transform -translate-y-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.1)] pointer-events-none">👇</div>

            <div 
              className="w-72 h-72 sm:w-80 sm:h-80 border-4 border-white rounded-full overflow-hidden shadow-soft-lg bg-white relative transition-transform duration-[4000ms]"
              style={{ 
                transform: `rotate(${rotation}deg)`,
                transitionTimingFunction: 'cubic-bezier(0.15, 0.85, 0.3, 1)'
              }}
            >
              <canvas 
                ref={canvasRef}
                width={320}
                height={320}
                className="w-full h-full block"
              />
            </div>

            <button 
              onClick={handleSpin}
              disabled={spinning}
              className="pastel-btn absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white hover:bg-pink-50 text-pink-500 font-extrabold text-sm rounded-full w-14 h-14 border border-pink-100 shadow-soft-lg flex items-center justify-center z-10 select-none active:scale-95 transition-all"
            >
              Go!
            </button>
          </div>

          <button 
            onClick={handleSpin}
            disabled={spinning}
            className="pastel-btn bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-xs px-12 py-3.5 rounded-2xl shadow-soft-md mt-8 active:scale-95 transition-all flex items-center gap-1.5"
          >
            🎡 신나게 룰렛 돌리기
          </button>
        </div>
      </div>
    </div>
  );
};


// ==========================================
// 🏠 SECTION 7: MAIN APP CONTAINER (App.tsx)
// ==========================================
const FORTUNES = [
  { text: "아주 우연한 기회에 마음에 쏙 드는 맛있는 과자를 발견해요! 🍦", emoji: "🍦" },
  { text: "용용이가 주는 행운 파워! 오늘 급식에서 맛있는 반찬이 나와요! 🍗", emoji: "🍗" },
  { text: "오늘 친구에게 가볍게 먼저 웃어주면, 멋진 선물이 찾아옵니다! ✨", emoji: "✨" },
  { text: "조금 어려운 문제도 머리를 가볍게 쓰면 술술 풀어질 거에요! 💡", emoji: "💡" },
  { text: "즐겁게 게임을 이기는 하루, 모든 미션 완벽 정복 가능! 🎮", emoji: "🎮" },
  { text: "달콤하고 시원한 음료수 마시면서 기분이 최고가 되는 시간! 🍹", emoji: "🍹" }
];

export default function App() {
  const [screen, setScreen] = useState<'home' | 'tetris' | 'ladder' | 'bingo' | 'roulette'>('home');
  const [muted, setMuted] = useState(false);
  const [fortune, setFortune] = useState({ text: "버튼을 누르면 행복한 일이 생길 거에요!", emoji: "🔮" });
  
  const [modal, setModal] = useState({
    isOpen: false,
    title: "",
    message: "",
    emoji: "🎁"
  });

  const triggerAlert = (title: string, message: string, emoji = "🎁") => {
    setModal({ isOpen: true, title, message, emoji });
  };

  const toggleMuted = () => {
    const next = !muted;
    setMuted(next);
    if (!next) {
      playCoinSound(false);
    }
  };

  const changeScreen = (target: typeof screen) => {
    playClickSound(muted);
    setScreen(target);
  };

  const getNewFortune = () => {
    playCoinSound(muted);
    setFortune({ text: "요정 상자를 열어보고 있어요...", emoji: "🔮" });
    setTimeout(() => {
      const picked = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
      setFortune(picked);
      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.8 }
      });
    }, 500);
  };

  return (
    <div className="font-sans text-slate-700 selection:bg-pink-100 antialiased min-h-screen flex flex-col pb-16 bg-[#FAF9F6] bg-[radial-gradient(#E2E8F0_1px,transparent_1px)] bg-[size:24px_24px]">
      
      {/* Dynamic Injecting Premium Styles */}
      <style>{customPastelStyles}</style>

      {/* HEADER BAR */}
      <header className="container mx-auto max-w-6xl mt-6 px-4">
        <div className="bg-white/80 backdrop-blur-md border border-slate-100 shadow-soft-md p-4 flex flex-wrap items-center justify-between rounded-2xl gap-4">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => changeScreen('home')}>
            <div className="bg-pink-100 p-2.5 rounded-xl text-pink-600 text-2xl hover:scale-105 transition-transform flex items-center justify-center">
              🦄
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-800 select-none flex items-center gap-2 font-cute">
                파스텔 아케이드 포털 <span className="text-xs font-semibold bg-pink-100 text-pink-600 px-2 py-0.5 rounded-full">KIDS</span>
              </h1>
              <p className="text-xs font-medium text-slate-400 hidden sm:block">은은하고 재미있는 파스텔톤 놀이터 🎪</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={toggleMuted} 
              className="pastel-btn bg-slate-50 hover:bg-slate-100 text-slate-600 shadow-soft-sm w-11 h-11 rounded-xl flex items-center justify-center text-lg border border-slate-100 transition-all active:scale-95"
              title="소리 켜기/끄기"
            >
              {muted ? (
                <VolumeX className="text-slate-400 w-5 h-5" />
              ) : (
                <Volume2 className="text-pink-500 w-5 h-5 animate-pulse" />
              )}
            </button>
            
            <button 
              onClick={() => changeScreen('home')} 
              className="pastel-btn bg-indigo-50 hover:bg-indigo-100 text-indigo-600 shadow-soft-sm px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 text-sm border border-indigo-100 transition-all active:scale-95"
            >
              <Home className="w-4 h-4" /> 홈으로
            </button>
          </div>
        </div>
      </header>

      {/* CORE DISPLAY ROUTER */}
      <main className="container mx-auto max-w-6xl flex-grow px-4 mt-8 flex flex-col justify-start">
        
        {/* VIEW: HOME PORTAL PAGE */}
        {screen === 'home' && (
          <div className="space-y-8 animate-fade-in">
            <div className="bg-gradient-to-br from-purple-100/50 via-pink-100/40 to-sky-100/50 border border-slate-100 shadow-soft-md p-8 rounded-3xl relative overflow-hidden flex flex-col justify-between min-h-[220px]">
              <div className="absolute -right-4 -top-4 text-7xl opacity-20 rotate-12 select-none pointer-events-none">🧸🎈🍭🌈</div>
              
              <div className="space-y-3 max-w-xl">
                <span className="bg-white/80 text-slate-600 px-3 py-1 rounded-full text-xs font-bold tracking-wide border border-slate-200 shadow-soft-sm inline-block">Sweet Play Zone</span>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-800 leading-tight font-cute">
                  원하는 미니게임을 골라봐!<br />
                  <span className="text-indigo-500 font-extrabold underline decoration-pink-300 decoration-wavy underline-offset-4">언제든 재밌게 놀이터!</span> ✨
                </h2>
              </div>

              {/* Fortune Widget */}
              <div className="bg-white/90 border border-slate-100 p-4 rounded-2xl shadow-soft-md max-w-md mt-6 flex items-center gap-4 relative z-10">
                <div className="text-3xl animate-bounce duration-1000">{fortune.emoji}</div>
                <div className="flex-grow">
                  <h3 className="font-bold text-xs text-slate-700 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" /> 오늘의 요정 한마디 & 추천!
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{fortune.text}</p>
                </div>
                <button 
                  onClick={getNewFortune} 
                  className="pastel-btn text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-3 py-2 rounded-xl font-bold border border-indigo-100 shadow-soft-sm shrink-0 active:scale-95 transition-all"
                >
                  뽑기
                </button>
              </div>
            </div>

            {/* Micro game grid cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Game Card 1 */}
              <div 
                className="pastel-card p-6 bg-white/95 rounded-2xl cursor-pointer hover:-translate-y-1 shadow-soft-sm border border-slate-100/80 hover:border-slate-300/80 hover:shadow-soft-md flex flex-col justify-between group transition-all"
                onClick={() => changeScreen('tetris')}
              >
                <div>
                  <div className="bg-pink-100 text-pink-500 w-12 h-12 rounded-xl flex items-center justify-center text-2xl shadow-soft-sm mb-4 group-hover:scale-110 transition-transform">
                    🧱
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">1. 탱글 테트리스</h3>
                  <p className="text-xs text-slate-400 font-semibold mt-2 leading-relaxed">블록들을 차곡차곡 줄을 맞추고 말랑하게 터트리자!</p>
                </div>
                <div className="mt-6 flex items-center justify-between">
                  <span className="bg-pink-50 text-pink-600 text-[10px] font-bold px-2.5 py-1 rounded-full border border-pink-100">지능 쑥쑥</span>
                  <ArrowRight className="w-4 h-4 text-pink-400 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Game Card 2 */}
              <div 
                className="pastel-card p-6 bg-white/95 rounded-2xl cursor-pointer hover:-translate-y-1 shadow-soft-sm border border-slate-100/80 hover:border-slate-300/80 hover:shadow-soft-md flex flex-col justify-between group transition-all"
                onClick={() => changeScreen('ladder')}
              >
                <div>
                  <div className="bg-sky-100 text-sky-500 w-12 h-12 rounded-xl flex items-center justify-center text-2xl shadow-soft-sm mb-4 group-hover:scale-110 transition-transform">
                    🪜
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">2. 동물 친구 사다리</h3>
                  <p className="text-xs text-slate-400 font-semibold mt-2 leading-relaxed">사다리를 타고 한 명씩 안전하게 착지해 보상을 정해요!</p>
                </div>
                <div className="mt-6 flex items-center justify-between">
                  <span className="bg-sky-50 text-sky-600 text-[10px] font-bold px-2.5 py-1 rounded-full border border-sky-100">두근두근</span>
                  <ArrowRight className="w-4 h-4 text-sky-400 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Game Card 3 */}
              <div 
                className="pastel-card p-6 bg-white/95 rounded-2xl cursor-pointer hover:-translate-y-1 shadow-soft-sm border border-slate-100/80 hover:border-slate-300/80 hover:shadow-soft-md flex flex-col justify-between group transition-all"
                onClick={() => changeScreen('bingo')}
              >
                <div>
                  <div className="bg-emerald-100 text-emerald-500 w-12 h-12 rounded-xl flex items-center justify-center text-2xl shadow-soft-sm mb-4 group-hover:scale-110 transition-transform">
                    🦁
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">3. 동물원 빙고 게임</h3>
                  <p className="text-xs text-slate-400 font-semibold mt-2 leading-relaxed">귀여운 로봇 동물원 도우미와 함께하는 5줄 빙고!</p>
                </div>
                <div className="mt-6 flex items-center justify-between">
                  <span className="bg-emerald-50 text-emerald-600 text-[10px] font-bold px-2.5 py-1 rounded-full border border-emerald-100">지혜 대결</span>
                  <ArrowRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Game Card 4 */}
              <div 
                className="pastel-card p-6 bg-white/95 rounded-2xl cursor-pointer hover:-translate-y-1 shadow-soft-sm border border-slate-100/80 hover:border-slate-300/80 hover:shadow-soft-md flex flex-col justify-between group transition-all"
                onClick={() => changeScreen('roulette')}
              >
                <div>
                  <div className="bg-purple-100 text-purple-500 w-12 h-12 rounded-xl flex items-center justify-center text-2xl shadow-soft-sm mb-4 group-hover:scale-110 transition-transform">
                    🎯
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">4. 빙글빙글 룰렛</h3>
                  <p className="text-xs text-slate-400 font-semibold mt-2 leading-relaxed">무엇을 할지 고민이 될 땐 부드러운 룰렛을 돌려봐요!</p>
                </div>
                <div className="mt-6 flex items-center justify-between">
                  <span className="bg-purple-50 text-purple-600 text-[10px] font-bold px-2.5 py-1 rounded-full border border-purple-100">행운 팡팡</span>
                  <ArrowRight className="w-4 h-4 text-purple-400 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>

            {/* Mascot Help Panel */}
            <div className="bg-white/85 backdrop-blur-md border border-slate-100 shadow-soft-md p-5 rounded-2xl flex items-center gap-4 max-w-2xl mx-auto">
              <span className="text-4xl shrink-0 select-none animate-bounce" style={{ animationDuration: '4s' }}>🦕</span>
              <div className="space-y-1">
                <span className="text-[10px] font-bold bg-pink-100 text-pink-600 px-2 py-0.5 rounded-full uppercase tracking-wider">용용이 가이드</span>
                <p className="text-xs font-semibold text-slate-500 leading-relaxed">
                  "안녕 친구! 난 은은한 무지개 섬에서 온 가이드 공룡 용용이야! 위에서 마음에 드는 게임을 고르면 바로 시작돼. 놀다가 언제든 위쪽 <b className="text-indigo-500">[홈으로]</b> 버튼을 눌러 이동해줘!"
                </p>
              </div>
            </div>
          </div>
        )}

        {/* COMPONENT LOADING WRAPPERS */}
        {screen === 'tetris' && <TetrisGame muted={muted} showAlert={triggerAlert} />}
        {screen === 'ladder' && <LadderGame muted={muted} showAlert={triggerAlert} />}
        {screen === 'bingo' && <BingoGame muted={muted} showAlert={triggerAlert} />}
        {screen === 'roulette' && <RouletteGame muted={muted} showAlert={triggerAlert} />}

      </main>

      {/* COMPONENT: COMMON ALERTER MODAL */}
      {modal.isOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white border border-slate-100 shadow-soft-lg p-6 rounded-3xl max-w-sm w-full text-center relative animate-scale-up">
            <span className="text-5xl select-none" style={{ animation: 'gentle-bounce 3s ease-in-out infinite' }}>{modal.emoji}</span>
            <h3 className="text-xl font-bold text-indigo-600 mt-4 font-cute">{modal.title}</h3>
            <p className="text-xs font-semibold text-slate-500 mt-2 leading-relaxed">{modal.message}</p>
            
            <div className="mt-6 border-t border-slate-100 pt-4">
              <button 
                onClick={() => setModal({ ...modal, isOpen: false })} 
                className="pastel-btn bg-indigo-500 hover:bg-indigo-600 text-white w-full py-2.5 rounded-xl text-xs font-bold shadow-soft-sm active:scale-95 transition-all"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}