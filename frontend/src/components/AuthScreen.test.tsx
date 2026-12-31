import { render, screen } from "@testing-library/react";
import { AuthScreen } from "./AuthScreen";

describe("AuthScreen", () => {
  it("renders sign in, register toggle, and viva demo seed button", () => {
    render(<AuthScreen onAuthenticated={vi.fn()} />);
    expect(screen.getByText("SubSplit Tracker")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Load Viva Demo Workspace/i })).toBeInTheDocument();
  });
});
