import { renderHook, act } from '@testing-library/react';
import { useTypingGame } from './useTypingGame';

describe('useTypingGame Logic', () => {
  it('adds penalty time on wrong keypress', () => {
    const { result } = renderHook(() => useTypingGame());

    act(() => {
      result.current.startGame();
    });

    const targetChar = result.current.targetSequence[0];
    const wrongKey = targetChar === 'A' ? 'B' : 'A';

    act(() => {
      result.current.handleKeyDown({ key: wrongKey } as any);
    });

    expect(result.current.penalties).toBe(1);
  });
});