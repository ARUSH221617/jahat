import { student } from "./data";
import Shell from "./shell";
import "./student.css";
export const metadata = {
  title: "خانه یادگیری جهت",
  manifest: "/student.webmanifest",
  robots: { index: false, follow: false },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { prefs } = await student();
  return (
    <Shell theme={prefs.theme} motion={prefs.motion} fontSize={prefs.fontSize}>
      {children}
    </Shell>
  );
}
