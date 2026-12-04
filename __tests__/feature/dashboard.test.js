import { fireEvent, screen } from "@testing-library/react"
import { renderApp } from "testUtils"
import { featureSetup, resourceHeaderSelector } from "featureUtils"
import { resourceSearchResults } from "fixtureLoaderHelper"
import * as sinopiaSearch from "sinopiaSearch"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

featureSetup()

describe("viewing the dashboard", () => {
  describe("before user interacts with Sinopia", () => {
    it("displays a welcome message", async () => {
      renderApp()

      fireEvent.click(screen.getByText("Linked Data Editor", { selector: "a" }))

      screen.getByRole("heading", { level: 1, name: "Sinopia dashboard" })
      screen.getByText(/Welcome to Sinopia/)
    }, 10000)
  })

  describe("when user uses a source template", () => {
    it("lists the resource template", async () => {
      renderApp()

      fireEvent.click(screen.getByText("Linked Data Editor", { selector: "a" }))
      fireEvent.click(screen.getByText("Resource templates", { selector: "a" }))

      // The result
      await screen.findByText(/Uber template1/)

      // Click the resource template
      // Opening and leaving the Uber template editor is slow under load
      fireEvent.click(screen.getByTestId("Create resource for Uber template1"))
      await screen.findByText(
        "Uber template1",
        { selector: resourceHeaderSelector },
        { timeout: 5000 },
      )

      fireEvent.click(screen.getByText("Dashboard", { selector: "a" }))

      /*
       * Await the dashboard before asserting the homepage is gone. React 19
       * batches the post-navigation update, so a synchronous negative assertion
       * here would pass simply because nothing had rendered yet.
       */
      await screen.findByText("Recent templates", {}, { timeout: 5000 })

      expect(screen.queryByText(/Welcome to Sinopia/)).not.toBeInTheDocument()
      screen.getByRole("heading", { level: 1, name: "Sinopia dashboard" })

      // The result
      screen.getByText(/Uber template1/)
      screen.getByText("resourceTemplate:testing:uber1")
      screen.getByText("http://id.loc.gov/ontologies/bibframe/Uber1")
      screen.getAllByText("Justin Littman")
      screen.getByText("2020-07-27")
    }, 15000)
  })

  describe("when user views a template", () => {
    it("lists the template", async () => {
      renderApp()

      fireEvent.click(screen.getByText("Linked Data Editor", { selector: "a" }))
      fireEvent.click(screen.getByText("Resource templates", { selector: "a" }))

      fireEvent.click(await screen.findByTestId("View Uber template1"))
      await screen.findByRole("dialog")

      fireEvent.click(screen.getByText("Dashboard", { selector: "a" }))

      await screen.findByText("Recent templates")
      screen.getByText("resourceTemplate:testing:uber1")
    }, 10000)
  })

  describe("when user edits a template", () => {
    it("lists the template", async () => {
      renderApp()

      fireEvent.click(screen.getByText("Linked Data Editor", { selector: "a" }))
      fireEvent.click(screen.getByText("Resource templates", { selector: "a" }))

      // Opening and leaving the Uber template editor is slow under load
      fireEvent.click(await screen.findByTestId("Edit Uber template1"))
      await screen.findByText(
        "Uber template1",
        { selector: resourceHeaderSelector },
        { timeout: 5000 },
      )

      fireEvent.click(screen.getByText("Dashboard", { selector: "a" }))

      await screen.findByText("Recent templates", {}, { timeout: 5000 })
      screen.getByText("resourceTemplate:testing:uber1")

      // The section collapses from its heading
      fireEvent.click(screen.getByRole("button", { name: "Recent templates" }))
      expect(
        screen.getByText("resourceTemplate:testing:uber1"),
      ).not.toBeVisible()
    }, 15000)
  })

  describe("when user performs a search", () => {
    it("lists the search and allows performing search", async () => {
      const noResult = {
        total: 0,
        results: [],
        links: null,
      }
      global.fetch = jest
        .fn()
        .mockImplementation(() => Promise.resolve({ json: () => noResult }))

      renderApp()

      fireEvent.click(screen.getByText("Linked Data Editor", { selector: "a" }))

      fireEvent.change(screen.getByLabelText("Search"), {
        target: { value: "asdfqwerty" },
      })
      fireEvent.click(screen.getByTestId("Submit search"))

      await screen.findByText(/Displaying 0 Search Results/)

      fireEvent.click(screen.getByText("Dashboard", { selector: "a" }))

      screen.getByText("Recent searches")
      screen.getByRole("heading", { level: 1, name: "Sinopia dashboard" })

      // The result
      screen.getByText("Sinopia resources")
      screen.getByText("asdfqwerty")
    }, 10000)
  })

  describe("when user uses a resource", () => {
    it("lists the resource", async () => {
      const uri =
        "http://localhost:3000/resource/c7db5404-7d7d-40ac-b38e-c821d2c3ae3f"
      sinopiaSearch.getSearchResultsWithFacets = jest
        .fn()
        .mockResolvedValue(resourceSearchResults(uri))

      renderApp()

      fireEvent.click(screen.getByText("Linked Data Editor", { selector: "a" }))

      fireEvent.change(screen.getByLabelText("Search"), {
        target: { value: uri },
      })
      fireEvent.click(screen.getByTestId("Submit search"))

      // The result
      await screen.findByText(uri)

      // Click edit
      fireEvent.click(screen.getByTestId(`Edit ${uri}`))
      await screen.findByText("Example Label", {
        selector: resourceHeaderSelector,
      })

      fireEvent.click(screen.getByText("Dashboard", { selector: "a" }))

      screen.getByText("Recent resources")
      screen.getByRole("heading", { level: 1, name: "Sinopia dashboard" })

      // The result, by its label rather than its URI
      screen.getByText("Example Label", { selector: "table.resource-list td" })
    }, 10000)
  })
})
