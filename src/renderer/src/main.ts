import { mount } from "svelte";
import App from "./App.svelte";
import "@chess-hair/frontend-stuff/chessboard.css";
import "./app.css";

mount(App, { target: document.getElementById("app")! });
