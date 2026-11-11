/**
 * @jest-environment jsdom
 */

import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import CertificatesClient from "@/app/(dashboard)/dashboard/certificates/certificates-client";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
  useParams: () => ({ id: "1" }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("Dashboard & Certificate Components [US5]", () => {
  const mockCertificates = [
    {
      id: "cert_1",
      courseTitle: "آموزش مفهومی ریاضی نهم",
      date: "۱۴۰۳/۰۷/۱۵",
      grade: "عالی",
      code: "JHT-2026-MATH9",
    },
  ];

  it("renders certificate cards with authentic title and code", () => {
    render(
      <CertificatesClient
        certificates={mockCertificates}
        userName="رضا احمدی"
      />
    );

    expect(screen.getByText("آموزش مفهومی ریاضی نهم")).toBeInTheDocument();
    expect(screen.getByText(/JHT-2026-MATH9/)).toBeInTheDocument();
  });

  it("renders empty state when user has zero certificates", () => {
    render(
      <CertificatesClient
        certificates={[]}
        userName="کاربر جدید"
      />
    );

    expect(screen.getByText("هنوز گواهی دریافت نکرده‌اید")).toBeInTheDocument();
  });
});
