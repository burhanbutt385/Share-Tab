import { render, screen } from "@testing-library/react";
import { AuthScreen } from "./AuthScreen";

describe("AuthScreen", () => {
  it("renders demo button when demoEnabled is true", () => {
    render(<AuthScreen demoEnabled={true} onAuthenticated={vi.fn()} />);
    expect(screen.getByText("SubSplit Tracker")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Load Viva Demo Workspace/i })).toBeInTheDocument();
  });

  it("hides demo button when demoEnabled is false (production)", () => {
    render(<AuthScreen demoEnabled={false} onAuthenticated={vi.fn()} />);
    expect(
      screen.queryByRole("button", { name: /Load Viva Demo Workspace/i }),
    ).not.toBeInTheDocument();
  });
});
