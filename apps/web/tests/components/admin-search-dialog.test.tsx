import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AdminSearchProvider, useAdminSearch } from "@/components/admin/admin-search-context";
import { AdminSearchDialog } from "@/components/admin/admin-search-dialog";
import "@testing-library/jest-dom";

// Mock next/navigation
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

function TriggerComponent() {
  const { openSearch } = useAdminSearch();
  return <button onClick={openSearch}>Open Palette</button>;
}

describe("AdminSearchDialog & Provider", () => {
  it("opens palette when triggered and shows search input", async () => {
    render(
      <AdminSearchProvider>
        <TriggerComponent />
        <AdminSearchDialog />
      </AdminSearchProvider>
    );

    expect(screen.queryByPlaceholderText(/جستجو در صفحات/i)).not.toBeInTheDocument();

    const trigger = screen.getByText("Open Palette");
    fireEvent.click(trigger);

    const input = await screen.findByPlaceholderText(/جستجو در صفحات/i);
    expect(input).toBeInTheDocument();
  });

  it("opens palette when Ctrl+K keydown is fired", async () => {
    render(
      <AdminSearchProvider>
        <AdminSearchDialog />
      </AdminSearchProvider>
    );

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    const input = await screen.findByPlaceholderText(/جستجو در صفحات/i);
    expect(input).toBeInTheDocument();
  });

  it("filters static pages when typing in input", async () => {
    render(
      <AdminSearchProvider>
        <TriggerComponent />
        <AdminSearchDialog />
      </AdminSearchProvider>
    );

    fireEvent.click(screen.getByText("Open Palette"));

    const input = await screen.findByPlaceholderText(/جستجو در صفحات/i);
    fireEvent.change(input, { target: { value: "وبلاگ" } });

    await waitFor(() => {
      expect(screen.getByText("وبلاگ و مقالات")).toBeInTheDocument();
    });
  });
});
