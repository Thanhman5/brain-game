export class Hud {
  private readonly scoreElement: HTMLElement;
  private readonly bestScoreElement: HTMLElement;
  private readonly messageElement: HTMLElement;

  constructor(onReset: () => void) {
    this.scoreElement = this.requireElement("score");
    this.bestScoreElement = this.requireElement("best-score");
    this.messageElement = this.requireElement("message");

    this.requireElement("reset-button").addEventListener("click", onReset);
  }

  setScore(score: number, bestScore: number): void {
    this.scoreElement.textContent = String(score);
    this.bestScoreElement.textContent = String(bestScore);
  }

  setMessage(message: string): void {
    this.messageElement.textContent = message;
  }

  private requireElement(id: string): HTMLElement {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing HUD element: #${id}`);
    return element;
  }
}
