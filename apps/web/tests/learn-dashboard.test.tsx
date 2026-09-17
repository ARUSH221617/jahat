import React, { act } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { LearnDashboardClient } from "@/app/(learn)/dashboard/learn/[slug]/LearnDashboardClient";
import type { SerializedChapter } from "@/components/learn/types";

// Mock router and search params
let currentMockTab = "overview";
let currentMockLesson = "les-1";
const mockReplace = jest.fn((url: string) => {
  if (url.includes("tab=notes")) currentMockTab = "notes";
  if (url.includes("tab=transcript")) currentMockTab = "transcript";
  if (url.includes("tab=resources")) currentMockTab = "resources";
  if (url.includes("tab=discussion")) currentMockTab = "discussion";
});

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: jest.fn(),
  }),
  useSearchParams: () => ({
    get: jest.fn((key: string) => {
      if (key === "lesson") return currentMockLesson;
      if (key === "tab") return currentMockTab;
      return null;
    }),
  }),
  usePathname: () => "/dashboard/learn/test-course",
}));

// Mock VideoPlayer to avoid HTMLMediaElement play/HLS dependencies in jsdom
jest.mock("@/components/ui/video-player", () => ({
  VideoPlayer: ({ title, onEnded }: { title: string; onEnded?: () => void }) => (
    <div data-testid="mock-video-player">
      <span>{title}</span>
      <button data-testid="trigger-video-ended" onClick={onEnded}>
        End Video
      </button>
    </div>
  ),
  GlassVideoPlayer: ({ title, onEnded }: { title: string; onEnded?: () => void }) => (
    <div data-testid="mock-video-player">
      <span>{title}</span>
      <button data-testid="trigger-video-ended" onClick={onEnded}>
        End Video
      </button>
    </div>
  ),
}));

jest.mock("@/components/ui/glass-video-player", () => ({
  VideoPlayer: ({ title, onEnded }: { title: string; onEnded?: () => void }) => (
    <div data-testid="mock-video-player">
      <span>{title}</span>
      <button data-testid="trigger-video-ended" onClick={onEnded}>
        End Video
      </button>
    </div>
  ),
  GlassVideoPlayer: ({ title, onEnded }: { title: string; onEnded?: () => void }) => (
    <div data-testid="mock-video-player">
      <span>{title}</span>
      <button data-testid="trigger-video-ended" onClick={onEnded}>
        End Video
      </button>
    </div>
  ),
}));

// Mock MDXRenderer
jest.mock("@/components/mdx/MDXRenderer", () => ({
  MDXRenderer: ({ content }: { content: string }) => <div>{content}</div>,
}));

// Global fetch mock
global.fetch = jest.fn().mockImplementation((url: string) => {
  if (url.includes("/api/comments/") && url.includes("/vote")) {
    return Promise.resolve({
      ok: true,
      json: () =>
        Promise.resolve({
          success: true,
          likes: 4,
          dislikes: 1,
          userVote: "LIKE",
        }),
    });
  }
  if (url.includes("/api/comments")) {
    return Promise.resolve({
      ok: true,
      json: () =>
        Promise.resolve([
          {
            id: "comm-1",
            content: "پرسش تستی دانش آموز",
            createdAt: new Date().toISOString(),
            likes: 3,
            dislikes: 1,
            userVote: null,
            user: { name: "دانش‌آموز تستی" },
          },
        ]),
    });
  }
  if (url.includes("/api/user/progress")) {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ success: true }),
    });
  }
  return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
});

