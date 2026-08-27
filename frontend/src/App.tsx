import React, { useEffect, useState } from 'react';
import { useTypingGame } from './hooks/useTypingGame';
import confetti from 'canvas-confetti';
import { Trophy, RotateCcw, AlertCircle, Award, UserCheck, LogOut, History } from 'lucide-react';
import { fetchGraphQL } from './lib/graphql';

const KEY_SOUND = typeof window !== 'undefined' ? new Audio('/audio/key.wav') : null;
const DING_SOUND = typeof window !== 'undefined' ? new Audio('/audio/ding.mp3') : null;
const ERROR_SOUND = typeof window !== 'undefined' ? new Audio('/audio/error.m4a') : null;

const playAudio = (audio: HTMLAudioElement | null) => {
  if (!audio) return;
  try {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } catch {}
};

export default function App() {
  const {
    targetSequence,
    currentIndex,
    status,
    elapsedTime,
    penalties,
    totalScore,
    accuracy,
    hasError,
    inputRef,
    handleKeyDown,
    keepFocused,
    startGame,
  } = useTypingGame(() => {
    const errAudio = new Audio('/audio/error.m4a');
    errAudio.play().catch(() => {});
  });

  const [bestScore, setBestScore] = useState<number | null>(null);
  const [isNewBest, setIsNewBest] = useState<boolean | null>(null);
  const [leaderboard, setLeaderboard] = useState<Array<{ username: string; bestScore: number }>>([]);
  const [gameHistory, setGameHistory] = useState<Array<{ id: string; score: number; accuracy: number; createdAt: string }>>([]);

  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [username, setUsername] = useState<string | null>(localStorage.getItem('username'));

  const [isLoginMode, setIsLoginMode] = useState(true);
  const [emailInput, setEmailInput] = useState('');
  const [userInput, setUserInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [authError, setAuthError] = useState('');

  const loadLeaderboard = async () => {
    try {
      const data = await fetchGraphQL(`
        query {
          leaderboard(limit: 5) {
            username
            bestScore
          }
        }
      `);
      if (data && data.leaderboard) {
        setLeaderboard(data.leaderboard);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchUserData = async (authToken: string) => {
    try {
      const bestData = await fetchGraphQL(`query { userBestScore }`, {}, authToken);
      if (bestData && bestData.userBestScore !== null && bestData.userBestScore !== undefined) {
        setBestScore(bestData.userBestScore);
      } else {
        setBestScore(null);
      }

      const historyData = await fetchGraphQL(
        `
        query {
          userGames {
            id
            score
            accuracy
            wrongAttempts
            penaltyTime
            createdAt
          }
        }
      `,
        {},
        authToken
      );

      if (historyData && Array.isArray(historyData.userGames)) {
        setGameHistory(historyData.userGames);
      } else {
        setGameHistory([]);
      }
    } catch (e) {
      console.error('UserData fetch error:', e);
    }
  };

  useEffect(() => {
    const unlockAudio = () => {
      [KEY_SOUND, DING_SOUND, ERROR_SOUND].forEach((sound) => {
        if (sound) {
          sound.muted = true;
          sound.play().then(() => {
            sound.pause();
            sound.currentTime = 0;
            sound.muted = false;
          }).catch(() => {});
        }
      });
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('click', unlockAudio);
    };

    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('click', unlockAudio);

    return () => {
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('click', unlockAudio);
    };
  }, []);

  useEffect(() => {
    loadLeaderboard();
    if (token) {
      fetchUserData(token);
    } else {
      setBestScore(null);
      setGameHistory([]);
    }
  }, [token]);

  useEffect(() => {
    if (status === 'FINISHED') {
      playAudio(DING_SOUND);

      const isRecord = bestScore === null || totalScore <= bestScore;
      if (isRecord) {
        setBestScore(totalScore);
        setIsNewBest(true);
        confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      } else {
        setIsNewBest(false);
      }

      if (token) {
        // Save the game, then immediately reload user data and leaderboard
        (async () => {
          try {
            await fetchGraphQL(
              `
              mutation Save($score: Float!, $accuracy: Float!, $wrongAttempts: Int!, $penaltyTime: Float!) {
                saveGame(score: $score, accuracy: $accuracy, wrongAttempts: $wrongAttempts, penaltyTime: $penaltyTime) {
                  id
                }
              }
            `,
              {
                score: totalScore,
                accuracy,
                wrongAttempts: penalties,
                penaltyTime: penalties * 0.5,
              },
              token
            );

            // Fetch updated list right after save completes
            await fetchUserData(token);
            await loadLeaderboard();
          } catch (err) {
            console.error('Failed to save game:', err);
          }
        })();
      }
    }
  }, [status, totalScore, accuracy, penalties, token]);

  const onKeyDownWrapped = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const active = document.activeElement;
    if (active && active !== inputRef.current && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      return;
    }

    const key = e.key.toUpperCase();
    if (key.length === 1 && key >= 'A' && key <= 'Z' && status === 'PLAYING') {
      const expectedChar = targetSequence[currentIndex];
      if (key === expectedChar) {
        playAudio(KEY_SOUND);
      } else {
        const errAudio = new Audio('/audio/error.m4a');
        errAudio.play().catch(() => {});
      }
    }
    handleKeyDown(e);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      let data;
      if (isLoginMode) {
        data = await fetchGraphQL(`
          mutation {
            login(email: "${emailInput}", password: "${passInput}") {
              token
              user { username }
            }
          }
        `);
        const authToken = data.login.token;
        const authUser = data.login.user.username;
        setToken(authToken);
        setUsername(authUser);
        localStorage.setItem('token', authToken);
        localStorage.setItem('username', authUser);
        await fetchUserData(authToken);
      } else {
        data = await fetchGraphQL(`
          mutation {
            signup(username: "${userInput}", email: "${emailInput}", password: "${passInput}") {
              token
              user { username }
            }
          }
        `);
        const authToken = data.signup.token;
        const authUser = data.signup.user.username;
        setToken(authToken);
        setUsername(authUser);
        localStorage.setItem('token', authToken);
        localStorage.setItem('username', authUser);
        setBestScore(null);
        setGameHistory([]);
      }
      await loadLeaderboard();
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUsername(null);
    setBestScore(null);
    setGameHistory([]);
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('localBestScore');
  };

  return (
    <div 
      className="min-h-screen bg-[#EADBC8] text-[#2C1D11] font-mono p-4 md:p-8 flex flex-col items-center justify-center selection:bg-[#B8860B] selection:text-white"
      onClick={keepFocused}
      style={{
        backgroundImage: 'radial-gradient(#CBB499 1.5px, transparent 1.5px)',
        backgroundSize: '24px 24px'
      }}
    >
      <input
        ref={inputRef}
        type="text"
        className="opacity-0 absolute -top-10"
        onKeyDown={onKeyDownWrapped}
        autoFocus
      />

      <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Typewriter Machine Frame */}
        <div className="md:col-span-2 bg-[#2C1D11] border-4 border-[#1F140B] p-6 md:p-10 shadow-[12px_16px_30px_rgba(44,29,17,0.35)] rounded-xl relative flex flex-col justify-between">
          
          <div>
            {/* Metallic Top Roller Bar */}
            <div className="absolute -top-4 left-0 right-0 h-4 bg-gradient-to-r from-[#1A110A] via-[#4A3423] to-[#1A110A] rounded-t-md flex items-center justify-around px-4 border-b border-[#1F140B]">
              <div className="w-10 h-2 bg-[#0E0804] rounded-full border border-[#8C6D3B]/40"></div>
              <div className="w-10 h-2 bg-[#0E0804] rounded-full border border-[#8C6D3B]/40"></div>
            </div>

            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 pb-4 border-b-2 border-dashed border-[#5C4531] gap-2">
              <div>
                <h1 className="text-2xl md:text-3xl font-black tracking-widest text-[#D4AF37] uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                  ROYAL TYPEWRITER
                </h1>
                <p className="text-xs text-[#A68A56] font-bold tracking-wider">MODEL 1926 • SPEED TEST</p>
              </div>
              <div className="flex items-center gap-2 bg-[#1F140B] text-[#D4AF37] font-bold px-4 py-2 border border-[#5C4531] rounded shadow-inner">
                <Trophy className="w-4 h-4 text-[#D4AF37]" />
                <span className="text-sm tracking-wide">BEST: {bestScore !== null ? `${bestScore}s` : '—'}</span>
              </div>
            </header>

            {/* Stats Bar */}
            <div className="grid grid-cols-3 gap-3 mb-8">
              <div className="bg-[#1F140B] border border-[#5C4531] p-3 text-center rounded-md shadow-inner">
                <span className="text-[10px] font-bold text-[#A68A56] uppercase tracking-wider block">ELAPSED</span>
                <p className="text-2xl md:text-3xl font-black text-[#FDFBF7]">{elapsedTime.toFixed(1)}s</p>
              </div>
              <div className="bg-[#1F140B] border border-[#7A2424] p-3 text-center rounded-md shadow-inner">
                <span className="text-[10px] font-bold text-[#DC2626] uppercase tracking-wider block">PENALTY</span>
                <p className="text-2xl md:text-3xl font-black text-[#EF4444]">+{penalties * 0.5}s</p>
              </div>
              <div className="bg-[#1F140B] border border-[#5C4531] p-3 text-center rounded-md shadow-inner">
                <span className="text-[10px] font-bold text-[#A68A56] uppercase tracking-wider block">CARRIAGE</span>
                <p className="text-2xl md:text-3xl font-black text-[#FDFBF7]">{currentIndex}/20</p>
              </div>
            </div>

            {/* Typewriter Keybed */}
            {status !== 'FINISHED' ? (
              <div className={`flex flex-wrap justify-center gap-2.5 mb-8 p-6 bg-[#1A110A] border-2 border-[#1F140B] rounded-lg transition-colors shadow-2xl ${hasError ? 'bg-[#3B1212] border-red-700' : ''}`}>
                {targetSequence.map((char, index) => {
                  let keyStyle = 'bg-[#FFFDF9] text-[#1A110A] border-[#D4C8B8] shadow-[0px_5px_0px_0px_#A39480]';
                  
                  if (index < currentIndex) {
                    keyStyle = 'bg-[#3D2C1E] text-[#7A614C] border-[#1F140B] shadow-none translate-y-[3px] opacity-60';
                  }
                  
                  if (index === currentIndex) {
                    keyStyle = hasError 
                      ? 'bg-red-600 text-white border-red-900 shadow-[0px_5px_0px_0px_#500000] animate-bounce ring-4 ring-red-500/50' 
                      : 'bg-[#D97706] text-[#FFFDF9] border-[#92400E] shadow-[0px_6px_0px_0px_#78350F] scale-110 font-black ring-4 ring-amber-500/40 z-10';
                  }

                  return (
                    <span 
                      key={index} 
                      className={`w-10 h-12 rounded-full flex items-center justify-center text-xl font-bold border transition-all ${keyStyle}`}
                    >
                      {char}
                    </span>
                  );
                })}
              </div>
            ) : (
              <div className={`text-center py-6 mb-8 border-2 rounded-lg p-4 shadow-xl ${isNewBest ? 'bg-[#152B1B] border-emerald-600 text-emerald-100' : 'bg-[#3B1212] border-red-600 text-red-100'}`}>
                {isNewBest ? (
                  <div className="flex items-center justify-center gap-2 font-bold text-xl mb-1 uppercase tracking-wider">
                    <Award className="w-6 h-6 text-emerald-400" /> NEW PERSONAL RECORD!
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2 font-bold text-xl mb-1 uppercase tracking-wider">
                    <AlertCircle className="w-6 h-6 text-red-400" /> TRY AGAIN — DID NOT BEAT BEST TIME
                  </div>
                )}
                <p className="text-base font-bold">TOTAL TIME: {totalScore}s (ACCURACY: {accuracy}%)</p>
              </div>
            )}
          </div>

          <div className="flex justify-center mt-4">
            <button 
              onClick={startGame} 
              className="flex items-center gap-2 px-8 py-3.5 bg-[#B8860B] hover:bg-[#966F09] text-[#FFFDF9] font-black rounded-full shadow-[0px_5px_0px_0px_#5B4305] active:translate-y-1 active:shadow-none transition-all text-sm tracking-widest uppercase border border-[#D4AF37]/40"
            >
              <RotateCcw className="w-4 h-4" /> RESET CARRIAGE
            </button>
          </div>
        </div>

        {/* Sidebar Cards */}
        <div className="flex flex-col gap-6">
          {/* Auth Card */}
          <div className="bg-[#2C1D11] border-4 border-[#1F140B] p-6 shadow-[10px_14px_24px_rgba(44,29,17,0.3)] rounded-xl">
            {token ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#D4AF37] bg-[#1F140B] px-3 py-2 rounded border border-[#5C4531]">
                  <UserCheck className="w-4 h-4 text-[#D4AF37]" /> {username}
                </div>
                <button onClick={handleLogout} className="p-2 text-[#A68A56] hover:text-red-400 transition-colors">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleAuth} className="space-y-3">
                <h3 className="font-bold text-xs uppercase border-b border-[#5C4531] pb-2 text-[#D4AF37] tracking-wider">
                  {isLoginMode ? 'TYPIST LOGIN' : 'TYPIST REGISTRATION'}
                </h3>
                {authError && <p className="text-[11px] font-bold text-red-400">{authError}</p>}
                {!isLoginMode && (
                  <input
                    type="text"
                    placeholder="USERNAME"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    className="w-full bg-[#1F140B] border border-[#5C4531] p-2.5 text-xs font-bold text-[#FDFBF7] placeholder-[#7A614C] focus:outline-none focus:ring-1 focus:ring-[#D4AF37] rounded-sm"
                    required
                  />
                )}
                <input
                  type="email"
                  placeholder="EMAIL"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full bg-[#1F140B] border border-[#5C4531] p-2.5 text-xs font-bold text-[#FDFBF7] placeholder-[#7A614C] focus:outline-none focus:ring-1 focus:ring-[#D4AF37] rounded-sm"
                  required
                />
                <input
                  type="password"
                  placeholder="PASSWORD (6+ CHARS)"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  className="w-full bg-[#1F140B] border border-[#5C4531] p-2.5 text-xs font-bold text-[#FDFBF7] placeholder-[#7A614C] focus:outline-none focus:ring-1 focus:ring-[#D4AF37] rounded-sm"
                  required
                />
                <button type="submit" className="w-full bg-[#B8860B] hover:bg-[#966F09] text-[#FFFDF9] p-2.5 text-xs font-black uppercase rounded-sm shadow-[0px_3px_0px_0px_#5B4305] active:translate-y-0.5 active:shadow-none transition-all">
                  {isLoginMode ? 'AUTHENTICATE' : 'CREATE ACCOUNT'}
                </button>
                <p className="text-[10px] font-bold text-center underline cursor-pointer text-[#A68A56] hover:text-[#D4AF37] transition-colors" onClick={() => setIsLoginMode(!isLoginMode)}>
                  {isLoginMode ? "NO ACCOUNT? REGISTER" : "HAVE AN ACCOUNT? LOGIN"}
                </p>
              </form>
            )}
          </div>

          {/* User History Card */}
{token && (
  <div className="bg-[#2C1D11] border-4 border-[#1F140B] p-6 shadow-[10px_14px_24px_rgba(44,29,17,0.3)] rounded-xl max-h-48 overflow-y-auto">
    <h3 className="font-bold text-xs uppercase mb-3 flex items-center gap-2 border-b border-[#5C4531] pb-2 text-[#D4AF37] tracking-wider">
      <History className="w-4 h-4 text-[#D4AF37]" /> RECENT ATTEMPTS
    </h3>
    {gameHistory.length === 0 ? (
      <p className="text-xs font-bold text-[#7A614C]">NO GAMES PLAYED YET.</p>
    ) : (
      <ul className="space-y-2">
        {gameHistory.map((game, idx) => (
          <li key={idx} className="flex justify-between items-center text-xs font-bold p-2 bg-[#1F140B] border border-[#5C4531]/60 rounded-sm">
            <div className="flex flex-col">
              <span className="text-[#A68A56]">#{idx + 1} • {game.accuracy}% ACC</span>
              <span className="text-[10px] text-red-400/80">
                {game.wrongAttempts ?? 0} errors (+{game.penaltyTime ?? 0}s)
              </span>
            </div>
            <span className="text-[#FDFBF7] font-black">{game.score}s</span>
          </li>
        ))}
      </ul>
    )}
  </div>
)}

          {/* Leaderboard Card */}
          <div className="bg-[#2C1D11] border-4 border-[#1F140B] p-6 shadow-[10px_14px_24px_rgba(44,29,17,0.3)] rounded-xl flex-1">
            <h3 className="font-bold text-xs uppercase mb-3 flex items-center gap-2 border-b border-[#5C4531] pb-2 text-[#D4AF37] tracking-wider">
              <Trophy className="w-4 h-4 text-[#D4AF37]" /> HALL OF TYPISTS
            </h3>
            {leaderboard.length === 0 ? (
              <p className="text-xs font-bold text-[#7A614C]">NO RECORDS FILED YET.</p>
            ) : (
              <ul className="space-y-2">
                {leaderboard.map((entry, idx) => (
                  <li key={idx} className="flex justify-between items-center text-xs font-bold p-2.5 bg-[#1F140B] border border-[#5C4531]/60 rounded-sm">
                    <span className="text-[#FDFBF7]">#{idx + 1} {entry.username}</span>
                    <span className="bg-[#B8860B] text-[#FFFDF9] px-2 py-0.5 rounded-xs font-black text-[11px]">{entry.bestScore}s</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}