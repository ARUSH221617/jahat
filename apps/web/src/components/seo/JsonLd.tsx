import React from "react";

export interface EducationalOrgJsonLdProps {
  name?: string;
  url?: string;
  logo?: string;
  description?: string;
}

export function JsonLd({
  name = "مؤسسه آموزشی جهت",
  url = "https://jahatedu.ir",
  logo = "https://jahatedu.ir/images/logo.png",
  description = "شتاب‌دهنده آموزش مفهومی ریاضی و سیستم مطالعه در مقطع متوسطه اول",
}: EducationalOrgJsonLdProps) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name,
    url,
    logo,
    description,
    sameAs: [
      "https://ble.ir/jahatedu",
      "https://eitaa.com/jahatedu",
      "https://rubika.ir/jahatedu",
      "https://t.me/jahatedu",
      "https://linkedin.com/company/jahatedu",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      availableLanguage: ["Persian"],
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