describe("LearnDashboardClient Component", () => {
  const mockChapters: SerializedChapter[] = [
    {
      id: "chap-1",
      title: "فصل اول: مفاهیم پایه",
      description: "توضیحات فصل اول",
      order: 1,
      lessons: [
        {
          id: "les-1",
          title: "جلسه اول: مقدمه",
          description: "توضیحات جلسه اول",
          duration: 15,
          order: 1,
          isFreePreview: false,
          videoUrl: "https://example.com/video1.m3u8",
          thumbnailImage: null,
          attachmentUrl: "https://example.com/file1.pdf",
          completed: false,
          progress: 0,
          currentTime: 0,
          transcriptChunks: [
            {
              id: "tr-1",
              text: "به جلسه اول خوش آمدید",
              startSecond: 0,
              endSecond: 10,
            },
          ],
        },
        {
          id: "les-2",
          title: "جلسه دوم: الگوریتم‌ها",
          description: "توضیحات جلسه دوم",
          duration: 25,
          order: 2,
          isFreePreview: false,
          videoUrl: "https://example.com/video2.m3u8",
          thumbnailImage: null,
          attachmentUrl: null,
          completed: false,
          progress: 0,
          currentTime: 0,
        },
      ],
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders course title, active lesson title, and video player correctly", () => {
    render(
      <LearnDashboardClient
        activeCourseId="c-1"
        activeCourseSlug="test-course"
        courseTitle="دوره آزمایشی جهت"
        courseDescription="توضیحات کلی دوره"
        instructorName="استاد رضا"
        chapters={mockChapters}
        initialLessonId="les-1"
        userMobile="09120000000"
        userName="کاربر تستی"
        userId="user-1"
      />
    );

    expect(screen.getByText("دوره آزمایشی جهت")).toBeInTheDocument();
    expect(screen.getAllByText("جلسه اول: مقدمه").length).toBeGreaterThan(0);
    expect(screen.getByTestId("mock-video-player")).toBeInTheDocument();
  });

  it("allows switching tabs between overview, notes, transcript, and resources", async () => {
    render(
      <LearnDashboardClient
        activeCourseId="c-1"
        activeCourseSlug="test-course"
        courseTitle="دوره آزمایشی جهت"
        courseDescription="توضیحات کلی دوره"
        instructorName="استاد رضا"
        chapters={mockChapters}
        initialLessonId="les-1"
        userMobile="09120000000"
        userName="کاربر تستی"
        userId="user-1"
      />
    );

    // Initial Overview Tab content is rendered
    expect(screen.getByText(/درباره و اهداف این جلسه/i)).toBeInTheDocument();

    // Switch to notes tab
    const notesTabButton = screen.getByRole("tab", { name: /یادداشت‌ها/i });
    fireEvent.keyDown(notesTabButton, { key: "Enter" });
    fireEvent.click(notesTabButton);

    expect(
      await screen.findByText(/یادداشت‌های شخصی با مهر زمانی/i)
    ).toBeInTheDocument();

    // Switch to transcript tab
    const transcriptTabButton = screen.getByRole("tab", { name: /رونوشت/i });
    fireEvent.keyDown(transcriptTabButton, { key: "Enter" });
    fireEvent.click(transcriptTabButton);

    expect(
      await screen.findByText(/رونوشت متنی و پیاده‌سازی صوت جلسه/i)
    ).toBeInTheDocument();
    expect(await screen.findByText("به جلسه اول خوش آمدید")).toBeInTheDocument();

    // Switch to resources tab
    const resourcesTabButton = screen.getByRole("tab", { name: /پیوست‌ها/i });
    fireEvent.keyDown(resourcesTabButton, { key: "Enter" });
    fireEvent.click(resourcesTabButton);

    expect(
      await screen.findByText(/فایل‌های ضمیمه و منابع تمرینی/i)
    ).toBeInTheDocument();
  });

  it("toggles lesson completion optimistically and calls progress API", async () => {
    render(
      <LearnDashboardClient
        activeCourseId="c-1"
        activeCourseSlug="test-course"
        courseTitle="دوره آزمایشی جهت"
        courseDescription="توضیحات کلی دوره"
        instructorName="استاد رضا"
        chapters={mockChapters}
        initialLessonId="les-1"
        userMobile="09120000000"
        userName="کاربر تستی"
        userId="user-1"
      />
    );

    const completeButtons = screen.getAllByRole("button", {
      name: /ثبت تکمیل/i,
    });
    fireEvent.click(completeButtons[0]);

    // Expect both action bar and mobile sticky bar to reflect completed state
    const completedButtons = await screen.findAllByRole("button", {
      name: /تکمیل شد/i,
    });
    expect(completedButtons.length).toBeGreaterThan(0);
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/user/progress",
      expect.objectContaining({
        method: "POST",
      })
    );
  });

  it("clicking comments button switches to discussion tab and triggers smooth scroll to comments section", async () => {
    const scrollIntoViewMock = jest.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

    render(
      <LearnDashboardClient
        activeCourseId="c-1"
        activeCourseSlug="test-course"
        courseTitle="دوره آزمایشی جهت"
        courseDescription="توضیحات کلی دوره"
        instructorName="استاد رضا"
        chapters={mockChapters}
        initialLessonId="les-1"
        userMobile="09120000000"
        userName="کاربر تستی"
        userId="user-1"
      />
    );

    const commentButton = screen.getByTitle("مشاهده دیدگاه‌ها");
    expect(commentButton).toBeInTheDocument();

    fireEvent.click(commentButton);

    expect(scrollIntoViewMock).toHaveBeenCalled();
  });

  it("allows liking and disliking a comment in the discussion tab", async () => {
    currentMockTab = "discussion";
    render(
      <LearnDashboardClient
        activeCourseId="c-1"
        activeCourseSlug="test-course"
        courseTitle="دوره آزمایشی جهت"
        courseDescription="توضیحات کلی دوره"
        instructorName="استاد رضا"
        chapters={mockChapters}
        initialLessonId="les-1"
        userMobile="09120000000"
        userName="کاربر تستی"
        userId="user-1"
      />
    );

    expect(await screen.findByText("پرسش تستی دانش آموز")).toBeInTheDocument();

    const likeButtons = screen.getAllByTitle("پسندیدم");
    expect(likeButtons.length).toBeGreaterThan(0);

    const dislikeButtons = screen.getAllByTitle("نپسندیدم");
    expect(dislikeButtons.length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(likeButtons[0]);
    });

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/comments/comm-1/vote"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ type: "LIKE" }),
      })
    );
  });
});
