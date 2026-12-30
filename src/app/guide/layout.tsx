import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "User Manual · ExamQ",
};

export default function GuideLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
