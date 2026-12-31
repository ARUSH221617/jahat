import Link from "next/link";
export default function Missing() {
  return (
    <section>
      <h2>این بخش پیدا نشد یا هنوز به آن دسترسی نداری.</h2>
      <Link href="/learn">بازگشت به خانه</Link>
    </section>
  );
}
