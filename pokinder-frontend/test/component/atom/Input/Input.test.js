import { fireEvent, render, screen } from "@testing-library/react";

import Input, { InputValidator } from "../../../../src/component/atom/Input/Input";

const ERROR = "Username is too short";

function renderInput() {
  render(
    <Input
      title="Username"
      validators={[new InputValidator((input) => input.length > 3, ERROR)]}
    />,
  );

  return screen.getByLabelText("Username");
}

describe("Test cases for Input component", () => {
  it("Input should be named by its title", () => {
    expect(renderInput().tagName).toBe("INPUT");
  });

  it("Input should be described by its error when the value is invalid", () => {
    const input = renderInput();
    fireEvent.change(input, { target: { value: "Ash" } });

    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("textbox", { description: ERROR })).toBe(input);
  });

  it.each([
    ["empty", undefined],
    ["valid", "Sacha"],
  ])("Input should not have an error when the value is %s", (_, value) => {
    const input = renderInput();
    if (value) fireEvent.change(input, { target: { value } });

    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.hasAttribute("aria-describedby")).toBe(false);
  });
});
