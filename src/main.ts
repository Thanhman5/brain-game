import "./style.css";
import { App } from "./shell/App";

const root = document.getElementById("app");
if (!root) throw new Error("Missing #app element");

new App(root).start();
