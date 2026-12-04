import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import SignPicker from "@/app/astrology/SignPicker";

const renderPicker = (overrides: Partial<React.ComponentProps<typeof SignPicker>> = {}) => {
  const onChoose = jest.fn();
  render(<SignPicker mine={{ sign: "Leo", chosen: false }} signedIn={false} saveError={null} onChoose={onChoose} muted="#999" {...overrides} />);
  return onChoose;
};

describe("SignPicker", () => {
  it("shows a random sign as random, with no way back needed", () => {
    renderPicker();
    expect(screen.getByTestId("my-sign")).toHaveTextContent("♌ Leo (picked at random)");
    expect(screen.queryByRole("button", { name: "Go back to random" })).not.toBeInTheDocument();
  });

  it("shows a chosen sign as chosen, and can go back to random", () => {
    const onChoose = renderPicker({ mine: { sign: "Leo", chosen: true } });
    expect(screen.getByTestId("my-sign")).toHaveTextContent("(your choice)");
    fireEvent.click(screen.getByRole("button", { name: "Go back to random" }));
    expect(onChoose).toHaveBeenCalledWith(null);
  });

  it("chooses a picked sign", () => {
    const onChoose = renderPicker();
    fireEvent.change(screen.getByLabelText("Your sign"), { target: { value: "Pisces" } });
    expect(onChoose).toHaveBeenCalledWith("Pisces");
  });

  it("works a sign out from a birthday and passes on only the sign", () => {
    const onChoose = renderPicker();
    fireEvent.change(screen.getByLabelText("Birthday month"), { target: { value: "8" } });
    fireEvent.change(screen.getByLabelText("Birthday day"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Work it out" }));
    expect(onChoose).toHaveBeenCalledWith("Leo");
    expect(screen.getByLabelText("Birthday day")).toHaveValue(null);
  });

  it("refuses a date that doesn't exist", () => {
    const onChoose = renderPicker();
    fireEvent.change(screen.getByLabelText("Birthday month"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Birthday day"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: "Work it out" }));
    expect(onChoose).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("That isn't a date");
  });

  it("says where the sign is kept", () => {
    renderPicker({ signedIn: true, saveError: "Couldn't save your sign to your profile. It's remembered on this device." });
    expect(screen.getByText(/other readers see it on your posts/)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save");
  });
});
