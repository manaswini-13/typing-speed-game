import React, { useEffect, useState } from 'react';
import { useTypingGame } from './hooks/useTypingGame';
import confetti from 'canvas-confetti';
import { Trophy, RotateCcw, AlertCircle, Award, UserCheck, LogOut } from 'lucide-react';
import { fetchGraphQL } from './lib/graphql';

// Audio instances
const KEY_SOUND = typeof window !== 'undefined' ? new Audio('/audio/key.wav') : null;
const ERROR_SOUND = typeof window !== 'undefined' ? new Audio('/audio/error.m4a') : null;
const DING_SOUND = typeof window !== 'undefined' ? new Audio('/audio/ding.mp3') : null;

const playAudio = (audio: HTMLAudioElement | null) => {
  if (!audio) return;
  try {
    audio.currentTime = 0;
    audio.play().catch((err) => console.warn('Audio play error:', err));
  } catch {}
};

export default function App() {
  // Pass playAudio(ERROR_SOUND) into custom hook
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
  } = useTypingGame(() => playAudio(ERROR_SOUND));

  const [bestScore, setBestScore] = useState<number | null>(null);
  const [isNewBest, setIsNewBest] = useState<boolean | null>(null);
  const [leaderboard, setLeaderboard] = useState<Array<{ username: string; bestScore: number }>>([]);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [username, setUsername] = useState<string | null>(localStorage.getItem('username'));

  const [isLoginMode, setIsLoginMode] = useState(true);
  const [emailInput, setEmailInput] = useState('');
  const [userInput, setUserInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Fetch Global Leaderboard directly from Database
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

  // Fetch active user's high score directly from PostgreSQL
  const fetchUserBestScore = async (authToken: string) => {
    try {
      const data = await fetchGraphQL(
        `
        query {
          userBestScore
        }
      `,
        {},
        authToken
      );
      if (data && data.userBestScore !== null && data.userBestScore !== undefined) {
        setBestScore(data.userBestScore);
      } else {
        setBestScore(null);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Unlock browser audio context on first user click/keypress
  useEffect(() => {
    const unlockAudio = () => {
      [KEY_SOUND, ERROR_SOUND, DING_SOUND].forEach((sound) => {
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

  // Sync state on mount or when token changes
  useEffect(() => {
    loadLeaderboard();
    if (token) {
      fetchUserBestScore(token);
    } else {
      setBestScore(null);
    }
  }, [token]);

  // Handle Game Completion
  useEffect(() => {
    if (status === 'FINISHED') {
      playAudio(DING_SOUND);

      const isRecord = bestScore === null || totalScore <= bestScore;
      if (isRecord) {
        setBestScore(totalScore);
        setIsNewBest(true);
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      } else {
        setIsNewBest(false);
      }

      if (token) {
        fetchGraphQL(
          `
          mutation Save($score: Float!, $accuracy: Float!) {
            saveGame(score: $score, accuracy: $accuracy) {
              id
            }
          }
        `,
          { score: totalScore, accuracy },
          token
        ).then(() => {
          fetchUserBestScore(token);
          loadLeaderboard();
        });
      }
    }
  }, [status, totalScore, accuracy, token]);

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
        playAudio(ERROR_SOUND);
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
        await fetchUserBestScore(authToken);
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
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('localBestScore');
  };

  return (
    <div 
      className="min-h-screen bg-[#EFE6D5] text-[#2C221E] font-mono p-4 md:p-8 flex flex-col items-center justify-center selection:bg-[#C2A682] selection:text-white"
      onClick={keepFocused}
      style={{
        backgroundImage: 'radial-gradient(#C8BCA4 1px, transparent 1px)',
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
        {/* Main Typewriter Paper Sheet */}
        <div className="md:col-span-2 bg-[#F9F5EC] border-2 border-[#5C4D41] p-6 md:p-10 shadow-[10px_10px_0px_0px_rgba(92,77,65,0.2)] rounded-sm relative">
          
          {/* Top Roller Bar */}
          <div className="absolute -top-4 left-0 right-0 h-4 bg-[#3E322B] rounded-t-sm flex items-center justify-around px-4">
            <div className="w-8 h-2 bg-[#231A15] rounded-full"></div>
            <div className="w-8 h-2 bg-[#231A15] rounded-full"></div>
          </div>

          <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 pb-4 border-b-2 border-dashed border-[#8C7A6B] gap-2">
            <div>
              <h1 className="text-2xl md:text-3xl font-black tracking-widest text-[#3E322B] uppercase">
                ROYAL TYPEWRITER
              </h1>
              <p className="text-xs text-[#8C7A6B] font-bold">MODEL 1926 • SPEED TEST</p>
            </div>
            <div className="flex items-center gap-2 bg-[#E2D4BF] text-[#3E322B] font-bold px-3 py-1.5 border border-[#8C7A6B] rounded shadow-inner">
              <Trophy className="w-4 h-4 text-[#8C7A6B]" />
              <span className="text-sm">BEST: {bestScore !== null ? `${bestScore}s` : '—'}</span>
            </div>
          </header>

          {/* Stats Bar */}
          <div className="grid grid-cols-3 gap-3 mb-8">
            <div className="bg-[#EFE6D5] border border-[#8C7A6B] p-3 text-center rounded">
              <span className="text-[10px] font-bold text-[#8C7A6B] uppercase tracking-wider block">ELAPSED</span>
              <p className="text-2xl md:text-3xl font-bold text-[#3E322B]">{elapsedTime.toFixed(1)}s</p>
            </div>
            <div className="bg-[#EFE6D5] border border-[#8C7A6B] p-3 text-center rounded">
              <span className="text-[10px] font-bold text-[#8C7A6B] uppercase tracking-wider block">PENALTY</span>
              <p className="text-2xl md:text-3xl font-bold text-[#9E3B3B]">+{penalties * 0.5}s</p>
            </div>
            <div className="bg-[#EFE6D5] border border-[#8C7A6B] p-3 text-center rounded">
              <span className="text-[10px] font-bold text-[#8C7A6B] uppercase tracking-wider block">CARRIAGE</span>
              <p className="text-2xl md:text-3xl font-bold text-[#3E322B]">{currentIndex}/20</p>
            </div>
          </div>

          {/* Typewriter Character Key Grid */}
          {status !== 'FINISHED' ? (
            <div className={`flex flex-wrap justify-center gap-2 mb-8 p-6 bg-[#E2D4BF]/40 border border-[#8C7A6B] rounded transition-colors ${hasError ? 'bg-[#9E3B3B]/20 border-[#9E3B3B]' : ''}`}>
              {targetSequence.map((char, index) => {
                let keyStyle = 'bg-[#F4ECE1] text-[#7A6A5C] border-[#B2A292] shadow-[0px_3px_0px_0px_#B2A292]';
                
                if (index < currentIndex) {
                  keyStyle = 'bg-[#3E322B] text-[#F9F5EC] border-[#231A15] shadow-none translate-y-[2px] opacity-90';
                }
                
                if (index === currentIndex) {
                  keyStyle = hasError 
                    ? 'bg-[#9E3B3B] text-white border-[#6E2222] shadow-[0px_3px_0px_0px_#6E2222] animate-bounce' 
                    : 'bg-[#C2A682] text-[#3E322B] border-[#8C7A6B] shadow-[0px_4px_0px_0px_#8C7A6B] scale-110 font-black ring-2 ring-[#3E322B]';
                }

                return (
                  <span 
                    key={index} 
                    className={`w-9 h-11 rounded-full flex items-center justify-center text-lg font-bold border transition-all ${keyStyle}`}
                  >
                    {char}
                  </span>
                );
              })}
            </div>
          ) : (
            <div className={`text-center py-6 mb-8 border-2 rounded p-4 ${isNewBest ? 'bg-[#D2E3C8] border-[#4F6F52] text-[#2D432D]' : 'bg-[#EAC696] border-[#C70039] text-[#4A1D1D]'}`}>
              {isNewBest ? (
                <div className="flex items-center justify-center gap-2 font-bold text-xl mb-1 uppercase tracking-wide">
                  <Award className="w-6 h-6" /> NEW PERSONAL RECORD!
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 font-bold text-xl mb-1 uppercase tracking-wide">
                  <AlertCircle className="w-6 h-6" /> TRY AGAIN — DID NOT BEAT BEST TIME
                </div>
              )}
              <p className="text-base font-bold">TOTAL TIME: {totalScore}s (ACCURACY: {accuracy}%)</p>
            </div>
          )}

          <div className="flex justify-center">
            <button 
              onClick={startGame} 
              className="flex items-center gap-2 px-8 py-3 bg-[#3E322B] hover:bg-[#2A211B] text-[#F9F5EC] font-bold rounded-full shadow-[0px_4px_0px_0px_#231A15] active:translate-y-1 active:shadow-none transition-all text-sm tracking-wider uppercase"
            >
              <RotateCcw className="w-4 h-4" /> RESET CARRIAGE
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-6">
          {/* Auth Card */}
          <div className="bg-[#F9F5EC] border-2 border-[#5C4D41] p-6 shadow-[8px_8px_0px_0px_rgba(92,77,65,0.2)] rounded-sm">
            {token ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#3E322B] bg-[#E2D4BF] px-3 py-1.5 rounded border border-[#8C7A6B]">
                  <UserCheck className="w-4 h-4" /> {username}
                </div>
                <button onClick={handleLogout} className="p-1.5 text-[#8C7A6B] hover:text-[#9E3B3B] transition-colors">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleAuth} className="space-y-3">
                <h3 className="font-bold text-xs uppercase border-b border-[#8C7A6B] pb-2 text-[#3E322B] tracking-wider">
                  {isLoginMode ? 'TYPIST LOGIN' : 'TYPIST REGISTRATION'}
                </h3>
                {authError && <p className="text-[11px] font-bold text-[#9E3B3B]">{authError}</p>}
                {!isLoginMode && (
                  <input
                    type="text"
                    placeholder="USERNAME"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    className="w-full bg-[#EFE6D5] border border-[#8C7A6B] p-2 text-xs font-bold text-[#3E322B] focus:outline-none focus:ring-1 focus:ring-[#3E322B] rounded-sm"
                    required
                  />
                )}
                <input
                  type="email"
                  placeholder="EMAIL"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full bg-[#EFE6D5] border border-[#8C7A6B] p-2 text-xs font-bold text-[#3E322B] focus:outline-none focus:ring-1 focus:ring-[#3E322B] rounded-sm"
                  required
                />
                <input
                  type="password"
                  placeholder="PASSWORD (6+ CHARS)"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  className="w-full bg-[#EFE6D5] border border-[#8C7A6B] p-2 text-xs font-bold text-[#3E322B] focus:outline-none focus:ring-1 focus:ring-[#3E322B] rounded-sm"
                  required
                />
                <button type="submit" className="w-full bg-[#C2A682] hover:bg-[#B29571] text-[#3E322B] border border-[#8C7A6B] p-2 text-xs font-bold uppercase rounded-sm shadow-[0px_2px_0px_0px_#8C7A6B] active:translate-y-0.5 active:shadow-none">
                  {isLoginMode ? 'AUTHENTICATE' : 'CREATE ACCOUNT'}
                </button>
                <p className="text-[10px] font-bold text-center underline cursor-pointer text-[#8C7A6B]" onClick={() => setIsLoginMode(!isLoginMode)}>
                  {isLoginMode ? "NO ACCOUNT? REGISTER" : "HAVE AN ACCOUNT? LOGIN"}
                </p>
              </form>
            )}
          </div>

          {/* Leaderboard Card */}
          <div className="bg-[#F9F5EC] border-2 border-[#5C4D41] p-6 shadow-[8px_8px_0px_0px_rgba(92,77,65,0.2)] rounded-sm flex-1">
            <h3 className="font-bold text-xs uppercase mb-3 flex items-center gap-2 border-b border-[#8C7A6B] pb-2 text-[#3E322B] tracking-wider">
              <Trophy className="w-4 h-4 text-[#8C7A6B]" /> HALL OF TYPISTS
            </h3>
            {leaderboard.length === 0 ? (
              <p className="text-xs font-bold text-[#8C7A6B]">NO RECORDS FILED YET.</p>
            ) : (
              <ul className="space-y-2">
                {leaderboard.map((entry, idx) => (
                  <li key={idx} className="flex justify-between items-center text-xs font-bold p-2 bg-[#EFE6D5] border border-[#8C7A6B] rounded-sm">
                    <span className="text-[#3E322B]">#{idx + 1} {entry.username}</span>
                    <span className="bg-[#3E322B] text-[#F9F5EC] px-2 py-0.5 rounded-xs text-[11px]">{entry.bestScore}s</span>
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