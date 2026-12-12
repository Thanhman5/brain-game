import "./style.css";
import { GameApp } from "./game/GameApp";

const container = document.getElementById("game-root");
const errorMessage = document.getElementById("error-message");

if (!container) {
  throw new Error("Missing #game-root element");
}

try {
  const game = new GameApp(container);
  game.start();

  // Useful during development and for a future hot-reload/dispose path.
  window.addEventListener("beforeunload", () => game.dispose(), { once: true });
} catch (error) {
  console.error(error);
  if (errorMessage) {
    errorMessage.hidden = false;
    errorMessage.textContent =
      "Trình duyệt không khởi tạo được WebGL. Hãy thử Chrome, Edge, Firefox hoặc Safari bản mới.";
  }
}
