import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";

import { mockBackend } from "../../utils/backend";

import LogIn from "../../../src/page/LogIn/LogIn";

import { AuthenticationProvider } from "../../../src/context/authentication";
import { initInternationalization } from "../../../src/context/internationalization";

function renderLogIn(logIn) {
  const requests = mockBackend({ "POST /account/login": logIn });

  const { container } = render(
    <AuthenticationProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <LogIn />
        </MemoryRouter>
      </QueryClientProvider>
    </AuthenticationProvider>,
  );

  const fill = (autoComplete, value) =>
    fireEvent.change(container.querySelector(`input[autocomplete="${autoComplete}"]`), {
      target: { value },
    });

  return { requests, fill, button: screen.getByRole("button", { name: "Log In" }) };
}

beforeAll(() => initInternationalization());
beforeEach(() => localStorage.clear());

describe("Test cases for LogIn page", () => {
  it("Form should be submitted once while the request is pending", async () => {
    let refuse;
    const response = new Promise((resolve) => (refuse = () => resolve({ status: 404 })));
    const { requests, fill, button } = renderLogIn(() => response);

    fill("username", "Sacha");
    fill("current-password", "Pikachu25!");
    fireEvent.click(button);
    await waitFor(() => expect(button.disabled).toBe(true));
    fireEvent.click(button);

    expect(requests.map(({ body }) => body)).toEqual([
      { username_or_email: "Sacha", password: "Pikachu25!" },
    ]);

    refuse();
    await waitFor(() => expect(button.disabled).toBe(false));
  });

  it("Form should not be submitted when a field is empty", () => {
    const { requests, fill, button } = renderLogIn(() => ({}));

    fill("username", "Sacha");
    fireEvent.click(button);

    expect(requests).toEqual([]);
  });
});
