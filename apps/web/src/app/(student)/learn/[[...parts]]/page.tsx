import { notFound } from "next/navigation";
import { Library, Road, Alerts } from "../library";
import { Chat } from "../chat";
import { Account, Game } from "../account";
import { Review, Reports, Results } from "../study";
import { Exams, Exam } from "../exams";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ parts?: string[] }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { parts = [] } = await params;
  if (parts.some((p) => !/^[\w-]+$/.test(p))) notFound();
  const path = parts.join("/");
  switch (path) {
    case "":
      return <Library home />;
    case "roadmap":
      return <Library />;
    case "notifications":
      return <Alerts />;
    case "exams":
      return <Exams />;
    case "review":
      return <Review />;
    case "reports":
      return <Reports filter={await searchParams} />;
    case "profile":
    case "profile/edit":
    case "settings":
    case "settings/chat":
    case "settings/ai":
      return <Account page={path} />;
    case "gamification":
    case "gamification/pet":
    case "gamification/leaderboard":
      return <Game page={parts[1] || ""} />;
  }
  const [section, id, sub] = parts;
  if (parts.length <= 2) {
    if (section === "chat") return <Chat id={id} />;
    if (section === "remedial") return <Results id={id} mistakes />;
    if (section === "roadmap" && id) return <Road id={id} />;
    if (section === "exam" && id) return <Exam id={id} />;
  }
  if (section === "exam" && parts.length === 3) {
    if (id === "boss") return <Exam id={sub} />;
    if (id === "result") return <Results id={sub} />;
  }
  notFound();
}
