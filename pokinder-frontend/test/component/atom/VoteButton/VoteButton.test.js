import { fireEvent, render, screen } from "@testing-library/react";

import VoteButton from "../../../../src/component/atom/VoteButton/VoteButton";

import { initInternationalization } from "../../../../src/context/internationalization";

beforeAll(() => initInternationalization());

describe("Test cases for VoteButton", () => {
  it.each([
    { disabled: false, votes: 2 },
    { disabled: true, votes: 0 },
  ])(
    "Click and shortcut should vote $votes times when disabled is $disabled",
    ({ disabled, votes }) => {
      const onClick = vi.fn();
      render(<VoteButton variant="upvote" onClick={onClick} disabled={disabled} />);
      const button = screen.getByRole("button", { name: "Upvote" });

      fireEvent.click(button);
      fireEvent.keyDown(window, { key: "ArrowRight" });

      expect(button.disabled).toBe(disabled);
      expect(onClick).toHaveBeenCalledTimes(votes);
    },
  );
});
