import { describe, expect, it } from 'vitest';
import { STARTING_CREDITS, Wallet } from './Wallet';

describe('Wallet', () => {
  it('starts with 5000 credits', () => {
    expect(STARTING_CREDITS).toBe(5000);
    expect(new Wallet().credits).toBe(5000);
  });

  it('spends credits when they are enough', () => {
    const w = new Wallet(100);
    expect(w.spend(100)).toBe(true);
    expect(w.credits).toBe(0);
  });

  it('refuses to spend more than available, leaving the balance untouched', () => {
    const w = new Wallet(50);
    expect(w.canAfford(51)).toBe(false);
    expect(w.spend(51)).toBe(false);
    expect(w.credits).toBe(50);
  });

  it('notifies every change', () => {
    const w = new Wallet(100);
    const seen: number[] = [];
    w.onChange = (c) => seen.push(c);
    w.spend(10);
    w.credits = 500;
    expect(seen).toEqual([90, 500]);
  });

  it('rejects invalid balances', () => {
    expect(() => new Wallet(-1)).toThrow();
    expect(() => new Wallet(1.5)).toThrow();
  });
});

describe('Wallet edge cases', () => {
  it('can afford exactly the balance, not one more', () => {
    const w = new Wallet(500);
    expect(w.canAfford(500)).toBe(true);
    expect(w.canAfford(501)).toBe(false);
  });

  it('does not notify when a spend is refused', () => {
    const w = new Wallet(5);
    const seen: number[] = [];
    w.onChange = (c) => seen.push(c);
    expect(w.spend(10)).toBe(false);
    expect(seen).toEqual([]);
  });

  it('allows several purchases until the money runs out', () => {
    const w = new Wallet(1000);
    expect(w.spend(500)).toBe(true);
    expect(w.spend(100)).toBe(true);
    expect(w.spend(500)).toBe(false);
    expect(w.credits).toBe(400);
  });

  it('rejects negative or non-finite amounts', () => {
    const w = new Wallet(100);
    expect(() => w.spend(-1)).toThrow();
    expect(() => w.spend(Number.NaN)).toThrow();
    expect(w.credits).toBe(100);
  });

  it('rejects invalid balances set later, keeping the previous one', () => {
    const w = new Wallet(100);
    expect(() => { w.credits = -5; }).toThrow();
    expect(w.credits).toBe(100);
  });
});

describe('Wallet.earn', () => {
  it('adds credits and notifies', () => {
    const w = new Wallet(5);
    const seen: number[] = [];
    w.onChange = (c) => seen.push(c);
    w.earn(10);
    expect(w.credits).toBe(15);
    expect(seen).toEqual([15]);
  });

  it('rejects negative or fractional amounts', () => {
    const w = new Wallet(5);
    expect(() => w.earn(-1)).toThrow();
    expect(() => w.earn(0.5)).toThrow();
  });
});
