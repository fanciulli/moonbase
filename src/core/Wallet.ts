/** Player's money. Pure logic: no PixiJS, no DOM. */

export const STARTING_CREDITS = 1000;

export class Wallet {
  private value: number;
  /** Called after every change of the balance. */
  onChange?: (credits: number) => void;

  constructor(credits = STARTING_CREDITS) {
    this.value = Wallet.check(credits);
  }

  get credits(): number {
    return this.value;
  }

  /** Replaces the balance (e.g. when loading a saved game). */
  set credits(credits: number) {
    this.value = Wallet.check(credits);
    this.onChange?.(this.value);
  }

  canAfford(amount: number): boolean {
    return amount <= this.value;
  }

  /** Spends `amount` credits. Returns false, leaving the balance untouched, if they are not enough. */
  spend(amount: number): boolean {
    if (amount < 0 || !Number.isFinite(amount)) throw new Error(`Invalid amount: ${amount}`);
    if (!this.canAfford(amount)) return false;
    this.value -= amount;
    this.onChange?.(this.value);
    return true;
  }

  /** Adds `amount` credits (e.g. taxes). */
  earn(amount: number) {
    if (!Number.isInteger(amount) || amount < 0) throw new Error(`Invalid amount: ${amount}`);
    this.value += amount;
    this.onChange?.(this.value);
  }

  private static check(credits: number): number {
    if (!Number.isInteger(credits) || credits < 0) throw new Error(`Invalid credits: ${credits}`);
    return credits;
  }
}
