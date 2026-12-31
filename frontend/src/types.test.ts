import { formatMoney, majorToMinor } from "./types";

describe("Frontend money helpers", () => {
  it("formats positive and negative minor units cleanly", () => {
    expect(formatMoney(1599, "USD")).toBe("USD 15.99");
    expect(formatMoney(-5000, "PKR")).toBe("-PKR 50.00");
    expect(formatMoney(0, "EUR")).toBe("EUR 0.00");
  });

  it("converts user decimal input to exact integer minor units", () => {
    expect(majorToMinor("19.99")).toBe(1999);
    expect(majorToMinor("0.01")).toBe(1);
    expect(majorToMinor("invalid")).toBe(0);
  });
});
