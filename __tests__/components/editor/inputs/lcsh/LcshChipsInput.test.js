import React from "react"
import { render, screen, fireEvent } from "@testing-library/react"
import LcshChipsInput from "components/editor/inputs/lcsh/LcshChipsInput"

const chips = [{ label: "Linguistics", uri: "u1" }, { label: "Research" }]

describe("<LcshChipsInput />", () => {
  const setup = (props = {}) => {
    const handlers = { onTypedChange: jest.fn(), onRemoveChip: jest.fn() }
    render(<LcshChipsInput chips={chips} typed="" {...handlers} {...props} />)
    return handlers
  }

  it("renders each chip as a Remove button", () => {
    setup()
    expect(
      screen.getByRole("button", { name: "Remove Linguistics" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Remove Research" }),
    ).toBeInTheDocument()
  })

  it("removes the chip whose button is clicked", () => {
    const { onRemoveChip } = setup()
    fireEvent.click(screen.getByRole("button", { name: "Remove Linguistics" }))
    expect(onRemoveChip).toHaveBeenCalledWith(0)
  })

  it("removes the last chip on Backspace in an empty input", () => {
    const { onRemoveChip } = setup()
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Backspace" })
    expect(onRemoveChip).toHaveBeenCalledWith(1)
  })

  it("does not remove a chip on Backspace when text is typed", () => {
    const { onRemoveChip } = setup({ typed: "ab" })
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Backspace" })
    expect(onRemoveChip).not.toHaveBeenCalled()
  })

  it("reports typed text", () => {
    const { onTypedChange } = setup()
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "a" } })
    expect(onTypedChange).toHaveBeenCalledWith("a")
  })

  it("is a combobox wired to the listbox", () => {
    setup({ listboxId: "lb", activeDescendantId: "lb-opt", expanded: true })
    const input = screen.getByRole("combobox")
    expect(input).toHaveAttribute("aria-controls", "lb")
    expect(input).toHaveAttribute("aria-activedescendant", "lb-opt")
    expect(input).toHaveAttribute("aria-expanded", "true")
    expect(input).toHaveAttribute("aria-autocomplete", "list")
  })

  it("navigates with the arrow keys", () => {
    const onNavigate = jest.fn()
    setup({ onNavigate })
    const input = screen.getByRole("combobox")
    fireEvent.keyDown(input, { key: "ArrowDown" })
    fireEvent.keyDown(input, { key: "ArrowUp" })
    expect(onNavigate).toHaveBeenNthCalledWith(1, 1)
    expect(onNavigate).toHaveBeenNthCalledWith(2, -1)
  })

  it("chooses the highlighted row on Enter", () => {
    const onChooseHighlighted = jest.fn()
    setup({ onChooseHighlighted })
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" })
    expect(onChooseHighlighted).toHaveBeenCalled()
  })

  it("is not expanded without rows", () => {
    setup({ listboxId: "lb", expanded: false })
    expect(screen.getByRole("combobox")).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  })
})
