import { act } from "react";
import { createRoot } from "react-dom/client";
import AuroraBackground from "./AuroraBackground";

test("без WebGL обои не роняют сайт, а рисуются на CSS", async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.spyOn(console, "error").mockImplementation(() => {});
  HTMLCanvasElement.prototype.getContext = () => null;
  const box = document.createElement("div");
  const root = createRoot(box);
  await act(async () => root.render(<><AuroraBackground /><p>site</p></>));
  expect(box.querySelector("p")).not.toBeNull();
  expect(box.querySelector(".aurora-css")).not.toBeNull();
  await act(async () => root.unmount());
});
