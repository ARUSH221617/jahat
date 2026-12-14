import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";

// ── Shared mocks ──────────────────────────────────────────────────────────────
const mockHlsLoadSource = jest.fn();
const mockHlsAttachMedia = jest.fn();
const mockHlsDestroy = jest.fn();
const mockHlsStartLoad = jest.fn();
let hlsEventHandlers: Record<string, Function> = {};

jest.mock("hls.js", () => {
  const MockHls: any = jest.fn().mockImplementation(() => ({
    loadSource: mockHlsLoadSource,
    attachMedia: mockHlsAttachMedia,
    destroy: mockHlsDestroy,
    startLoad: mockHlsStartLoad,
    on: jest.fn((event: string, cb: Function) => {
      hlsEventHandlers[event] = cb;
    }),
    levels: [],
    currentLevel: -1,
  }));
  MockHls.isSupported = jest.fn(() => true);
  MockHls.Events = {
    MANIFEST_PARSED: "hlsManifestParsed",
    ERROR: "hlsError",
  };
  MockHls.ErrorTypes = {
    NETWORK_ERROR: "networkError",
    MEDIA_ERROR: "mediaError",
    OTHER_ERROR: "otherError",
  };
  MockHls.ErrorDetails = {
    MANIFEST_LOAD_ERROR: "manifestLoadError",
    MANIFEST_PARSING_ERROR: "manifestParsingError",
  };
  return { __esModule: true, default: MockHls };
});

jest.mock("gsap", () => ({
  gsap: {
    registerPlugin: jest.fn(),
    context: jest.fn((cb) => {
      cb();
      return { revert: jest.fn() };
    }),
    from: jest.fn(),
  },
}));
jest.mock("gsap/ScrollTrigger", () => ({ ScrollTrigger: {} }));

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, refresh: mockRefresh }),
  useParams: () => ({ id: "course-1" }),
  usePathname: () => "/blog",
  useSearchParams: () => new URLSearchParams(),
}));

const mockUseSession = jest.fn(() => ({ data: null, status: "unauthenticated" }));
jest.mock("next-auth/react", () => ({
  useSession: () => mockUseSession(),
  signIn: jest.fn(),
}));

