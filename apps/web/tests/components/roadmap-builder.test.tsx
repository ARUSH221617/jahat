import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { RoadmapBuilderClient } from "@/app/(admin)/admin/courses/[id]/roadmap/RoadmapBuilderClient";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("@/components/admin/roadmap/RoadmapCanvas", () => ({
  RoadmapCanvas: () => <div data-testid="roadmap-canvas" />,
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() },
}));

describe("RoadmapBuilderClient", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        roadmap: { id: "rm-1", isPublished: true, nodes: [] },
        isPublished: true,
      }),
    }) as jest.Mock;
  });

  it("saves roadmap with title and description", async () => {
    render(
      <RoadmapBuilderClient
        courseId="c1"
        initialCourse={{ id: "c1", title: "دوره نمونه", chapters: [], exams: [] }}
        initialRoadmap={{ id: "rm-1", title: "نقشه اول", description: "توضیح", isPublished: false, nodes: [] }}
      />
    );

    const saveBtn = screen.getByRole("button", { name: /ذخیره نقشه راه/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/admin/courses/c1/roadmap",
        expect.objectContaining({ method: "POST" })
      );
    });
  });
});
