import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockReplace = jest.fn();
const mockRefresh = jest.fn();
const mockSignIn = jest.fn();

jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    replace: mockReplace,
    refresh: mockRefresh,
    push: jest.fn(),
  }),
  usePathname: () => "/courses",
}));

jest.mock("next-auth/react", () => ({
  signIn: (...args: any[]) => mockSignIn(...args),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: any) => {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={props.src} alt={props.alt || ""} />;
  },
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: any) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
}));

import { CoursesListSkeleton } from "@/components/courses/courses-list-skeleton";
import CoursesList from "@/components/courses/courses-list";
import { LoginClient } from "@/app/(auth)/login/LoginClient";
import { RoadmapValidationBadge } from "@/components/admin/roadmap/RoadmapValidationBadge";
import { PaperGradingStudio } from "@/components/admin/exam/PaperGradingStudio";

describe("4-state UI & interactive studio components", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("CoursesListSkeleton renders RTL loading skeleton placeholders", () => {
    const { container } = render(<CoursesListSkeleton />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute("dir", "rtl");
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      5
    );
  });

  it("CoursesList renders populated courses, filters by search/grade, shows empty state, and clears filters", () => {
    const items = [
      {
        id: "c1",
        slug: "math-7",
        title: "ریاضی هفتم جامع",
        description: "آموزش مفهومی ریاضی هفتم",
        category: "ریاضی",
        grade: "grade-7",
        duration: "۱۰ ساعت",
        price: 500000,
        currency: "IRT",
        thumbnail: "/images/math_course_card.jpg",
        instructor: "استاد جهت",
        type: "COURSE",
      },
      {
        id: "c2",
        slug: "math-8",
        title: "ریاضی هشتم پیشرفته",
        description: "جبر و هندسه",
        category: "ریاضی",
        grade: "grade-8",
        duration: "۱۲ ساعت",
        price: 0,
        currency: "IRT",
        thumbnail: "/images/math_course_card.jpg",
        instructor: "استاد رضایی",
        type: "COURSE",
      },
    ];

    render(
      <CoursesList
        initialItems={items}
        totalItems={2}
        categories={["ریاضی"]}
      />
    );

    expect(screen.getByText("ریاضی هفتم جامع")).toBeInTheDocument();
    expect(screen.getByText("ریاضی هشتم پیشرفته")).toBeInTheDocument();

    // Filter by grade
    fireEvent.click(screen.getByRole("button", { name: "پایه هشتم" }));
    expect(screen.queryByText("ریاضی هفتم جامع")).not.toBeInTheDocument();
    expect(screen.getByText("ریاضی هشتم پیشرفته")).toBeInTheDocument();

    // Search non-matching query -> empty state
    const searchInput = screen.getByPlaceholderText("جستجو در دوره‌ها...");
    fireEvent.change(searchInput, { target: { value: "فیزیک کوانتوم" } });
    expect(screen.getByText("هیچ دوره‌ای پیدا نشد")).toBeInTheDocument();

    // Clear filters via empty state CTA
    fireEvent.click(screen.getByRole("button", { name: "مشاهده همه دوره‌ها" }));
    expect(screen.getByText("ریاضی هفتم جامع")).toBeInTheDocument();
    expect(screen.getByText("ریاضی هشتم پیشرفته")).toBeInTheDocument();
  });

  it("LoginClient validates empty/invalid mobile and transitions to 6-digit OTP step on mocked send-otp", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch;

    render(<LoginClient initialFlow="login" />);

    const submitBtn = screen.getByRole("button", { name: "ارسال کد تایید" });
    fireEvent.click(submitBtn);
    expect(screen.getByText("شماره موبایل را وارد کنید")).toBeInTheDocument();

    const mobileInput = screen.getByLabelText("شماره موبایل");
    fireEvent.change(mobileInput, { target: { value: "1234" } });
    fireEvent.click(submitBtn);
    expect(
      screen.getByText("شماره موبایل معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹)")
    ).toBeInTheDocument();

    fireEvent.change(mobileInput, { target: { value: "09123456789" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByLabelText("کد تایید ۶ رقمی")).toBeInTheDocument();
    });
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/auth/send-otp",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("RoadmapValidationBadge renders empty, valid, cyclic/orphan warnings, and published badges", () => {
    const { rerender } = render(
      <RoadmapValidationBadge cyclicCount={0} orphanCount={0} totalNodes={0} />
    );
    expect(screen.getByText("نقشه راه خالی")).toBeInTheDocument();

    rerender(
      <RoadmapValidationBadge
        cyclicCount={0}
        orphanCount={0}
        totalNodes={5}
        isPublished={true}
      />
    );
    expect(screen.getByText(/گراف معتبر و سالم/)).toBeInTheDocument();
    expect(screen.getByText("منتشر شده")).toBeInTheDocument();

    rerender(
      <RoadmapValidationBadge cyclicCount={2} orphanCount={1} totalNodes={5} />
    );
    expect(screen.getByText(/وابستگی دوری/)).toBeInTheDocument();
    expect(screen.getByText(/گره رها شده/)).toBeInTheDocument();
  });

  it("PaperGradingStudio tracks pass/fail threshold, zoom/rotate controls, and submits grade", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch;

    const onGradeSubmitted = jest.fn();
    render(
      <PaperGradingStudio
        submissionId="sub-1"
        studentName="آرش رضایی"
        examTitle="آزمون میان‌ترم"
        paperImageUrl="/images/sample-paper.png"
        initialScore={60}
        onGradeSubmitted={onGradeSubmitted}
      />
    );

    expect(
      screen.getByText(/زیر حد نصاب قبولی/)
    ).toBeInTheDocument();

    const scoreInput = screen.getByRole("spinbutton");
    fireEvent.change(scoreInput, { target: { value: "85" } });
    expect(
      screen.getByText(/حد نصاب قبولی \(۷۵٪\) کسب شده است/)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTitle("بزرگ‌نمایی"));
    fireEvent.click(screen.getByTitle("چرخش ۹۰ درجه"));
    expect(screen.getByText(/بزرگ‌نمایی: 125% \| چرخش: 90°/)).toBeInTheDocument();

    const feedbackInput = screen.getByPlaceholderText(/نکات قوت/);
    fireEvent.change(feedbackInput, { target: { value: "بسیار خوب" } });

    fireEvent.click(
      screen.getByRole("button", { name: "تایید و ثبت نهایی کارنامه" })
    );

    await waitFor(() => {
      expect(onGradeSubmitted).toHaveBeenCalledWith({
        score: 85,
        feedback: "بسیار خوب",
        isPassed: true,
      });
    });
    expect(
      screen.getByText("نمره و کارنامه آزمون با موفقیت ذخیره شد.")
    ).toBeInTheDocument();
  });
});