jest.mock("@/components/navigation", () => () => <nav data-testid="site-nav" />);
jest.mock("@/components/footer", () => () => <footer data-testid="site-footer" />);
jest.mock("@/components/mdx/MDXRenderer", () => ({
  MDXRenderer: ({ content }: { content: string }) => <div>{content}</div>,
}));
jest.mock("@/components/add-to-cart-button", () => ({
  AddToCartButton: ({ label }: { label?: string }) => (
    <button type="button">{label || "افزودن به سبد خرید"}</button>
  ),
}));
jest.mock("@/lib/db", () => ({
  db: {
    course: { findFirst: jest.fn().mockResolvedValue(null) },
    post: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    category: { findMany: jest.fn().mockResolvedValue([]) },
  },
}));
jest.mock("@/lib/auth", () => ({
  auth: jest.fn().mockResolvedValue(null),
}));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: jest.fn().mockImplementation((query: string) => ({
    matches: query.includes("dark"),
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

import { VideoPlayer } from "@/components/ui/video-player";
import CourseDetailClient from "@/app/(default)/courses/[id]/CourseDetailClient";
import { LandingView } from "@/components/landing/LandingView";
import { BlogThemeProvider } from "@/components/blog/blog-theme-provider";
import BlogHeader from "@/components/blog/blog-header";
import BlogFooter from "@/components/blog/blog-footer";
import { LoginClient } from "@/app/(auth)/login/LoginClient";
import LoginLayout from "@/app/(auth)/login/layout";
import { metadata as aboutMetadata } from "@/app/(default)/about/page";
import { metadata as blogMetadata } from "@/app/(blog)/blog/page";

describe("Milestone 2 QA Remediation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    hlsEventHandlers = {};
  });

  it("HIGH-04: VideoPlayer immediately surfaces error overlay and Retry on 404 HLS manifest error", () => {
    render(<VideoPlayer src="/api/media/hls/missing/master.m3u8" durationSec={1500} />);

    expect(mockHlsLoadSource).toHaveBeenCalledWith("/api/media/hls/missing/master.m3u8");
    const errorHandler = hlsEventHandlers["hlsError"];
    expect(errorHandler).toBeDefined();

    act(() => {
      errorHandler("hlsError", {
        fatal: true,
        type: "networkError",
        details: "manifestLoadError",
        response: { code: 404 },
      });
    });

    expect(
      screen.getByText("ویدیوی استریم در دسترس نیست یا هنوز پردازش نشده است."),
    ).toBeInTheDocument();
    expect(mockHlsDestroy).toHaveBeenCalled();

    const retryBtn = screen.getByRole("button", { name: /تلاش مجدد/ });
    fireEvent.click(retryBtn);
    expect(mockHlsLoadSource).toHaveBeenCalledTimes(2);
  });

  it("MED-07 & LOW-08: CourseDetailClient skips /api/user/courses when unauthenticated and renders no nested <main>", async () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    } as Response);
    mockUseSession.mockReturnValue({ data: null, status: "unauthenticated" });

    const { container } = render(
      <CourseDetailClient
        initialCourse={{
          id: "course-1",
          slug: "course-1",
          title: "ریاضی هفتم",
          description: "توضیحات",
          category: "ریاضی",
          duration: "۱۰ ساعت",
          thumbnail: "",
          price: 100000,
        }}
      />,
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith("/api/comments?type=course&connectId=course-1");
    });

    const userCoursesCalls = fetchSpy.mock.calls.filter(([url]) =>
      String(url).includes("/api/user/courses"),
    );
    expect(userCoursesCalls).toHaveLength(0);
    expect(container.querySelectorAll("main")).toHaveLength(0);

    fetchSpy.mockRestore();
  });

  it("LOW-06 & MED-08: LandingView renders hero at opacity-100, localizes grades, balances 2 testimonials, and resolves missing course image", () => {
    const { container } = render(
      <LandingView
        courses={[
          {
            id: "c1",
            slug: "c1",
            title: "دوره تست",
            instructor: "استاد",
            price: "رایگان",
            duration: "۲ ساعت",
            thumbnail: "",
          },
        ]}
        articles={[]}
        testimonials={[
          { id: "t1", name: "سارا", role: "دانش‌آموز", content: "عالی بود", rating: 5 },
          { id: "t2", name: "علی", role: "والدین", content: "مفید بود", rating: 5 },
        ]}
        grades={[
          { id: "g7", slug: "grade-7", name: "Grade 7", courseCount: 1 },
          { id: "g8", slug: "grade-8", name: "Grade 8", courseCount: 2 },
        ]}
        stats={{ studentsCount: "100+", coursesCount: "2+", hoursCount: "10+", satisfactionRate: "98%" }}
        sampleLessons={[]}
      />,
    );

    const heroHeading = screen.getByText(/برای موفقیت باید جهت گرفت/);
    expect(heroHeading.closest("div.space-y-8")).toHaveClass("opacity-100");
    expect(heroHeading.closest("div.space-y-8")).not.toHaveClass("opacity-0");

    expect(screen.getByText("پایه هفتم")).toBeInTheDocument();
    expect(screen.getByText("پایه هشتم")).toBeInTheDocument();
    expect(screen.getByText("۱ دوره فعال")).toBeInTheDocument();
    expect(screen.getByText("۲ دوره فعال")).toBeInTheDocument();

    const testimonialGrid = container.querySelector(".testimonial-card-grid");
    expect(testimonialGrid).toHaveClass("md:grid-cols-2");
    expect(testimonialGrid).not.toHaveClass("lg:grid-cols-3");

    const emptyImgs = Array.from(container.querySelectorAll("img")).filter(
      (img) => !img.getAttribute("src") || !img.getAttribute("alt"),
    );
    expect(emptyImgs).toHaveLength(0);
  });

  it("MED-08 & LOW-07: Blog defaults to light theme, adapts logo in dark mode, and metadata titles avoid duplicate site suffix", () => {
    const { container } = render(
      <BlogThemeProvider defaultTheme="light">
        <BlogHeader />
      </BlogThemeProvider>,
    );

    expect(container.firstChild).not.toHaveClass("dark");
    const lightLogo = screen.getByAltText("لوگوی جهت");
    expect(lightLogo.getAttribute("src")).toContain("/images/logo.png");

    fireEvent.click(screen.getByRole("button", { name: "تغییر حالت تم" }));
    expect(container.firstChild).toHaveClass("dark");
    const darkLogo = screen.getByAltText("لوگوی جهت");
    expect(darkLogo.getAttribute("src")).toContain("/images/logo-second-white.png");

    expect(String(aboutMetadata.title)).not.toContain("مؤسسه آموزشی جهت");
    expect(String(blogMetadata.title)).not.toContain("مؤسسه آموزشی جهت");
  });

  it("LOW-09: LoginLayout includes Footer and LoginClient renders linked terms and privacy anchors", () => {
    render(
      <LoginLayout>
        <LoginClient />
      </LoginLayout>,
    );

    expect(screen.getByTestId("site-footer")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "شرایط استفاده" })).toHaveAttribute(
      "href",
      "/about#terms",
    );
    expect(screen.getByRole("link", { name: "حریم خصوصی" })).toHaveAttribute(
      "href",
      "/about#privacy",
    );
  });

  it("HIGH-04 boundary: VideoPlayer fails immediately on 403/410, retries 500 network error with backoff, and errors on togglePlay when HLS is destroyed", async () => {
    jest.useFakeTimers();
    const { rerender } = render(
      <VideoPlayer src="/api/media/hls/forbidden/master.m3u8" durationSec={600} />,
    );

    // 403 -> immediate failure, no retry timer
    act(() => {
      hlsEventHandlers["hlsError"]("hlsError", {
        fatal: true,
        type: "networkError",
        details: "manifestLoadError",
        response: { code: 403 },
      });
    });
    expect(
      screen.getByText("ویدیوی استریم در دسترس نیست یا هنوز پردازش نشده است."),
    ).toBeInTheDocument();
    expect(mockHlsStartLoad).not.toHaveBeenCalled();

    // 410 on retry -> immediate failure
    fireEvent.click(screen.getByRole("button", { name: /تلاش مجدد/ }));
    act(() => {
      hlsEventHandlers["hlsError"]("hlsError", {
        fatal: true,
        type: "networkError",
        details: "manifestLoadError",
        response: { code: 410 },
      });
    });
    expect(mockHlsStartLoad).not.toHaveBeenCalled();

    // Transient 500 -> triggers backoff retry (startLoad after 1000ms)
    rerender(<VideoPlayer src="/api/media/hls/transient/master.m3u8" durationSec={600} />);
    act(() => {
      hlsEventHandlers["hlsError"]("hlsError", {
        fatal: true,
        type: "networkError",
        details: "manifestLoadError",
        response: { code: 500 },
      });
    });
    expect(mockHlsStartLoad).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(mockHlsStartLoad).toHaveBeenCalledTimes(1);

    // Exhaust remaining retries (2, 3, 4) -> HLS destroyed -> togglePlay surfaces error
    for (let i = 0; i < 3; i++) {
      act(() => {
        hlsEventHandlers["hlsError"]("hlsError", {
          fatal: true,
          type: "networkError",
          details: "manifestLoadError",
          response: { code: 500 },
        });
      });
      act(() => {
        jest.advanceTimersByTime(8000);
      });
    }
    expect(screen.getByText("خطا در برقراری ارتباط با سرور استریم ویدیو")).toBeInTheDocument();

    // Also verify video.play() rejecting with NotSupportedError surfaces error overlay
    rerender(<VideoPlayer src="/api/media/hls/broken-play/master.m3u8" durationSec={600} />);
    const videoEl = document.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(videoEl, "play", {
      configurable: true,
      value: jest.fn().mockRejectedValue(Object.assign(new Error("Unsupported"), { name: "NotSupportedError" })),
    });
    const playBtn = screen.getByRole("button", { name: "پخش ویدیو" });
    await act(async () => {
      fireEvent.click(playBtn);
    });
    expect(
      screen.getByText("ویدیوی استریم در دسترس نیست یا هنوز پردازش نشده است."),
    ).toBeInTheDocument();
    jest.useRealTimers();
  });

  it("MED-07 boundary: CourseDetailClient skips /api/user/courses while loading, fetches once when authenticated, and marks enrolled", async () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockImplementation(async (url) => {
      if (String(url).includes("/api/user/courses")) {
        return {
          ok: true,
          json: async () => [{ id: "course-1", slug: "course-1" }],
        } as Response;
      }
      return { ok: true, json: async () => [] } as Response;
    });

    const baseCourse = {
      id: "course-1",
      slug: "course-1",
      title: "ریاضی هفتم",
      description: "توضیحات",
      category: "ریاضی",
      duration: "۱۰ ساعت",
      thumbnail: "/images/math_course_card.jpg",
      price: 100000,
    };

    mockUseSession.mockReturnValue({ data: null, status: "loading" });
    const { rerender } = render(<CourseDetailClient initialCourse={baseCourse} />);
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith("/api/comments?type=course&connectId=course-1");
    });
    expect(
      fetchSpy.mock.calls.filter(([url]) => String(url).includes("/api/user/courses")),
    ).toHaveLength(0);

    mockUseSession.mockReturnValue({ data: { user: { id: "u1" } } as any, status: "authenticated" });
    rerender(<CourseDetailClient initialCourse={baseCourse} />);

    await waitFor(() => {
      expect(screen.getByText("شما دانشجوی این دوره هستید")).toBeInTheDocument();
    });
    expect(
      fetchSpy.mock.calls.filter(([url]) => String(url).includes("/api/user/courses")),
    ).toHaveLength(1);
    fetchSpy.mockRestore();
  });

  it("LOW-06 & MED-08 boundary: LandingView adapts testimonials grid for 0, 1, and 3+ items and BlogFooter adapts logo by theme", () => {
    const baseProps = {
      courses: [],
      articles: [],
      grades: [],
      stats: { studentsCount: "0", coursesCount: "0", hoursCount: "0", satisfactionRate: "0%" },
      sampleLessons: [],
    };

    // 0 testimonials -> section omitted
    const { container, rerender } = render(
      <LandingView {...baseProps} testimonials={[]} />,
    );
    expect(container.querySelector(".testimonial-card-grid")).toBeNull();

    // 1 testimonial -> single-column centered
    rerender(
      <LandingView
        {...baseProps}
        testimonials={[{ id: "t1", name: "مینا", role: "دانش‌آموز", content: "عالی", rating: 5 }]}
      />,
    );
    const grid1 = container.querySelector(".testimonial-card-grid");
    expect(grid1).toHaveClass("grid-cols-1", "max-w-xl");
    expect(grid1).not.toHaveClass("lg:grid-cols-3");

    // 3 testimonials -> 3-column desktop grid
    rerender(
      <LandingView
        {...baseProps}
        testimonials={[
          { id: "t1", name: "مینا", role: "دانش‌آموز", content: "عالی", rating: 5 },
          { id: "t2", name: "رضا", role: "والدین", content: "خوب", rating: 5 },
          { id: "t3", name: "زهرا", role: "دانش‌آموز", content: "مفید", rating: 5 },
        ]}
      />,
    );
    const grid3 = container.querySelector(".testimonial-card-grid");
    expect(grid3).toHaveClass("lg:grid-cols-3");

    // BlogFooter light/dark logo guard
    render(
      <BlogThemeProvider defaultTheme="dark">
        <BlogFooter />
      </BlogThemeProvider>,
    );
    const footerLogos = screen.getAllByAltText("لوگوی جهت");
    expect(footerLogos.some((el) => (el.getAttribute("src") || "").includes("/images/logo-second-white.png"))).toBe(true);
  });
});
