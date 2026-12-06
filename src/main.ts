import "@fontsource/oswald/500.css";
import "@fontsource/oswald/600.css";
import "@fontsource/oswald/700.css";
import "@fontsource/share-tech-mono/400.css";
import "./styles.css";
import { mount } from "./ui/app";
import { concealCabinetUntilReveal, setupNativeApp } from "./ui/native";

setupNativeApp();

const root = document.querySelector("#app");
if (root instanceof HTMLElement) {
  mount(root);
  concealCabinetUntilReveal(root.querySelector(".cabinet"), document.documentElement);
}
